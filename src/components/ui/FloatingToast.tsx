import { useEffect, useRef } from 'react';
import { AlertTriangle, CheckCircle2, Info, Sparkles } from 'lucide-react';
import { AnimatePresence, m, useReducedMotion, type PanInfo } from 'motion/react';
import {
  EASE,
  SPRINGS,
  TOAST_DISMISS_PX,
  TOAST_DISMISS_VELOCITY,
} from './motionTokens';
import type { ToastItem, ToastTone } from './NutreUIContext';

export interface FloatingToastProps {
  toast: ToastItem | null;
  onDismiss: () => void;
}

const TONE_META: Record<
  ToastTone,
  { Icon: typeof CheckCircle2; colorVar: string; softBgVar: string }
> = {
  success: {
    Icon: CheckCircle2,
    colorVar: 'var(--accent)',
    softBgVar: 'var(--accent-soft)',
  },
  info: {
    Icon: Info,
    colorVar: 'var(--water)',
    softBgVar: 'var(--water-soft)',
  },
  warning: {
    Icon: AlertTriangle,
    colorVar: 'var(--amber)',
    softBgVar: 'var(--amber-soft)',
  },
  neutral: {
    Icon: Sparkles,
    colorVar: 'var(--text-secondary)',
    softBgVar: 'var(--surface-2)',
  },
};

/**
 * Sonner-inspired Floating Liquid Glass Toast positioned cleanly above the bottom Tab Bar.
 * Zero CLS across all 5 tabs, auto-dismisses after 4000ms (pauses on touch/hover/blur),
 * supports downward swipe-to-dismiss (> 45px or > 110 px/s) and interactive Undo/Navigate CTA.
 */
export function FloatingToast({ toast, onDismiss }: FloatingToastProps) {
  const prefersReducedMotion = useReducedMotion();
  const remainingRef = useRef<number>(4000);
  const startedAtRef = useRef<number>(0);
  const timerRef = useRef<number | null>(null);
  const pausedRef = useRef<boolean>(false);
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const startTimer = (ms: number) => {
    clearTimer();
    if (ms <= 0) {
      onDismissRef.current();
      return;
    }
    startedAtRef.current = performance.now();
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      onDismissRef.current();
    }, ms);
  };

  const pauseTimer = () => {
    if (pausedRef.current || timerRef.current === null) return;
    pausedRef.current = true;
    const elapsed = performance.now() - startedAtRef.current;
    remainingRef.current = Math.max(400, remainingRef.current - elapsed);
    clearTimer();
  };

  const resumeTimer = () => {
    if (!pausedRef.current) return;
    pausedRef.current = false;
    startTimer(remainingRef.current);
  };

  useEffect(() => {
    if (!toast) {
      clearTimer();
      pausedRef.current = false;
      return;
    }

    pausedRef.current = false;
    remainingRef.current = toast.durationMs;
    startTimer(toast.durationMs);

    const handleBlur = () => pauseTimer();
    const handleFocus = () => resumeTimer();
    window.addEventListener('blur', handleBlur);
    window.addEventListener('focus', handleFocus);

    return () => {
      clearTimer();
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('focus', handleFocus);
    };
  }, [toast]);

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    resumeTimer();
    if (
      info.offset.y > TOAST_DISMISS_PX ||
      info.velocity.y > TOAST_DISMISS_VELOCITY ||
      Math.abs(info.offset.x) > TOAST_DISMISS_PX * 1.4
    ) {
      onDismiss();
    }
  };

  const meta = toast ? TONE_META[toast.tone] : TONE_META.success;
  const Icon = meta.Icon;

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(88px+env(safe-area-inset-bottom))] z-[70] mx-auto flex w-full max-w-[430px] justify-center px-4"
    >
      <AnimatePresence mode="wait">
        {toast && (
          <m.div
            key={toast.id}
            role="status"
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 16, scale: 0.96 }
            }
            animate={
              prefersReducedMotion
                ? { opacity: 1, transition: { duration: 0.12 } }
                : { opacity: 1, y: 0, scale: 1, transition: SPRINGS.snappy }
            }
            exit={
              prefersReducedMotion
                ? { opacity: 0, transition: { duration: 0.1 } }
                : {
                    opacity: 0,
                    y: 12,
                    scale: 0.96,
                    transition: { duration: 0.18, ease: EASE.outQuint },
                  }
            }
            drag="y"
            dragConstraints={{ top: 0, bottom: 96 }}
            dragElastic={{ top: 0.12, bottom: 0.55 }}
            dragSnapToOrigin
            onDragStart={pauseTimer}
            onDragEnd={handleDragEnd}
            onPointerEnter={pauseTimer}
            onPointerLeave={resumeTimer}
            className="pointer-events-auto nutre-glass-toast flex w-full max-w-[386px] cursor-grab items-center gap-2.5 rounded-[20px] py-2.5 pl-3 pr-2.5 active:cursor-grabbing"
            style={{ touchAction: 'none' }}
          >
            <span
              aria-hidden="true"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
              style={{
                backgroundColor: meta.softBgVar,
                color: meta.colorVar,
              }}
            >
              <Icon className="h-4 w-4" strokeWidth={2.3} />
            </span>

            <p className="min-w-0 flex-1 text-[13px] font-medium leading-snug text-[var(--text)]">
              {toast.message}
            </p>

            {toast.actionLabel && toast.onAction && (
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  const action = toast.onAction;
                  onDismiss();
                  action?.();
                }}
                className="nutre-press shrink-0 min-h-[36px] rounded-full bg-[var(--accent-soft)] px-3 text-[12.5px] font-bold text-[var(--accent)] flex items-center justify-center whitespace-nowrap"
              >
                {toast.actionLabel}
              </button>
            )}
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
