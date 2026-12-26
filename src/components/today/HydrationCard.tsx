import { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  Droplets,
  Dumbbell,
  Flame,
  RotateCcw,
} from 'lucide-react';
import type { NutreStore } from '../../store/useNutreStore';
import {
  getHydrationPaceStatus,
  getWaterCheckpoints,
  parseTimeToMinutes,
} from '../../utils/calculations';
import { AnimatedNumber, Collapsible, useNutreUI } from '../ui';
import { formatCompactLiters, formatLiters } from './todayHelpers';

interface HydrationCardProps {
  store: NutreStore;
  now: Date;
}

interface HydrationMicroBarProps {
  store: NutreStore;
  now: Date;
  isExpanded: boolean;
  onToggleExpand: () => void;
}

const QUICK_WATER_BUTTONS = [
  { amountMl: 250, label: 'Copo', shortLabel: '+250' },
  { amountMl: 350, label: 'Garrafa', shortLabel: '+350' },
  { amountMl: 500, label: 'Squeeze', shortLabel: '+500' },
  { amountMl: 700, label: 'Treino', shortLabel: '+700' },
] as const;

export function HydrationCard({ store, now }: HydrationCardProps) {
  const { showToast } = useNutreUI();
  const [lastTappedAmount, setLastTappedAmount] = useState<number | null>(null);

  const { profile, todayLog, waterTargetMl, waterConsumedMl } = store;

  const pctRaw = waterTargetMl > 0 ? (waterConsumedMl / waterTargetMl) * 100 : 0;
  const pctDisplay = Math.round(pctRaw);
  const pctClamped = Math.min(100, Math.max(0, pctRaw));
  const goalReached = waterConsumedMl >= waterTargetMl;

  const handleAddWater = (amountMl: number, label: string) => {
    store.addWater(amountMl, label);
    setLastTappedAmount(amountMl);
    window.setTimeout(() => {
      setLastTappedAmount((curr) => (curr === amountMl ? null : curr));
    }, 300);

    showToast({
      message: `+${amountMl} ml registrados`,
      tone: 'info',
      actionLabel: 'Desfazer',
      onAction: () => {
        store.undoLastWater();
      },
    });
  };

  const handleToggleTraining = () => {
    const nextIsTraining = !todayLog.isTrainingDay;
    store.toggleTrainingDay();
    showToast({
      message: nextIsTraining
        ? `Dia de treino ativo (+${profile.trainingDayWaterBonusMl} ml na meta)`
        : 'Dia de descanso · meta base de água',
      tone: 'info',
    });
  };

  // GPU-composited liquid vessel fill via translateY (0% = full, 93% = calm idle wave at bottom)
  const liquidFillPct =
    waterConsumedMl === 0 ? 7 : Math.max(14, Math.min(100, pctClamped));
  const liquidTranslateY = 100 - liquidFillPct;

  return (
    <section
      aria-label="Hidratação"
      className="nutre-card relative overflow-hidden p-3.5 flex flex-col justify-between min-h-[228px]"
    >
      {/* Living Liquid Fill Background — 100% GPU-composited translateY */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          transform: `translate3d(0, ${liquidTranslateY}%, 0)`,
          transition: 'transform 620ms var(--ease-out-quint)',
        }}
      >
        {/* Animated SVG Wave Crest */}
        <div className="relative h-3.5 w-full overflow-hidden -mt-3">
          <svg
            viewBox="0 0 240 18"
            preserveAspectRatio="none"
            className="h-full w-[200%] nutre-wave-anim"
          >
            <path
              d="M0 9 Q 30 1, 60 9 T 120 9 T 180 9 T 240 9 L 240 18 L 0 18 Z"
              fill={
                goalReached
                  ? 'rgba(16, 212, 142, 0.22)'
                  : 'rgba(56, 189, 248, 0.22)'
              }
            />
          </svg>
        </div>

        {/* Translucent Liquid Body */}
        <div
          className="h-full w-full"
          style={{
            background: goalReached
              ? 'linear-gradient(180deg, rgba(16, 212, 142, 0.22) 0%, rgba(16, 212, 142, 0.06) 100%)'
              : 'linear-gradient(180deg, rgba(56, 189, 248, 0.22) 0%, rgba(56, 189, 248, 0.05) 100%)',
          }}
        />
      </div>

      {/* Top Row: Droplet + % and Accessible Training Day Toggle */}
      <div className="relative z-10 flex items-center justify-between gap-1 min-h-[34px]">
        <div
          className="inline-flex items-center gap-1 min-w-0"
          style={{ color: goalReached ? 'var(--accent)' : 'var(--water)' }}
        >
          <Droplets className="w-3.5 h-3.5 shrink-0" />
          <AnimatedNumber
            value={pctDisplay}
            format={(v) => `${Math.round(v)}%`}
            className="font-rounded text-[13px] font-bold leading-none"
          />
        </div>

        <button
          type="button"
          onClick={handleToggleTraining}
          aria-pressed={todayLog.isTrainingDay}
          aria-label={
            todayLog.isTrainingDay
              ? `Dia de treino ativo (+${profile.trainingDayWaterBonusMl} ml). Toque para alternar`
              : 'Dia de descanso. Toque para ativar bônus de treino'
          }
          className={`nutre-press relative inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-full text-[11px] font-semibold font-rounded shrink-0 transition-colors before:content-[''] before:absolute before:-inset-y-1.5 before:-inset-x-1 ${
            todayLog.isTrainingDay
              ? 'bg-[var(--water-soft)] text-[var(--water)]'
              : 'bg-[var(--surface-2)] text-[var(--muted)]'
          }`}
        >
          <Dumbbell className="w-3 h-3 shrink-0" />
          <span>{todayLog.isTrainingDay ? 'Treino' : 'Descanso'}</span>
        </button>
      </div>

      {/* Center Readout: Clean Animated Volume + Target */}
      <div className="relative z-10 my-1">
        <div className="font-rounded text-[25px] font-extrabold tracking-[-0.03em] leading-none text-[var(--text)]">
          <AnimatedNumber
            value={waterConsumedMl}
            format={(v) => {
              const rounded = Math.round(v);
              return rounded >= 1000
                ? formatLiters(rounded)
                : `${rounded.toLocaleString('pt-BR')} ml`;
            }}
          />
        </div>
        <p className="font-rounded nutre-tabular text-[11.5px] font-medium text-[var(--text-secondary)] mt-1 leading-tight">
          de {formatLiters(waterTargetMl)}
        </p>
      </div>

      {/* Bottom: Ergonomic 2x2 Quick-Add Grid (>=42px, ZERO backdrop-filter) */}
      <div className="relative z-10 grid grid-cols-2 gap-1.5">
        {QUICK_WATER_BUTTONS.map((btn) => {
          const isPop = lastTappedAmount === btn.amountMl;
          return (
            <button
              key={btn.amountMl}
              type="button"
              onClick={() => handleAddWater(btn.amountMl, btn.label)}
              aria-label={`Adicionar ${btn.amountMl} ml (${btn.label})`}
              className={`nutre-press min-h-[42px] rounded-[13px] font-rounded nutre-tabular text-[12.5px] font-bold transition-colors flex items-center justify-center ${
                isPop
                  ? 'bg-[var(--water)] text-white shadow-sm'
                  : 'bg-[var(--surface-2)] text-[var(--text)] nutre-hover-surface'
              }`}
            >
              {btn.shortLabel}
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function HydrationMicroBar({
  store,
  now,
  isExpanded,
  onToggleExpand,
}: HydrationMicroBarProps) {
  const { showToast } = useNutreUI();
  const { profile, todayLog, waterTargetMl, waterConsumedMl, waterStreakDays } =
    store;

  const checkpoints = useMemo(
    () => getWaterCheckpoints(waterTargetMl, todayLog.isTrainingDay, profile),
    [waterTargetMl, todayLog.isTrainingDay, profile],
  );

  const pace = useMemo(
    () =>
      getHydrationPaceStatus(
        waterConsumedMl,
        waterTargetMl,
        todayLog.isTrainingDay,
        now,
        profile,
      ),
    [waterConsumedMl, waterTargetMl, todayLog.isTrainingDay, now, profile],
  );

  const metCount = checkpoints.filter((c) => waterConsumedMl >= c.targetMl).length;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const lastEntry =
    todayLog.waterEntries.length > 0
      ? todayLog.waterEntries[todayLog.waterEntries.length - 1]
      : null;

  const dotColor =
    pace.status === 'completed' || pace.status === 'ahead'
      ? 'var(--accent)'
      : pace.status === 'on_track'
        ? 'var(--water)'
        : 'var(--amber)';

  const handleUndo = () => {
    if (!lastEntry) return;
    store.undoLastWater();
    showToast({
      message: `Removido +${lastEntry.amountMl} ml`,
      tone: 'neutral',
    });
  };

  return (
    <div>
      {/* Accessible >=42px Checkpoint Toggle Bar */}
      <button
        type="button"
        onClick={onToggleExpand}
        aria-expanded={isExpanded}
        className="nutre-press w-full min-h-[42px] px-3 rounded-[16px] bg-[var(--surface)]/70 flex items-center justify-between gap-2 text-left"
      >
        <div className="inline-flex items-center gap-2 min-w-0">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: dotColor }}
          />
          <span className="truncate font-rounded nutre-tabular text-[12px] font-medium text-[var(--text-secondary)]">
            {pace.nextCheckpoint
              ? `Próx: ${pace.nextCheckpoint.time} (${formatCompactLiters(pace.nextCheckpoint.targetMl)}) · ${metCount}/6`
              : `Metas de água · ${metCount}/6`}
          </span>
        </div>

        <div className="inline-flex items-center gap-2 shrink-0">
          {waterStreakDays > 0 && (
            <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold font-rounded nutre-tabular text-[var(--amber)]">
              <Flame className="w-3 h-3" />
              {waterStreakDays}d
            </span>
          )}
          <ChevronDown
            className={`w-4 h-4 text-[var(--muted)] transition-transform duration-200 ${
              isExpanded ? 'rotate-180' : ''
            }`}
          />
        </div>
      </button>

      {/* Smooth Pure-CSS Collapsible 6-Checkpoint Hydration Panel */}
      <Collapsible open={isExpanded} ariaLabel="Checkpoints de hidratação">
        <div className="pt-2">
          <div className="nutre-card p-3.5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p
                  className="text-[12.5px] font-bold leading-snug"
                  style={{ color: dotColor }}
                >
                  {pace.label}
                </p>
                <p className="text-[12px] text-[var(--text-secondary)] leading-snug mt-0.5 font-rounded">
                  {pace.message}
                </p>
              </div>

              {lastEntry && (
                <button
                  type="button"
                  onClick={handleUndo}
                  className="nutre-press inline-flex items-center gap-1 min-h-[40px] px-3 rounded-full bg-[var(--surface-2)] text-[11.5px] font-semibold font-rounded text-[var(--text-secondary)] shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                  -{lastEntry.amountMl} ml
                </button>
              )}
            </div>

            {/* 6 Dynamic Checkpoints Timeline */}
            <div className="relative grid grid-cols-6 gap-1 pt-1">
              <div
                aria-hidden="true"
                className="absolute top-[13px] left-[8%] right-[8%] h-[2px] bg-[var(--surface-2)] rounded-full"
              />

              {checkpoints.map((cp) => {
                const isMet = waterConsumedMl >= cp.targetMl;
                const isNext = !isMet && pace.nextCheckpoint?.id === cp.id;
                const isPastUnmet =
                  !isMet && parseTimeToMinutes(cp.time) <= nowMinutes;
                const isPostWorkout = cp.id === 'post-workout';

                return (
                  <div
                    key={cp.id}
                    className="relative flex flex-col items-center text-center min-w-0"
                  >
                    <div
                      className={`relative z-10 w-[18px] h-[18px] rounded-full flex items-center justify-center transition-colors ${
                        isMet
                          ? 'bg-[var(--water)] text-white check-bounce'
                          : isNext
                            ? 'bg-[var(--surface)] ring-2 ring-[var(--water)]'
                            : isPastUnmet
                              ? 'bg-[var(--surface)] ring-2 ring-[var(--amber)]'
                              : 'bg-[var(--surface-2)]'
                      }`}
                    >
                      {isMet ? (
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      ) : isNext ? (
                        <span className="w-1.5 h-1.5 rounded-full bg-[var(--water)]" />
                      ) : isPastUnmet ? (
                        <span className="w-1.5 h-1.5 rounded-full bg-[var(--amber)]" />
                      ) : null}
                    </div>

                    <span
                      className={`mt-1 font-rounded nutre-tabular text-[10px] font-semibold leading-tight ${
                        isMet
                          ? 'text-[var(--water)]'
                          : isNext
                            ? 'text-[var(--text)]'
                            : isPastUnmet
                              ? 'text-[var(--amber)]'
                              : 'text-[var(--muted)]'
                      }`}
                    >
                      {cp.shortLabel}
                    </span>

                    <span className="font-rounded nutre-tabular text-[9.5px] text-[var(--muted)] leading-tight mt-0.5">
                      {formatCompactLiters(cp.targetMl)}
                    </span>

                    {isPostWorkout && todayLog.isTrainingDay && (
                      <span className="text-[8.5px] font-bold uppercase text-[var(--water)] leading-none mt-0.5">
                        Pós
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </Collapsible>
    </div>
  );
}
