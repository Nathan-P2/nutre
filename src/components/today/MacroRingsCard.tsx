import { Check, ChevronDown, Flame, Sparkles } from 'lucide-react';
import type { NutreStore } from '../../store/useNutreStore';
import { getContextualProteinTip } from './todayHelpers';

interface MacroRingsCardProps {
  store: NutreStore;
  isExpanded: boolean;
  onToggleExpand: () => void;
}

interface MacroDetailDrawerProps {
  store: NutreStore;
  nowMinutes: number;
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
  const hitGravlFloor = proteinConsumed >= GRAVL_PROTEIN_FLOOR;
  const hitProteinGoal = proteinConsumed >= proteinTarget;

  const caloriesTarget = Math.max(1, Math.round(profile.caloriesTarget));
  const caloriesDone = Math.round(caloriesConsumed);
  const caloriesRatio = Math.min(1, caloriesDone / caloriesTarget);

  // Compact SVG Ring geometry (98x98 for 2-col Bento Hero)
  const size = 98;
  const strokeWidth = 8.5;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - proteinRatio);

  // Subtle marker dot for Gravl 124g floor
  const gravlFraction = Math.min(0.97, GRAVL_PROTEIN_FLOOR / proteinTarget);
  const gravlAngleRad = (gravlFraction * 360 - 90) * (Math.PI / 180);
  const gravlX = size / 2 + radius * Math.cos(gravlAngleRad);
  const gravlY = size / 2 + radius * Math.sin(gravlAngleRad);

  return (
    <button
      type="button"
      onClick={onToggleExpand}
      aria-expanded={isExpanded}
      aria-label="Proteína e Energia — toque para ver detalhes de macros e dica do dia"
      className="nutre-card nutre-press w-full text-left p-3.5 flex flex-col justify-between min-h-[222px]"
    >
      {/* Top Row: Eyebrow + Gravl Floor / Ratio Pill */}
      <div className="flex items-center justify-between gap-1 w-full">
        <span className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[var(--accent)]">
          Proteína
        </span>

        <span
          className={`inline-flex items-center gap-0.5 text-[10.5px] font-semibold font-rounded ${
            hitGravlFloor ? 'text-[var(--accent)]' : 'text-[var(--muted)]'
          }`}
        >
          {hitGravlFloor ? (
            <>
              <Check className="w-3 h-3 stroke-[2.6]" />
              {GRAVL_PROTEIN_FLOOR}g
            </>
          ) : (
            <>
              {profile.proteinGramsPerKg.toLocaleString('pt-BR', {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              })}
              g/kg
            </>
          )}
          <ChevronDown
            className={`w-3 h-3 ml-0.5 text-[var(--muted)] transition-transform duration-200 ${
              isExpanded ? 'rotate-180' : ''
            }`}
          />
        </span>
      </div>

      {/* Center: Animated Emerald SVG Ring */}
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
                transition: 'stroke-dashoffset 700ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            />

            {proteinTarget > GRAVL_PROTEIN_FLOOR && (
              <circle
                cx={gravlX}
                cy={gravlY}
                r={2.8}
                fill={hitGravlFloor ? '#FFFFFF' : 'var(--muted)'}
                stroke={hitGravlFloor ? '#059669' : 'var(--surface)'}
                strokeWidth={1.4}
              />
            )}
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-1">
            <span className="font-rounded text-[23px] font-extrabold tracking-[-0.03em] leading-none text-[var(--text)]">
              {proteinConsumed}g
            </span>
            <span className="font-rounded text-[10.5px] font-medium text-[var(--muted)] mt-0.5">
              de {proteinTarget}g
            </span>
          </div>
        </div>
      </div>

      {/* Bottom: Remaining Budget + Calories Mini-Bar */}
      <div className="w-full space-y-1.5">
        <div className="flex items-baseline justify-between gap-1">
          <span
            className={`font-rounded text-[12px] font-bold leading-tight ${
              hitProteinGoal ? 'text-[var(--accent)]' : 'text-[var(--text)]'
            }`}
          >
            {hitProteinGoal ? 'Meta batida!' : `Faltam ${proteinRemaining}g`}
          </span>
          <span className="font-rounded text-[10px] text-[var(--muted)]">
            piso {GRAVL_PROTEIN_FLOOR}g
          </span>
        </div>

        {/* Calories Micro Progress */}
        <div>
          <div className="h-[5px] w-full rounded-full bg-[var(--surface-2)] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500"
              style={{
                width: `${Math.max(caloriesDone > 0 ? 4 : 0, Math.min(100, caloriesRatio * 100))}%`,
                transition: 'width 600ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            />
          </div>
          <div className="flex items-center justify-between gap-1 mt-1">
            <span className="inline-flex items-center gap-0.5 font-rounded text-[10.5px] font-semibold text-[var(--text-secondary)]">
              <Flame className="w-3 h-3 text-[var(--amber)] shrink-0" />
              {caloriesDone.toLocaleString('pt-BR')}
            </span>
            <span className="font-rounded text-[10px] text-[var(--muted)]">
              / {caloriesTarget.toLocaleString('pt-BR')} kcal
            </span>
          </div>
        </div>
      </div>
    </button>
  );
}

export function MacroDetailDrawer({ store, nowMinutes }: MacroDetailDrawerProps) {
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
  const caloriesRemaining = Math.max(
    0,
    Math.round(profile.caloriesTarget - caloriesConsumed),
  );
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
    <div className="nutre-card p-3.5 spring-pop space-y-3">
      {/* Macro Breakdown Strip (Borderless Tonal) */}
      <div className="grid grid-cols-3 gap-2">
        <div className="nutre-card-tonal px-2.5 py-2 text-center">
          <span className="block text-[10.5px] font-medium text-[var(--muted)]">
            Carbo
          </span>
          <span className="font-rounded text-[15px] font-bold text-[var(--text)]">
            {totalCarbs}g
          </span>
        </div>
        <div className="nutre-card-tonal px-2.5 py-2 text-center">
          <span className="block text-[10.5px] font-medium text-[var(--muted)]">
            Gordura
          </span>
          <span className="font-rounded text-[15px] font-bold text-[var(--text)]">
            {totalFat}g
          </span>
        </div>
        <div className="nutre-card-tonal px-2.5 py-2 text-center">
          <span className="block text-[10.5px] font-medium text-[var(--muted)]">
            Restam
          </span>
          <span className="font-rounded text-[15px] font-bold text-[var(--amber)]">
            {caloriesRemaining.toLocaleString('pt-BR')}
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
    </div>
  );
}
