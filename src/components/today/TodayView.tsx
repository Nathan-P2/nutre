import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, ChevronRight } from 'lucide-react';
import { RECIPES } from '../../data/recipes';
import type { AppTab } from '../../types';
import type { NutreStore } from '../../store/useNutreStore';
import { HydrationCard, HydrationMicroBar } from './HydrationCard';
import { MacroDetailDrawer, MacroRingsCard } from './MacroRingsCard';
import { MomsLunchSheet } from './MomsLunchSheet';
import { NowRoutineCard } from './NowRoutineCard';
import { RoutineTimeline } from './RoutineTimeline';
import { SosSnackSheet } from './SosSnackSheet';
import { SupplementsStrip } from './SupplementsStrip';
import { WeekStrip } from './WeekStrip';
import {
  formatShortDatePtBr,
  getCurrentMinutes,
  getGreeting,
  pickDailyRecipe,
} from './todayHelpers';

export function TodayView({
  store,
  onNavigateTab,
  onOpenRecipe,
}: {
  store: NutreStore;
  onNavigateTab: (tab: AppTab) => void;
  onOpenRecipe: (recipeId: string) => void;
}) {
  const [now, setNow] = useState<Date>(() => new Date());
  const [selectedDateKey, setSelectedDateKey] = useState<string>(
    () => store.todayKey,
  );
  const [macroExpanded, setMacroExpanded] = useState(false);
  const [checkpointsExpanded, setCheckpointsExpanded] = useState(false);

  const [breakfastCycle, setBreakfastCycle] = useState(0);
  const [afternoonCycle, setAfternoonCycle] = useState(0);
  const [dinnerCycle, setDinnerCycle] = useState(0);

  const [momsLunchOpen, setMomsLunchOpen] = useState(false);
  const [sosSnackOpen, setSosSnackOpen] = useState(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Sync selectedDateKey if the day rolls over past midnight
  const prevTodayKeyRef = useRef(store.todayKey);
  useEffect(() => {
    if (prevTodayKeyRef.current !== store.todayKey) {
      if (selectedDateKey === prevTodayKeyRef.current) {
        setSelectedDateKey(store.todayKey);
      }
      prevTodayKeyRef.current = store.todayKey;
    }
  }, [store.todayKey, selectedDateKey]);

  // Keep clock fresh every minute and on app resume
  useEffect(() => {
    const refreshNow = () => setNow(new Date());
    const interval = window.setInterval(refreshNow, 60_000);
    const onVis = () => {
      if (document.visibilityState === 'visible') refreshNow();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 2400);
  }, []);

  // Shared daily anti-boredom recipe picks (synced between NowRoutineCard & RoutineTimeline)
  const { antiBoredom, recentlyEatenRecipeIds, todayKey } = store;

  const breakfastPick = useMemo(
    () =>
      pickDailyRecipe(
        RECIPES,
        (r) =>
          r.zeroHungerFriendly &&
          (r.slot === 'breakfast' ||
            Boolean(r.secondarySlots?.includes('breakfast'))),
        antiBoredom,
        recentlyEatenRecipeIds,
        todayKey,
        breakfastCycle,
      ),
    [antiBoredom, recentlyEatenRecipeIds, todayKey, breakfastCycle],
  );

  const afternoonPick = useMemo(
    () =>
      pickDailyRecipe(
        RECIPES,
        (r) =>
          r.slot === 'afternoon' ||
          Boolean(r.secondarySlots?.includes('afternoon')),
        antiBoredom,
        recentlyEatenRecipeIds,
        todayKey,
        afternoonCycle,
      ),
    [antiBoredom, recentlyEatenRecipeIds, todayKey, afternoonCycle],
  );

  const dinnerPick = useMemo(
    () =>
      pickDailyRecipe(
        RECIPES,
        (r) => r.fastFoodCravingKiller && r.slot === 'dinner',
        antiBoredom,
        recentlyEatenRecipeIds,
        todayKey,
        dinnerCycle,
      ),
    [antiBoredom, recentlyEatenRecipeIds, todayKey, dinnerCycle],
  );

  const nowMinutes = getCurrentMinutes(now);
  const greeting = getGreeting(now);
  const dateLabel = formatShortDatePtBr(now);
  const firstName = store.profile.name.trim().split(/\s+/)[0] || 'Nathan';
  const weightFormatted = store.profile.currentWeightKg.toLocaleString('pt-BR', {
    maximumFractionDigits: 1,
  });

  return (
    <div className="pt-safe px-4 pb-6 space-y-3">
      {/* 1. Compact Editorial iOS Header */}
      <header className="flex items-center justify-between gap-3 pt-0.5">
        <div className="min-w-0">
          <p className="text-[12px] font-medium text-[var(--muted)] leading-tight">
            {dateLabel}
          </p>
          <h1 className="text-[24px] font-bold tracking-[-0.03em] text-[var(--text)] leading-[1.15] mt-0.5 truncate">
            {greeting}, {firstName}
          </h1>
        </div>

        {/* Clean Tonal Weight Pill -> Profile */}
        <button
          type="button"
          onClick={() => onNavigateTab('profile')}
          aria-label={`Peso atual ${weightFormatted} kg, meta ${store.profile.goalWeightKg} kg. Abrir Perfil`}
          className="nutre-card-tonal nutre-press h-9 px-3 rounded-full flex items-center gap-1.5 shrink-0"
        >
          <span className="font-rounded text-[13.5px] font-bold text-[var(--text)]">
            {weightFormatted} kg
          </span>
          <span className="font-rounded text-[11px] font-medium text-[var(--muted)]">
            → {store.profile.goalWeightKg}
          </span>
          <ChevronRight className="w-3.5 h-3.5 text-[var(--muted)] -mr-0.5 shrink-0" />
        </button>
      </header>

      {/* 2. Interactive 7-Day Consistency Week Strip (Cal AI style) */}
      <WeekStrip
        store={store}
        selectedDateKey={selectedDateKey}
        onSelectDateKey={setSelectedDateKey}
      />

      {/* 3. Unified 2-Column Bento Hero (Protein Ring + Living Waterllama Hydration) */}
      <div className="space-y-2">
        <div className="grid grid-cols-2 gap-3">
          <MacroRingsCard
            store={store}
            isExpanded={macroExpanded}
            onToggleExpand={() => setMacroExpanded((v) => !v)}
          />
          <HydrationCard store={store} now={now} onFeedback={showToast} />
        </div>

        {/* Progressive Disclosure: Macro Breakdown & Coaching Tip */}
        {macroExpanded && (
          <MacroDetailDrawer store={store} nowMinutes={nowMinutes} />
        )}

        {/* 4. Compact Micro-Bar: Checkpoints & Undo */}
        <HydrationMicroBar
          store={store}
          now={now}
          isExpanded={checkpointsExpanded}
          onToggleExpand={() => setCheckpointsExpanded((v) => !v)}
          onFeedback={showToast}
        />
      </div>

      {/* 5. Contextual Hero Card: "Agora na sua rotina" (1 Giant CTA Above-the-Fold) */}
      <NowRoutineCard
        store={store}
        nowMinutes={nowMinutes}
        breakfastRecipe={breakfastPick.recipe}
        breakfastOptionsCount={breakfastPick.totalOptions}
        onCycleBreakfast={() => setBreakfastCycle((c) => c + 1)}
        afternoonRecipe={afternoonPick.recipe}
        afternoonOptionsCount={afternoonPick.totalOptions}
        onCycleAfternoon={() => setAfternoonCycle((c) => c + 1)}
        dinnerRecipe={dinnerPick.recipe}
        dinnerOptionsCount={dinnerPick.totalOptions}
        onCycleDinner={() => setDinnerCycle((c) => c + 1)}
        onOpenRecipe={onOpenRecipe}
        onOpenMomsLunch={() => setMomsLunchOpen(true)}
        onOpenSosSnack={() => setSosSnackOpen(true)}
        onFeedback={showToast}
      />

      {/* 6. Apple Health Medications 1-Tap Supplements Strip (Peeks Above-the-Fold) */}
      <div className="pt-0.5">
        <SupplementsStrip
          store={store}
          nowMinutes={nowMinutes}
          onNavigateTab={onNavigateTab}
          onFeedback={showToast}
        />
      </div>

      {/* 7. Lean insetGrouped Routine Timeline + Logged Meals Today */}
      <div className="pt-1">
        <RoutineTimeline
          store={store}
          nowMinutes={nowMinutes}
          breakfastRecipe={breakfastPick.recipe}
          afternoonRecipe={afternoonPick.recipe}
          dinnerRecipe={dinnerPick.recipe}
          onOpenRecipe={onOpenRecipe}
          onOpenMomsLunch={() => setMomsLunchOpen(true)}
          onOpenSosSnack={() => setSosSnackOpen(true)}
          onFeedback={showToast}
        />
      </div>

      {/* Bottom Sheets */}
      <MomsLunchSheet
        open={momsLunchOpen}
        onClose={() => setMomsLunchOpen(false)}
        store={store}
        onLogged={showToast}
      />

      <SosSnackSheet
        open={sosSnackOpen}
        onClose={() => setSosSnackOpen(false)}
        store={store}
        onOpenRecipe={onOpenRecipe}
        onLogged={showToast}
      />

      {/* Floating Liquid Glass Toast (z-[45]: above Tab Bar z-40, below Sheets z-50) */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed left-1/2 -translate-x-1/2 bottom-[calc(92px+env(safe-area-inset-bottom))] z-[45] w-max max-w-[calc(100vw-32px)]"
        >
          <div className="nutre-glass-bar spring-pop flex items-center gap-2 px-4 py-2.5">
            <CheckCircle2 className="w-4 h-4 text-[var(--accent)] shrink-0" />
            <span className="text-[12.5px] font-semibold text-[var(--text)] truncate">
              {toastMessage}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
