import { useId, type ReactNode } from 'react';
import { m } from 'motion/react';
import { SPRINGS } from './motionTokens';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
  badge?: string | number;
  disabled?: boolean;
}

export interface SegmentedControlProps<T extends string> {
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  /** Optional shared layoutId prefix (auto-generated via useId() if omitted) */
  layoutId?: string;
  ariaLabel?: string;
  className?: string;
  size?: 'md' | 'sm';
}

/**
 * Accessible pill segmented control with shared-element spring indicator (SPRINGS.tabMorph).
 * Enforces >= 42px comfortable iOS touch height and crisp contrast in dark OLED & light themes.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  ariaLabel,
  className = '',
  size = 'md',
}: SegmentedControlProps<T>) {
  const autoId = useId();
  const indicatorLayoutId = layoutId ?? `segmented-${autoId}`;
  const minHeightClass = size === 'sm' ? 'min-h-[40px]' : 'min-h-[42px]';

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`relative grid rounded-[15px] bg-[var(--surface-2)] p-[3px] gap-0.5 ${className}`}
      style={{
        gridTemplateColumns: `repeat(${Math.max(1, options.length)}, minmax(0, 1fr))`,
      }}
    >
      {options.map((opt) => {
        const isActive = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            disabled={opt.disabled}
            onClick={() => {
              if (!opt.disabled && opt.value !== value) {
                onChange(opt.value);
              }
            }}
            className={`nutre-press relative z-10 ${minHeightClass} flex items-center justify-center gap-1.5 rounded-[12px] px-2.5 text-[13px] font-semibold tracking-[-0.01em] transition-colors duration-150 disabled:opacity-40 ${
              isActive ? 'text-[var(--text)]' : 'text-[var(--muted)]'
            }`}
          >
            {isActive && (
              <m.span
                layoutId={indicatorLayoutId}
                transition={SPRINGS.tabMorph}
                aria-hidden="true"
                className="absolute inset-0 -z-10 rounded-[12px] bg-[var(--surface-thumb)] shadow-[var(--shadow-thumb)]"
              />
            )}

            {opt.icon && (
              <span className="shrink-0 flex items-center justify-center" aria-hidden="true">
                {opt.icon}
              </span>
            )}
            <span className="truncate">{opt.label}</span>
            {opt.badge !== undefined && (
              <span
                className={`nutre-tabular shrink-0 rounded-full px-1.5 py-0.5 text-[10.5px] font-bold leading-none ${
                  isActive
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'bg-[var(--surface)] text-[var(--muted)]'
                }`}
              >
                {opt.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
