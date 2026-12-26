import { Check, ChevronDown, Flame, Plus, Sparkles } from 'lucide-react';
import type { NutreStore } from '../../store/useNutreStore';
import { AnimatedNumber, Collapsible } from '../ui';
import { getContextualProteinTip } from './todayHelpers';

interface MacroRingsCardProps {
  store: NutreStore;
  isExpanded: boolean;
  onToggleExpand: () => void;
}

interface MacroDetailDrawerProps {
  open: boolean;
  store: NutreStore;
  nowMinutes: number;
  onOpenQuickMeal?: () => void;
}

const GRAVL_PROTEIN_FLOOR = 124;

export function MacroRingsCard({
  store,
  isExpanded,
  onToggleExpand,
}: MacroRingsCardProps) {
  const { profile, proteinConsumedGrams, proteinTargetGrams, caloriesConsumed } =
    store;

  const proteinConsumed = Math.round(proteinConsumedGrams);
  const proteinTarget = Math.max(1, Math.round(proteinTargetGrams));
  const proteinRemaining = Math.max(0, proteinTarget - proteinConsumed);
  const proteinRatio = Math.min(1, proteinConsumed / proteinTarget);
  const hitProteinGoal = proteinConsumed >= proteinTarget;

  const caloriesTarget = Math.max(1, Math.round(profile.caloriesTarget));
  const caloriesDone = Math.round(caloriesConsumed);
  const caloriesRatio = Math.min(1, caloriesDone / caloriesTarget);
  const caloriesScaleX = caloriesDone > 0 ? Math.max(0.04, caloriesRatio) : 0;

  // Roomy, crisp SVG Ring geometry inside 2-col Bento tile
  const size = 108;
  const strokeWidth = 8.5;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - proteinRatio);

  return (
    <button
      type="button"
      onClick={onToggleExpand}
      aria-expanded={isExpanded}
      aria-label={`Proteína: ${proteinConsumed}g de ${proteinTarget}g. Toque para ver macros detalhados`}
      className="nutre-card nutre-press w-full text-left p-3.5 flex flex-col justify-between min-h-[228px]"
    >
      {/* Top Row: Eyebrow + Unmistakable Macros Disclosure Cue */}
      <div className="flex items-center justify-between gap-1.5 w-full min-h-[34px]">
        <span className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[var(--accent)]">
          Proteína
        </span>

        <span className="inline-flex items-center gap-0.5 px-2 py-1 rounded-full bg-[var(--surface-2)] text-[11px] font-semibold text-[var(--text-secondary)]">
          <span>Macros</span>
          <ChevronDown
            className={`w-3.5 h-3.5 text-[var(--muted)] transition-transform duration-200 ${
              isExpanded ? 'rotate-180' : ''
            }`}
          />
        </span>
      </div>

      {/* Center: Clean Animated Emerald SVG Ring */}
      <div className="my-1.5 flex items-center justify-center w-full">
        <div className="relative" style={{ width: size, height: size }}>
          <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            className="overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <linearGradient
                id="nutreProteinRingV2"
                x1="0%"
                y1="0%"
                x2="100%"
                y2="100%"
              >
                <stop offset="0%" stopColor="#34D399" />
                <stop offset="55%" stopColor="#10D48E" />
                <stop offset="100%" stopColor="#059669" />
              </linearGradient>
            </defs>

            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="var(--surface-2)"
              strokeWidth={strokeWidth}
            />

            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="url(#nutreProteinRingV2)"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
              style={{
                transition: 'stroke-dashoffset 520ms var(--ease-out-quint)',
              }}
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
            <AnimatedNumber
              value={proteinConsumed}
              format={(v) => `${Math.round(v)}g`}
              className="font-rounded text-[24px] font-extrabold tracking-[-0.03em] leading-none text-[var(--text)]"
            />
            <span
              className={`font-rounded text-[10.5px] font-semibold mt-1 leading-tight ${
                hitProteinGoal ? 'text-[var(--accent)]' : 'text-[var(--muted)]'
              }`}
            >
              {hitProteinGoal ? 'meta batida ✓' : `faltam ${proteinRemaining}g`}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom: GPU scaleX Calorie Progress Bar (Adherence-Neutral) */}
      <div className="w-full space-y-1.5 pt-1">
        <div className="h-[5px] w-full rounded-full bg-[var(--surface-2)] overflow-hidden">
          <div
            className="h-full w-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500"
            style={{
              transform: `scaleX(${caloriesScaleX})`,
              transformOrigin: 'left',
              transition: 'transform 520ms var(--ease-out-quint)',
            }}
          />
        </div>
        <div className="flex items-center justify-between gap-1">
          <span className="inline-flex items-center gap-0.5 font-rounded nutre-tabular text-[11px] font-semibold text-[var(--text-secondary)]">
            <Flame className="w-3 h-3 text-[var(--amber)] shrink-0" />
            <AnimatedNumber value={caloriesDone} />
          </span>
          <span className="font-rounded nutre-tabular text-[10.5px] text-[var(--muted)]">
            / {caloriesTarget.toLocaleString('pt-BR')} kcal
          </span>
        </div>
      </div>
    </button>
  );
}

export function MacroDetailDrawer({
  open,
  store,
  nowMinutes,
  onOpenQuickMeal,
}: MacroDetailDrawerProps) {
  const {
    profile,
    todayLog,
    proteinConsumedGrams,
    proteinTargetGrams,
    caloriesConsumed,
    supplements,
  } = store;

  const proteinConsumed = Math.round(proteinConsumedGrams);
  const proteinTarget = Math.max(1, Math.round(proteinTargetGrams));
  const hitGravlFloor = proteinConsumed >= GRAVL_PROTEIN_FLOOR;
  const caloriesDiff = Math.round(profile.caloriesTarget - caloriesConsumed);
  const isOverCalories = caloriesDiff < 0;

  const totalCarbs = Math.round(
    todayLog.meals.reduce((acc, m) => acc + (m.carbsGrams ?? 0), 0),
  );
  const totalFat = Math.round(
    todayLog.meals.reduce((acc, m) => acc + (m.fatGrams ?? 0), 0),
  );

  const hasLunch = todayLog.meals.some((m) => m.slot === 'lunch');
  const hasBreakfast = todayLog.meals.some((m) => m.slot === 'breakfast');
  const wheySupp = supplements.find(
    (s) => s.id === 'whey' || s.name.toLowerCase().includes('whey'),
  );
  const wheyTaken = wheySupp
    ? todayLog.takenSupplementIds.includes(wheySupp.id)
    : todayLog.meals.some((m) => m.slot === 'afternoon');

  const tip = getContextualProteinTip({
    proteinConsumed,
    proteinTarget,
    nowMinutes,
    hasLunch,
    hasBreakfast,
    wheyTaken,
  });

  const tipAccentColor =
    tip.tone === 'emerald'
      ? 'var(--accent)'
      : tip.tone === 'sky'
        ? 'var(--water)'
        : 'var(--amber)';

  return (
    <Collapsible open={open} ariaLabel="Detalhes de macros e dica do dia">
      <div className="pt-2">
        <div className="nutre-card p-3.5 space-y-3">
          {/* Detailed Protein Reference Header (disclosed cleanly here) */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-rounded nutre-tabular inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--surface-2)] text-[11.5px] font-semibold text-[var(--text-secondary)]">
                Meta {proteinTarget}g ·{' '}
                {profile.proteinGramsPerKg.toLocaleString('pt-BR', {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })}{' '}
                g/kg
              </span>
              <span
                className={`font-rounded nutre-tabular inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11.5px] font-semibold ${
                  hitGravlFloor
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'bg-[var(--surface-2)] text-[var(--muted)]'
                }`}
              >
                {hitGravlFloor && <Check className="w-3 h-3 stroke-[2.8]" />}
                Piso {GRAVL_PROTEIN_FLOOR}g
              </span>
            </div>
          </div>

          {/* Macro Breakdown Strip (Borderless Tonal, Adherence-Neutral) */}
          <div className="grid grid-cols-3 gap-2">
            <div className="nutre-card-tonal px-2.5 py-2 text-center">
              <span className="block text-[10.5px] font-medium text-[var(--muted)]">
                Carbo
              </span>
              <span className="font-rounded nutre-tabular text-[15px] font-bold text-[var(--text)]">
                {totalCarbs}g
              </span>
            </div>
            <div className="nutre-card-tonal px-2.5 py-2 text-center">
              <span className="block text-[10.5px] font-medium text-[var(--muted)]">
                Gordura
              </span>
              <span className="font-rounded nutre-tabular text-[15px] font-bold text-[var(--text)]">
                {totalFat}g
              </span>
            </div>
            <div className="nutre-card-tonal px-2.5 py-2 text-center">
              <span className="block text-[10.5px] font-medium text-[var(--muted)]">
                {isOverCalories ? 'Acima kcal' : 'Restam kcal'}
              </span>
              <span className="font-rounded nutre-tabular text-[15px] font-bold text-[var(--amber)]">
                {isOverCalories
                  ? `+${Math.abs(caloriesDiff).toLocaleString('pt-BR')}`
                  : caloriesDiff.toLocaleString('pt-BR')}
              </span>
            </div>
          </div>

          {/* Contextual Coaching Tip */}
          <div className="flex items-start gap-2.5 pt-0.5">
            <Sparkles
              className="w-4 h-4 shrink-0 mt-0.5"
              style={{ color: tipAccentColor }}
            />
            <div className="min-w-0">
              <p className="text-[12.5px] font-semibold text-[var(--text)] leading-snug">
                {tip.title}
              </p>
              <p className="text-[12px] text-[var(--text-secondary)] leading-snug mt-0.5">
                {tip.message}
              </p>
            </div>
          </div>

          {/* Quick Off-Plan Meal Entry */}
          {onOpenQuickMeal && (
            <button
              type="button"
              onClick={onOpenQuickMeal}
              className="nutre-press w-full min-h-[42px] rounded-[14px] bg-[var(--surface-2)] text-[var(--text)] text-[13px] font-semibold flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4 text-[var(--accent)] stroke-[2.5]" />
              Registro rápido (refeição fora do plano)
            </button>
          )}
        </div>
      </div>
    </Collapsible>
  );
}
