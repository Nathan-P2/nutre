import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { AppTab } from '../../types';
import { TIMINGS } from './motionTokens';

export type TabId = AppTab;

export type ToastTone = 'neutral' | 'success' | 'info' | 'warning';

export interface ToastPayload {
  id?: string;
  message: string;
  tone?: ToastTone;
  actionLabel?: string;
  onAction?: () => void;
  durationMs?: number;
}

export interface ToastItem {
  id: string;
  message: string;
  tone: ToastTone;
  actionLabel?: string;
  onAction?: () => void;
  durationMs: number;
}

export interface NutreUIContextValue {
  activeTab: TabId;
  toast: ToastItem | null;
  showToast: (toast: ToastPayload | string) => void;
  dismissToast: () => void;
  navigateTab: (tab: TabId) => void;
  globalRecipeId: string | null;
  openRecipe: (recipeId: string) => void;
  closeRecipe: () => void;
  openWeeklyPlanner: () => void;
  weeklyPlannerRequestTick: number;
  ackWeeklyPlannerRequest: () => void;
  activeSheetCount: number;
  registerSheetOpen: () => () => void;
}

const NutreUIContext = createContext<NutreUIContextValue | null>(null);

interface ScrollLockSnapshot {
  locked: boolean;
  scrollY: number;
  prevPosition: string;
  prevTop: string;
  prevLeft: string;
  prevRight: string;
  prevWidth: string;
  prevOverflow: string;
  prevOverscroll: string;
}

export interface NutreUIProviderProps {
  initialTab?: TabId;
  children: ReactNode;
}

export function NutreUIProvider({
  initialTab = 'today',
  children,
}: NutreUIProviderProps) {
  const [activeTab, setActiveTab] = useState<TabId>(initialTab);
  const [toast, setToast] = useState<ToastItem | null>(null);
  const [globalRecipeId, setGlobalRecipeId] = useState<string | null>(null);
  const [weeklyPlannerRequestTick, setWeeklyPlannerRequestTick] = useState(0);
  const [activeSheetCount, setActiveSheetCount] = useState(0);

  const toastSeqRef = useRef(0);
  const activeTabRef = useRef<TabId>(activeTab);
  activeTabRef.current = activeTab;

  const scrollLockRef = useRef<ScrollLockSnapshot>({
    locked: false,
    scrollY: 0,
    prevPosition: '',
    prevTop: '',
    prevLeft: '',
    prevRight: '',
    prevWidth: '',
    prevOverflow: '',
    prevOverscroll: '',
  });

  // Centralized iOS Safari scroll-lock across single or stacked BottomSheets
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const body = document.body;

    if (activeSheetCount > 0 && !scrollLockRef.current.locked) {
      const scrollY = window.scrollY;
      scrollLockRef.current = {
        locked: true,
        scrollY,
        prevPosition: body.style.position,
        prevTop: body.style.top,
        prevLeft: body.style.left,
        prevRight: body.style.right,
        prevWidth: body.style.width,
        prevOverflow: body.style.overflow,
        prevOverscroll: body.style.overscrollBehavior,
      };
      body.style.position = 'fixed';
      body.style.top = `-${scrollY}px`;
      body.style.left = '0';
      body.style.right = '0';
      body.style.width = '100%';
      body.style.overflow = 'hidden';
      body.style.overscrollBehavior = 'none';
    } else if (activeSheetCount === 0 && scrollLockRef.current.locked) {
      const saved = scrollLockRef.current;
      body.style.position = saved.prevPosition;
      body.style.top = saved.prevTop;
      body.style.left = saved.prevLeft;
      body.style.right = saved.prevRight;
      body.style.width = saved.prevWidth;
      body.style.overflow = saved.prevOverflow === 'hidden' ? '' : saved.prevOverflow;
      body.style.overscrollBehavior = saved.prevOverscroll;
      scrollLockRef.current.locked = false;
      window.scrollTo(0, saved.scrollY);
    }
  }, [activeSheetCount]);

  // Safety cleanup if provider ever unmounts while locked
  useEffect(() => {
    return () => {
      if (scrollLockRef.current.locked && typeof document !== 'undefined') {
        const saved = scrollLockRef.current;
        const body = document.body;
        body.style.position = saved.prevPosition;
        body.style.top = saved.prevTop;
        body.style.left = saved.prevLeft;
        body.style.right = saved.prevRight;
        body.style.width = saved.prevWidth;
        body.style.overflow = saved.prevOverflow;
        body.style.overscrollBehavior = saved.prevOverscroll;
        scrollLockRef.current.locked = false;
      }
    };
  }, []);

  const showToast = useCallback((input: ToastPayload | string) => {
    toastSeqRef.current += 1;
    const seqId = `toast_${toastSeqRef.current}`;
    if (typeof input === 'string') {
      const clean = input.trim();
      if (!clean) return;
      setToast({
        id: seqId,
        message: clean,
        tone: 'success',
        durationMs: TIMINGS.toastMs,
      });
      return;
    }

    const clean = input.message.trim();
    if (!clean) return;
    setToast({
      id: input.id ?? seqId,
      message: clean,
      tone: input.tone ?? 'success',
      actionLabel: input.actionLabel,
      onAction: input.onAction,
      durationMs: input.durationMs ?? TIMINGS.toastMs,
    });
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const navigateTab = useCallback((tab: TabId) => {
    const isSameTab = activeTabRef.current === tab;
    setGlobalRecipeId(null);
    setActiveTab(tab);

    if (scrollLockRef.current.locked) {
      if (!isSameTab) {
        scrollLockRef.current.scrollY = 0;
      }
      return;
    }

    if (typeof window !== 'undefined') {
      window.scrollTo({
        top: 0,
        behavior: isSameTab ? 'smooth' : ('instant' as ScrollBehavior),
      });
    }
  }, []);

  const openRecipe = useCallback((recipeId: string) => {
    if (!recipeId) return;
    setGlobalRecipeId(recipeId);
  }, []);

  const closeRecipe = useCallback(() => {
    setGlobalRecipeId(null);
  }, []);

  const openWeeklyPlanner = useCallback(() => {
    setGlobalRecipeId(null);
    if (scrollLockRef.current.locked && activeTabRef.current !== 'recipes') {
      scrollLockRef.current.scrollY = 0;
    }
    setActiveTab('recipes');
    setWeeklyPlannerRequestTick((prev) => prev + 1);
    if (typeof window !== 'undefined' && !scrollLockRef.current.locked) {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, []);

  const ackWeeklyPlannerRequest = useCallback(() => {
    setWeeklyPlannerRequestTick(0);
  }, []);

  const registerSheetOpen = useCallback(() => {
    let released = false;
    setActiveSheetCount((prev) => prev + 1);
    return () => {
      if (released) return;
      released = true;
      setActiveSheetCount((prev) => Math.max(0, prev - 1));
    };
  }, []);

  const value = useMemo<NutreUIContextValue>(
    () => ({
      activeTab,
      toast,
      showToast,
      dismissToast,
      navigateTab,
      globalRecipeId,
      openRecipe,
      closeRecipe,
      openWeeklyPlanner,
      weeklyPlannerRequestTick,
      ackWeeklyPlannerRequest,
      activeSheetCount,
      registerSheetOpen,
    }),
    [
      activeTab,
      toast,
      showToast,
      dismissToast,
      navigateTab,
      globalRecipeId,
      openRecipe,
      closeRecipe,
      openWeeklyPlanner,
      weeklyPlannerRequestTick,
      ackWeeklyPlannerRequest,
      activeSheetCount,
      registerSheetOpen,
    ]
  );

  return (
    <NutreUIContext.Provider value={value}>{children}</NutreUIContext.Provider>
  );
}

export function useNutreUI(): NutreUIContextValue {
  const ctx = useContext(NutreUIContext);
  if (!ctx) {
    throw new Error('useNutreUI must be used inside a <NutreUIProvider>.');
  }
  return ctx;
}

export function useOptionalNutreUI(): NutreUIContextValue | null {
  return useContext(NutreUIContext);
}
