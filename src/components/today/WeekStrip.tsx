import { useMemo, useRef } from 'react';
import { ArrowLeft, Check, Droplets, Dumbbell, Pill } from 'lucide-react';
import type { NutreStore } from '../../store/useNutreStore';
import {
  addDaysToDateKey,
  calculateProteinTargetGrams,
  calculateWaterTargetMl,
} from '../../utils/calculations';
import { Collapsible } from '../ui';
import {
  SLOT_LABELS,
  formatDateKeyLabelPtBr,
  formatDateKeyShortDdMm,
  formatLiters,
  parseDateKeyParts,
} from './todayHelpers';

interface WeekStripProps {
  store: NutreStore;
  selectedDateKey: string;
  onSelectDateKey: (dateKey: string) => void;
}

type DayProgress = 'none' | 'partial' | 'solid';

interface DaySummary {
  dateKey: string;
  weekdayInitial: string;
  dayNumber: number;
  isToday: boolean;
  waterMl: number;
  waterTargetMl: number;
  proteinGrams: number;
  proteinTargetGrams: number;
  calories: number;
  supplementsTaken: number;
  supplementsTotal: number;
  mealsCount: number;
  progress: DayProgress;
}

const GRAVL_FLOOR = 124;

export function WeekStrip({
  store,
  selectedDateKey,
  onSelectDateKey,
}: WeekStripProps) {
  const { todayKey, logsByDate, profile, supplements } = store;

  const enabledSupplements = useMemo(
    () => supplements.filter((s) => s.enabled),
    [supplements],
  );

  const days = useMemo<DaySummary[]>(() => {
    const proteinTarget = calculateProteinTargetGrams(profile);
    const enabledCount = enabledSupplements.length;
    const result: DaySummary[] = [];

    for (let offset = -6; offset <= 0; offset += 1) {
      const dateKey =
        offset === 0 ? todayKey : addDaysToDateKey(todayKey, offset);
      const isToday = dateKey === todayKey;
      const log = logsByDate[dateKey];
      const { weekdayInitial, dayNumber } = parseDateKeyParts(dateKey);

      const waterTarget = isToday
        ? store.waterTargetMl
        : calculateWaterTargetMl(profile, log?.isTrainingDay ?? true);

      const waterMl = isToday
        ? store.waterConsumedMl
        : (log?.waterEntries.reduce((sum, e) => sum + e.amountMl, 0) ?? 0);

      let proteinGrams = 0;
      let calories = 0;
      if (isToday) {
        proteinGrams = store.proteinConsumedGrams;
        calories = store.caloriesConsumed;
      } else if (log) {
        const mealProt = log.meals.reduce((s, m) => s + (m.proteinGrams || 0), 0);
        const mealCal = log.meals.reduce((s, m) => s + (m.calories || 0), 0);
        const coveredWhey = log.meals.some(
          (m) => m.includesWheySupplement || (m.slot === 'afternoon' && m.proteinSource === 'whey'),
        );
        let supProt = 0;
        let supCal = 0;
        for (const sup of supplements) {
          if (!log.takenSupplementIds.includes(sup.id)) continue;
          if (coveredWhey && (sup.id === 'whey' || sup.name.toLowerCase().includes('whey'))) {
            continue;
          }
          supProt += sup.proteinBonusGrams ?? 0;
          supCal += sup.caloriesBonus ?? 0;
        }
        proteinGrams = Math.round(mealProt + supProt);
        calories = Math.round(mealCal + supCal);
      }

      const takenSet = new Set(log?.takenSupplementIds ?? []);
      const supplementsTaken = enabledSupplements.filter((s) =>
        takenSet.has(s.id),
      ).length;

      const waterSolid = waterMl >= waterTarget * 0.75;
      const proteinSolid =
        proteinGrams >= GRAVL_FLOOR || proteinGrams >= proteinTarget * 0.75;
      const suppSolid =
        enabledCount > 0 && supplementsTaken >= Math.max(1, enabledCount - 1);

      const solidPillars =
        Number(waterSolid) + Number(proteinSolid) + Number(suppSolid);
      const hasAnyActivity =
        waterMl > 0 ||
        proteinGrams > 0 ||
        supplementsTaken > 0 ||
        (log?.meals.length ?? 0) > 0;

      const progress: DayProgress =
        solidPillars >= 2 ? 'solid' : hasAnyActivity ? 'partial' : 'none';

      result.push({
        dateKey,
        weekdayInitial,
        dayNumber,
        isToday,
        waterMl,
        waterTargetMl: waterTarget,
        proteinGrams,
        proteinTargetGrams: proteinTarget,
        calories,
        supplementsTaken,
        supplementsTotal: enabledCount,
        mealsCount: log?.meals.length ?? 0,
        progress,
      });
    }

    return result;
  }, [
    todayKey,
    logsByDate,
    profile,
    supplements,
    enabledSupplements,
    store.waterTargetMl,
    store.waterConsumedMl,
    store.proteinConsumedGrams,
    store.caloriesConsumed,
  ]);

  const inspectedDay = useMemo(
    () =>
      selectedDateKey !== todayKey
        ? days.find((d) => d.dateKey === selectedDateKey) ?? null
        : null,
    [days, selectedDateKey, todayKey],
  );

  // Preserve last inspected day during Collapsible close animation so it collapses cleanly
  const lastInspectedDayRef = useRef<DaySummary | null>(null);
  if (inspectedDay) {
    lastInspectedDayRef.current = inspectedDay;
  }
  const displayDay = inspectedDay ?? lastInspectedDayRef.current;
  const displayLog = displayDay ? logsByDate[displayDay.dateKey] : undefined;

  const renderProgressIndicator = (
    progress: DayProgress,
    isTodayPill: boolean,
  ) => {
    const isLightPill = isTodayPill && profile.theme === 'dark';

    if (progress === 'solid') {
      return (
        <span
          aria-hidden="true"
          className="mt-1.5 w-[14px] h-[14px] rounded-full flex items-center justify-center"
          style={{
            backgroundColor: isLightPill ? '#059669' : 'var(--accent)',
            color: '#FFFFFF',
          }}
        >
          <Check className="w-2.5 h-2.5 stroke-[3.2]" />
        </span>
      );
    }

    if (progress === 'partial') {
      return (
        <span
          aria-hidden="true"
          className="mt-1.5 w-[14px] h-[14px] flex items-center justify-center"
        >
          <span
            className="w-[7px] h-[7px] rounded-full"
            style={{
              backgroundColor: isLightPill
                ? 'rgba(5, 150, 105, 0.72)'
                : 'var(--accent)',
              opacity: isLightPill ? 1 : 0.7,
            }}
          />
        </span>
      );
    }

    return (
      <span
        aria-hidden="true"
        className="mt-1.5 w-[14px] h-[14px] flex items-center justify-center"
      >
        <span
          className="w-[8px] h-[8px] rounded-full border-[1.5px]"
          style={{
            borderColor: isTodayPill
              ? isLightPill
                ? 'rgba(17, 19, 24, 0.24)'
                : 'rgba(255, 255, 255, 0.30)'
              : 'var(--border-strong)',
          }}
        />
      </span>
    );
  };

  return (
    <div>
      {/* 7-Day Consistency Strip — 1 clean indicator per day */}
      <div
        role="tablist"
        aria-label="Últimos 7 dias"
        className="grid grid-cols-7 gap-1"
      >
        {days.map((day) => {
          const isSelected = day.dateKey === selectedDateKey;
          const isTodayPill = isSelected && day.isToday;
          const isPastSelected = isSelected && !day.isToday;

          return (
            <button
              key={day.dateKey}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-label={`${formatDateKeyLabelPtBr(day.dateKey)}${day.isToday ? ' (Hoje)' : ''}`}
              onClick={() => onSelectDateKey(day.dateKey)}
              className={`nutre-press flex flex-col items-center justify-center rounded-[16px] min-h-[60px] py-1.5 transition-colors ${
                isTodayPill
                  ? 'bg-[var(--text)] text-[var(--bg)] shadow-sm'
                  : isPastSelected
                    ? 'bg-[var(--surface)] text-[var(--text)] ring-1 ring-[var(--accent)]/40 shadow-sm'
                    : day.isToday
                      ? 'bg-[var(--surface-2)] text-[var(--text)]'
                      : 'text-[var(--muted)] nutre-hover-surface'
              }`}
            >
              <span
                className={`text-[10px] font-semibold uppercase tracking-[0.04em] leading-none ${
                  isTodayPill
                    ? 'opacity-70'
                    : isPastSelected
                      ? 'text-[var(--accent)]'
                      : 'text-[var(--muted)]'
                }`}
              >
                {day.weekdayInitial}
              </span>

              <span
                className={`font-rounded nutre-tabular text-[14.5px] font-bold leading-tight mt-1 ${
                  isTodayPill
                    ? 'text-[var(--bg)]'
                    : isPastSelected || day.isToday
                      ? 'text-[var(--text)]'
                      : 'text-[var(--text-secondary)]'
                }`}
              >
                {day.dayNumber}
              </span>

              {renderProgressIndicator(day.progress, isTodayPill)}
            </button>
          );
        })}
      </div>

      {/* Smooth Collapsible Past-Day History Card */}
      <Collapsible
        open={Boolean(inspectedDay)}
        ariaLabel="Histórico do dia selecionado"
      >
        {displayDay && (
          <div className="pt-2.5">
            <div className="nutre-card p-3.5 border border-[var(--border-strong)]">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-rounded nutre-tabular text-[10.5px] font-bold uppercase tracking-[0.06em] text-[var(--accent)]">
                    Histórico · {formatDateKeyShortDdMm(displayDay.dateKey)}
                  </span>
                  <h3 className="text-[15px] font-bold text-[var(--text)] leading-tight mt-0.5 truncate">
                    {formatDateKeyLabelPtBr(displayDay.dateKey)}
                  </h3>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectDateKey(todayKey)}
                  className="nutre-press inline-flex items-center gap-1 min-h-[40px] px-3 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[12px] font-semibold shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Hoje
                </button>
              </div>

              {/* 3 Compact Tonal Metric Cells */}
              <div className="grid grid-cols-3 gap-2 mt-3">
                <div className="nutre-card-tonal px-2.5 py-2">
                  <div className="flex items-center gap-1 text-[10.5px] font-semibold text-[var(--accent)]">
                    <Dumbbell className="w-3 h-3 shrink-0" />
                    Proteína
                  </div>
                  <p className="font-rounded nutre-tabular text-[15px] font-extrabold text-[var(--text)] mt-0.5">
                    {displayDay.proteinGrams}g
                  </p>
                  <p className="font-rounded nutre-tabular text-[10.5px] text-[var(--muted)]">
                    de {displayDay.proteinTargetGrams}g
                  </p>
                </div>

                <div className="nutre-card-tonal px-2.5 py-2">
                  <div className="flex items-center gap-1 text-[10.5px] font-semibold text-[var(--water)]">
                    <Droplets className="w-3 h-3 shrink-0" />
                    Água
                  </div>
                  <p className="font-rounded nutre-tabular text-[15px] font-extrabold text-[var(--text)] mt-0.5">
                    {displayDay.waterMl >= 1000
                      ? formatLiters(displayDay.waterMl)
                      : `${displayDay.waterMl} ml`}
                  </p>
                  <p className="font-rounded nutre-tabular text-[10.5px] text-[var(--muted)]">
                    de {formatLiters(displayDay.waterTargetMl)}
                  </p>
                </div>

                <div className="nutre-card-tonal px-2.5 py-2">
                  <div className="flex items-center gap-1 text-[10.5px] font-semibold text-[var(--violet)]">
                    <Pill className="w-3 h-3 shrink-0" />
                    Suplem.
                  </div>
                  <p className="font-rounded nutre-tabular text-[15px] font-extrabold text-[var(--text)] mt-0.5">
                    {displayDay.supplementsTaken}/{displayDay.supplementsTotal}
                  </p>
                  <p className="font-rounded nutre-tabular text-[10.5px] text-[var(--muted)]">
                    {displayDay.calories > 0
                      ? `${displayDay.calories} kcal`
                      : 'tomados'}
                  </p>
                </div>
              </div>

              {/* Meals list or concise empty state */}
              {displayLog && displayLog.meals.length > 0 ? (
                <div className="mt-2.5 pt-2.5 border-t border-[var(--hairline)] space-y-1.5">
                  {displayLog.meals.slice(0, 4).map((meal) => (
                    <div
                      key={meal.id}
                      className="flex items-center justify-between gap-2 text-[12px]"
                    >
                      <span className="text-[var(--text)] font-medium truncate">
                        <span className="text-[var(--muted)] mr-1.5">
                          {SLOT_LABELS[meal.slot]}
                        </span>
                        {meal.title}
                      </span>
                      <span className="font-rounded nutre-tabular font-semibold text-[var(--accent)] shrink-0">
                        {meal.proteinGrams}g
                      </span>
                    </div>
                  ))}
                  {displayLog.meals.length > 4 && (
                    <p className="text-[11px] text-[var(--muted)]">
                      +{displayLog.meals.length - 4} outras refeições
                    </p>
                  )}
                </div>
              ) : (
                <p className="mt-2.5 pt-2 border-t border-[var(--hairline)] text-[12px] text-[var(--muted)]">
                  Nenhum registro neste dia.
                </p>
              )}
            </div>
          </div>
        )}
      </Collapsible>
    </div>
  );
}
