import { useMemo } from 'react';
import { ArrowLeft, Droplets, Dumbbell, Flame, Pill } from 'lucide-react';
import type { NutreStore } from '../../store/useNutreStore';
import {
  addDaysToDateKey,
  calculateProteinTargetGrams,
  calculateWaterTargetMl,
} from '../../utils/calculations';
import {
  SLOT_LABELS,
  formatDateKeyLabelPtBr,
  formatLiters,
  parseDateKeyParts,
} from './todayHelpers';

interface WeekStripProps {
  store: NutreStore;
  selectedDateKey: string;
  onSelectDateKey: (dateKey: string) => void;
}

type DotLevel = 'none' | 'partial' | 'full';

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
  waterLevel: DotLevel;
  proteinLevel: DotLevel;
  suppLevel: DotLevel;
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
        let supProt = 0;
        let supCal = 0;
        for (const sup of supplements) {
          if (log.takenSupplementIds.includes(sup.id)) {
            supProt += sup.proteinBonusGrams ?? 0;
            supCal += sup.caloriesBonus ?? 0;
          }
        }
        proteinGrams = Math.round(mealProt + supProt);
        calories = Math.round(mealCal + supCal);
      }

      const takenSet = new Set(log?.takenSupplementIds ?? []);
      const supplementsTaken = enabledSupplements.filter((s) =>
        takenSet.has(s.id),
      ).length;

      const waterLevel: DotLevel =
        waterMl >= waterTarget * 0.8
          ? 'full'
          : waterMl > 0
            ? 'partial'
            : 'none';

      const proteinLevel: DotLevel =
        proteinGrams >= GRAVL_FLOOR || proteinGrams >= proteinTarget * 0.8
          ? 'full'
          : proteinGrams > 0
            ? 'partial'
            : 'none';

      const suppLevel: DotLevel =
        enabledCount > 0 && supplementsTaken >= enabledCount
          ? 'full'
          : supplementsTaken > 0
            ? 'partial'
            : 'none';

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
        waterLevel,
        proteinLevel,
        suppLevel,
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

  const inspectedLog = inspectedDay ? logsByDate[inspectedDay.dateKey] : undefined;

  const getDotStyle = (
    level: DotLevel,
    kind: 'water' | 'protein' | 'supp',
    isInvertedPill: boolean,
  ): React.CSSProperties => {
    const isLightPill = isInvertedPill && profile.theme === 'dark';
    const isDarkPill = isInvertedPill && profile.theme === 'light';

    const color = isLightPill
      ? kind === 'water'
        ? '#0284C7'
        : kind === 'protein'
          ? '#059669'
          : '#7C3AED'
      : isDarkPill
        ? kind === 'water'
          ? '#38BDF8'
          : kind === 'protein'
            ? '#10D48E'
            : '#A78BFA'
        : kind === 'water'
          ? 'var(--water)'
          : kind === 'protein'
            ? 'var(--accent)'
            : 'var(--violet)';

    if (level === 'full') {
      return { backgroundColor: color };
    }
    if (level === 'partial') {
      return { backgroundColor: color, opacity: 0.45 };
    }
    return {
      backgroundColor: isInvertedPill
        ? isLightPill
          ? 'rgba(17, 19, 24, 0.16)'
          : 'rgba(255, 255, 255, 0.22)'
        : 'var(--border-strong)',
      opacity: isInvertedPill ? 1 : 0.65,
    };
  };

  return (
    <div>
      {/* 7-Day Consistency Strip (Cal AI inspired) */}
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
              className={`nutre-press flex flex-col items-center justify-center rounded-[16px] py-1.5 transition-colors ${
                isTodayPill
                  ? 'bg-[var(--text)] text-[var(--bg)] shadow-sm'
                  : isPastSelected
                    ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm'
                    : day.isToday
                      ? 'bg-[var(--surface-2)] text-[var(--text)]'
                      : 'text-[var(--muted)] hover:bg-[var(--surface)]/60'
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
                className={`font-rounded text-[14.5px] font-bold leading-tight mt-1 ${
                  isTodayPill
                    ? 'text-[var(--bg)]'
                    : isPastSelected || day.isToday
                      ? 'text-[var(--text)]'
                      : 'text-[var(--text-secondary)]'
                }`}
              >
                {day.dayNumber}
              </span>

              {/* 3 Consistency Micro-Dots: Water / Protein / Supplements */}
              <div className="flex items-center gap-[3px] mt-1" aria-hidden="true">
                <span
                  className="w-[4.5px] h-[4.5px] rounded-full transition-opacity"
                  style={getDotStyle(day.waterLevel, 'water', isTodayPill)}
                />
                <span
                  className="w-[4.5px] h-[4.5px] rounded-full transition-opacity"
                  style={getDotStyle(day.proteinLevel, 'protein', isTodayPill)}
                />
                <span
                  className="w-[4.5px] h-[4.5px] rounded-full transition-opacity"
                  style={getDotStyle(day.suppLevel, 'supp', isTodayPill)}
                />
              </div>
            </button>
          );
        })}
      </div>

      {/* Read-only Past Day Summary Card */}
      {inspectedDay && (
        <div className="nutre-card p-3.5 mt-2.5 spring-pop">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--muted)]">
                Resumo do dia
              </span>
              <h3 className="text-[15px] font-bold text-[var(--text)] leading-tight mt-0.5">
                {formatDateKeyLabelPtBr(inspectedDay.dateKey)}
              </h3>
            </div>

            <button
              type="button"
              onClick={() => onSelectDateKey(todayKey)}
              className="nutre-press inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[12px] font-semibold shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Voltar para Hoje
            </button>
          </div>

          {/* 3 Compact Tonal Metric Cells */}
          <div className="grid grid-cols-3 gap-2 mt-3">
            <div className="nutre-card-tonal px-2.5 py-2">
              <div className="flex items-center gap-1 text-[10.5px] font-semibold text-[var(--accent)]">
                <Dumbbell className="w-3 h-3 shrink-0" />
                Proteína
              </div>
              <p className="font-rounded text-[15px] font-extrabold text-[var(--text)] mt-0.5">
                {inspectedDay.proteinGrams}g
              </p>
              <p className="font-rounded text-[10.5px] text-[var(--muted)]">
                de {inspectedDay.proteinTargetGrams}g
              </p>
            </div>

            <div className="nutre-card-tonal px-2.5 py-2">
              <div className="flex items-center gap-1 text-[10.5px] font-semibold text-[var(--water)]">
                <Droplets className="w-3 h-3 shrink-0" />
                Água
              </div>
              <p className="font-rounded text-[15px] font-extrabold text-[var(--text)] mt-0.5">
                {inspectedDay.waterMl >= 1000
                  ? formatLiters(inspectedDay.waterMl)
                  : `${inspectedDay.waterMl} ml`}
              </p>
              <p className="font-rounded text-[10.5px] text-[var(--muted)]">
                de {formatLiters(inspectedDay.waterTargetMl)}
              </p>
            </div>

            <div className="nutre-card-tonal px-2.5 py-2">
              <div className="flex items-center gap-1 text-[10.5px] font-semibold text-[var(--violet)]">
                <Pill className="w-3 h-3 shrink-0" />
                Suplem.
              </div>
              <p className="font-rounded text-[15px] font-extrabold text-[var(--text)] mt-0.5">
                {inspectedDay.supplementsTaken}/{inspectedDay.supplementsTotal}
              </p>
              <p className="font-rounded text-[10.5px] text-[var(--muted)]">
                {inspectedDay.calories > 0 ? `${inspectedDay.calories} kcal` : 'tomados'}
              </p>
            </div>
          </div>

          {/* Meals list or gentle empty state */}
          {inspectedLog && inspectedLog.meals.length > 0 ? (
            <div className="mt-2.5 pt-2.5 border-t border-[var(--hairline)] space-y-1.5">
              {inspectedLog.meals.slice(0, 4).map((meal) => (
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
                  <span className="font-rounded font-semibold text-[var(--accent)] shrink-0">
                    {meal.proteinGrams}g
                  </span>
                </div>
              ))}
              {inspectedLog.meals.length > 4 && (
                <p className="text-[11px] text-[var(--muted)]">
                  +{inspectedLog.meals.length - 4} outras refeições
                </p>
              )}
            </div>
          ) : (
            <div className="mt-2.5 pt-2 border-t border-[var(--hairline)] flex items-center gap-1.5 text-[11.5px] text-[var(--muted)]">
              <Flame className="w-3.5 h-3.5 text-[var(--amber)] shrink-0" />
              <span>Sem refeições registradas nesta data. Foco na consistência de hoje!</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
