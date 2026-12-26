import { useEffect, useRef, useState } from 'react';

export interface AnimatedNumberProps {
  value: number;
  /** Custom formatter for the interpolated value */
  format?: (value: number) => string;
  /** Animation duration in milliseconds (default: 320) */
  durationMs?: number;
  className?: string;
}

function defaultFormat(value: number): string {
  return Math.round(value).toLocaleString('pt-BR');
}

function prefersReducedMotionNow(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Smooth rAF number interpolator (~320ms ease-out) with tabular-nums.
 * Interruptible across rapid consecutive updates and instant under prefers-reduced-motion.
 */
export function AnimatedNumber({
  value,
  format = defaultFormat,
  durationMs = 320,
  className = '',
}: AnimatedNumberProps) {
  const safeTarget = Number.isFinite(value) ? value : 0;
  const [displayValue, setDisplayValue] = useState<number>(safeTarget);
  const currentValueRef = useRef<number>(safeTarget);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const startValue = currentValueRef.current;
    const delta = safeTarget - startValue;

    if (delta === 0 || durationMs <= 0 || prefersReducedMotionNow()) {
      currentValueRef.current = safeTarget;
      setDisplayValue(safeTarget);
      return;
    }

    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // Ease-out cubic for smooth, crisp settle
      const eased = 1 - Math.pow(1 - t, 3);
      const next = startValue + delta * eased;
      currentValueRef.current = next;
      setDisplayValue(next);

      if (t < 1) {
        rafRef.current = window.requestAnimationFrame(step);
      } else {
        currentValueRef.current = safeTarget;
        setDisplayValue(safeTarget);
        rafRef.current = null;
      }
    };

    rafRef.current = window.requestAnimationFrame(step);

    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [safeTarget, durationMs]);

  return (
    <span className={`nutre-tabular ${className}`}>{format(displayValue)}</span>
  );
}
