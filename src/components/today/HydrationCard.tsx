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
import { formatCompactLiters, formatLiters } from './todayHelpers';

interface HydrationCardProps {
  store: NutreStore;
  now: Date;
  onFeedback?: (msg: string) => void;
}

interface HydrationMicroBarProps {
  store: NutreStore;
  now: Date;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onFeedback?: (msg: string) => void;
}

const QUICK_WATER_BUTTONS = [
  { amountMl: 200, label: 'Copo', shortLabel: '+200ml' },
  { amountMl: 350, label: 'Garrafa', shortLabel: '+350ml' },
  { amountMl: 500, label: 'Squeeze', shortLabel: '+500ml' },
  { amountMl: 750, label: 'Treino', shortLabel: '+750ml' },
] as const;

export function HydrationCard({ store, now, onFeedback }: HydrationCardProps) {
  const [lastTappedAmount, setLastTappedAmount] = useState<number | null>(null);

  const { profile, todayLog, waterTargetMl, waterConsumedMl } = store;

  const pctRaw = waterTargetMl > 0 ? (waterConsumedMl / waterTargetMl) * 100 : 0;
  const pctDisplay = Math.round(pctRaw);
  const pctClamped = Math.min(100, Math.max(0, pctRaw));
  const remainingMl = Math.max(0, waterTargetMl - waterConsumedMl);
  const goalReached = waterConsumedMl >= waterTargetMl;

  const pace = useMemo(
    () =>
      getHydrationPaceStatus(
        waterConsumedMl,
        waterTargetMl,
        todayLog.isTrainingDay,
        now,
      ),
    [waterConsumedMl, waterTargetMl, todayLog.isTrainingDay, now],
  );

  const handleAddWater = (amountMl: number, label: string) => {
    store.addWater(amountMl, label);
    setLastTappedAmount(amountMl);
    window.setTimeout(() => {
      setLastTappedAmount((curr) => (curr === amountMl ? null : curr));
    }, 340);
    onFeedback?.(`+${amountMl}ml (${label}) adicionados`);
  };

  const handleToggleTraining = () => {
    const nextIsTraining = !todayLog.isTrainingDay;
    store.toggleTrainingDay();
    onFeedback?.(
      nextIsTraining
        ? `Dia de treino ativo (+${profile.trainingDayWaterBonusMl}ml na meta)`
        : 'Dia de descanso (meta base de água)',
    );
  };

  const paceShortText =
    pace.status === 'completed'
      ? 'Meta batida!'
      : pace.status === 'ahead'
        ? 'Adiantado'
        : pace.status === 'on_track'
          ? 'No ritmo'
          : 'Beba agora';

  const paceColor =
    pace.status === 'completed' || pace.status === 'ahead'
      ? 'var(--accent)'
      : pace.status === 'on_track'
        ? 'var(--water)'
        : 'var(--amber)';

  // Liquid vessel fill height (subtle inviting wave at 0%, full vessel at 100%)
  const liquidHeightPct =
    waterConsumedMl === 0 ? 7 : Math.max(14, Math.min(100, pctClamped));

  const mainValueLabel =
    waterConsumedMl >= 1000
      ? formatLiters(waterConsumedMl)
      : `${waterConsumedMl} ml`;

  return (
    <section
      aria-label="Hidratação Inteligente"
      className="nutre-card relative overflow-hidden p-3.5 flex flex-col justify-between min-h-[222px]"
    >
      {/* Waterllama Living Liquid Fill Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0"
        style={{
          height: `${liquidHeightPct}%`,
          transition: 'height 720ms cubic-bezier(0.22, 1, 0.36, 1)',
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

      {/* Top Row: Droplet + % and Interactive Training Day Pill */}
      <div className="relative z-10 flex items-center justify-between gap-1">
        <div className="inline-flex items-center gap-1 min-w-0">
          <Droplets
            className="w-3.5 h-3.5 shrink-0"
            style={{ color: goalReached ? 'var(--accent)' : 'var(--water)' }}
          />
          <span
            className="font-rounded text-[13px] font-bold leading-none"
            style={{ color: goalReached ? 'var(--accent)' : 'var(--water)' }}
          >
            {pctDisplay}%
          </span>
        </div>

        <button
          type="button"
          onClick={handleToggleTraining}
          aria-pressed={todayLog.isTrainingDay}
          aria-label={`Dia de Treino +${profile.trainingDayWaterBonusMl}ml`}
          className={`nutre-press inline-flex items-center gap-1 h-6 px-2 rounded-full text-[10px] font-semibold font-rounded shrink-0 transition-colors ${
            todayLog.isTrainingDay
              ? 'bg-[var(--water-soft)] text-[var(--water)]'
              : 'bg-[var(--surface-2)] text-[var(--muted)]'
          }`}
        >
          <Dumbbell className="w-3 h-3 shrink-0" />
          <span>
            {todayLog.isTrainingDay
              ? `Treino +${profile.trainingDayWaterBonusMl}`
              : 'Descanso'}
          </span>
        </button>
      </div>

      {/* Center Readout: Living Volume + Target + 1-line Pace */}
      <div className="relative z-10 my-1.5">
        <div className="font-rounded text-[25px] font-extrabold tracking-[-0.03em] leading-none text-[var(--text)]">
          {mainValueLabel}
        </div>
        <p className="font-rounded text-[11px] text-[var(--text-secondary)] mt-1 leading-tight">
          de {waterTargetMl.toLocaleString('pt-BR')} ml
          {!goalReached && (
            <span className="text-[var(--muted)]">
              {' '}
              · -{remainingMl.toLocaleString('pt-BR')}
            </span>
          )}
        </p>

        <div className="inline-flex items-center gap-1.5 mt-1.5">
          <span
            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
              pace.status === 'behind' ? 'animate-pulse' : ''
            }`}
            style={{ backgroundColor: paceColor }}
          />
          <span
            className="text-[11px] font-semibold leading-none"
            style={{ color: paceColor }}
          >
            {paceShortText}
          </span>
        </div>
      </div>

      {/* Bottom: Ergonomic 2x2 Tactile Quick-Add Grid (Borderless Tonal) */}
      <div className="relative z-10 grid grid-cols-2 gap-1.5">
        {QUICK_WATER_BUTTONS.map((btn) => {
          const isPop = lastTappedAmount === btn.amountMl;
          return (
            <button
              key={btn.amountMl}
              type="button"
              onClick={() => handleAddWater(btn.amountMl, btn.label)}
              aria-label={`Adicionar ${btn.amountMl}ml (${btn.label})`}
              className={`nutre-press h-[35px] rounded-[12px] font-rounded text-[12px] font-bold transition-colors flex items-center justify-center ${
                isPop
                  ? 'bg-sky-500 text-white shadow-sm'
                  : 'bg-[var(--surface-2)]/85 backdrop-blur-sm text-[var(--text)] hover:bg-[var(--surface-3)]'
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
  onFeedback,
}: HydrationMicroBarProps) {
  const { profile, todayLog, waterTargetMl, waterConsumedMl, waterStreakDays } =
    store;

  const checkpoints = useMemo(
    () => getWaterCheckpoints(waterTargetMl, todayLog.isTrainingDay),
    [waterTargetMl, todayLog.isTrainingDay],
  );

  const pace = useMemo(
    () =>
      getHydrationPaceStatus(
        waterConsumedMl,
        waterTargetMl,
        todayLog.isTrainingDay,
        now,
      ),
    [waterConsumedMl, waterTargetMl, todayLog.isTrainingDay, now],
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
    onFeedback?.(`Desfeito +${lastEntry.amountMl}ml`);
  };

  return (
    <div>
      {/* Compact 1-Line Micro-Bar (~32px) */}
      <div className="flex items-center justify-between gap-2 px-1 min-h-[32px]">
        <button
          type="button"
          onClick={onToggleExpand}
          aria-expanded={isExpanded}
          className="nutre-press inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--text-secondary)] min-w-0 py-1"
        >
          <span
            className="w-1.5 h-1.5 rounded-full shrink-0"
            style={{ backgroundColor: dotColor }}
          />
          <span className="truncate font-rounded">
            {pace.nextCheckpoint
              ? `Próx: ${pace.nextCheckpoint.time} (${formatCompactLiters(pace.nextCheckpoint.targetMl)}) · ${metCount}/6`
              : `Checkpoints ${metCount}/6 concluídos`}
          </span>
          <ChevronDown
            className={`w-3.5 h-3.5 text-[var(--muted)] shrink-0 transition-transform duration-200 ${
              isExpanded ? 'rotate-180' : ''
            }`}
          />
        </button>

        {lastEntry ? (
          <button
            type="button"
            onClick={handleUndo}
            className="nutre-press inline-flex items-center gap-1 text-[11.5px] font-semibold font-rounded text-[var(--muted)] hover:text-[var(--text)] py-1 px-2 rounded-full bg-[var(--surface)] shrink-0"
          >
            <RotateCcw className="w-3 h-3" />
            Desfazer +{lastEntry.amountMl}ml
          </button>
        ) : waterStreakDays > 0 ? (
          <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold font-rounded text-[var(--amber)] shrink-0">
            <Flame className="w-3 h-3" />
            {waterStreakDays}d água
          </span>
        ) : null}
      </div>

      {/* Expandable 6-Checkpoint Hydration Panel */}
      {isExpanded && (
        <div className="nutre-card p-3.5 mt-1.5 spring-pop space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p
                className="text-[12px] font-bold leading-snug"
                style={{ color: dotColor }}
              >
                {pace.label}
              </p>
              <p className="text-[12px] text-[var(--text-secondary)] leading-snug mt-0.5 font-rounded">
                {pace.message}
              </p>
            </div>

            <span className="font-rounded text-[11px] font-semibold text-[var(--muted)] shrink-0">
              {profile.currentWeightKg.toLocaleString('pt-BR')} kg →{' '}
              {waterTargetMl.toLocaleString('pt-BR')} ml
            </span>
          </div>

          {/* 6 Checkpoints Timeline */}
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
                    className={`relative z-10 w-[18px] h-[18px] rounded-full flex items-center justify-center transition-all ${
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
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--water)] animate-pulse" />
                    ) : isPastUnmet ? (
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--amber)]" />
                    ) : null}
                  </div>

                  <span
                    className={`mt-1 font-rounded text-[10px] font-semibold leading-tight ${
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

                  <span className="font-rounded text-[9.5px] text-[var(--muted)] leading-tight mt-0.5">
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
      )}
    </div>
  );
}
