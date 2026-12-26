import {
  BookOpen,
  Check,
  CheckCircle2,
  Droplets,
  Pill,
  RefreshCw,
  ShieldAlert,
  UtensilsCrossed,
} from 'lucide-react';
import type { MealSlot, Recipe } from '../../types';
import type { NutreStore } from '../../store/useNutreStore';
import {
  EQUIPMENT_LABELS,
  getActiveRoutineBlock,
  type RoutineBlockId,
} from './todayHelpers';

interface NowRoutineCardProps {
  store: NutreStore;
  nowMinutes: number;
  breakfastRecipe: Recipe | null;
  breakfastOptionsCount: number;
  onCycleBreakfast: () => void;
  afternoonRecipe: Recipe | null;
  afternoonOptionsCount: number;
  onCycleAfternoon: () => void;
  dinnerRecipe: Recipe | null;
  dinnerOptionsCount: number;
  onCycleDinner: () => void;
  onOpenRecipe: (recipeId: string) => void;
  onOpenMomsLunch: () => void;
  onOpenSosSnack: () => void;
  onFeedback?: (msg: string) => void;
}

const BLOCK_ACCENT_META: Record<
  RoutineBlockId,
  { glow: string; color: string; eyebrow: string }
> = {
  wake: {
    glow: 'radial-gradient(circle, rgba(56, 189, 248, 0.24) 0%, transparent 70%)',
    color: 'var(--water)',
    eyebrow: 'ÁGUA INICIAL',
  },
  breakfast: {
    glow: 'radial-gradient(circle, rgba(56, 189, 248, 0.22) 0%, transparent 70%)',
    color: 'var(--water)',
    eyebrow: 'CAFÉ SEM FOME',
  },
  workout: {
    glow: 'radial-gradient(circle, rgba(16, 212, 142, 0.22) 0%, transparent 70%)',
    color: 'var(--accent)',
    eyebrow: 'ACADEMIA',
  },
  lunch: {
    glow: 'radial-gradient(circle, rgba(251, 191, 36, 0.24) 0%, transparent 70%)',
    color: 'var(--amber)',
    eyebrow: 'ALMOÇO DA MÃE',
  },
  afternoon: {
    glow: 'radial-gradient(circle, rgba(167, 139, 250, 0.24) 0%, transparent 70%)',
    color: 'var(--violet)',
    eyebrow: 'WHEY DA TARDE',
  },
  dinner: {
    glow: 'radial-gradient(circle, rgba(251, 113, 133, 0.24) 0%, transparent 70%)',
    color: 'var(--danger)',
    eyebrow: 'JANTAR ANTI-LANCHE',
  },
};

export function NowRoutineCard({
  store,
  nowMinutes,
  breakfastRecipe,
  breakfastOptionsCount,
  onCycleBreakfast,
  afternoonRecipe,
  afternoonOptionsCount,
  onCycleAfternoon,
  dinnerRecipe,
  dinnerOptionsCount,
  onCycleDinner,
  onOpenRecipe,
  onOpenMomsLunch,
  onOpenSosSnack,
  onFeedback,
}: NowRoutineCardProps) {
  const { profile, todayLog, supplements } = store;
  const activeBlock = getActiveRoutineBlock(profile, nowMinutes);
  const meta = BLOCK_ACCENT_META[activeBlock];

  const hasInitialWater = store.waterConsumedMl >= 200;
  const breakfastMeals = todayLog.meals.filter((m) => m.slot === 'breakfast');
  const lunchMeals = todayLog.meals.filter((m) => m.slot === 'lunch');
  const afternoonMeals = todayLog.meals.filter((m) => m.slot === 'afternoon');
  const dinnerMeals = todayLog.meals.filter(
    (m) => m.slot === 'dinner' || m.slot === 'sos',
  );

  const wheySupp = supplements.find(
    (s) => s.id === 'whey' || s.name.toLowerCase().includes('whey'),
  );
  const isWheyTaken = wheySupp
    ? todayLog.takenSupplementIds.includes(wheySupp.id)
    : false;

  const untakenLunchSupps = supplements.filter(
    (s) =>
      s.enabled &&
      (s.id === 'vitamina-d' || s.id === 'omega-3' || s.scheduledTime === '14:00') &&
      !todayLog.takenSupplementIds.includes(s.id),
  );

  const hasIntraWater = todayLog.waterEntries.some((e) =>
    (e.label ?? '').toLowerCase().includes('treino'),
  );

  const isBlockDone =
    (activeBlock === 'wake' && hasInitialWater) ||
    (activeBlock === 'breakfast' && breakfastMeals.length > 0) ||
    (activeBlock === 'workout' && hasIntraWater) ||
    (activeBlock === 'lunch' && lunchMeals.length > 0) ||
    (activeBlock === 'afternoon' && (isWheyTaken || afternoonMeals.length > 0)) ||
    (activeBlock === 'dinner' && dinnerMeals.length > 0);

  const timeByBlock: Record<RoutineBlockId, string> = {
    wake: profile.wakeTime,
    breakfast: profile.breakfastTime,
    workout: `${profile.workoutStart}–${profile.workoutEnd}`,
    lunch: profile.lunchTime,
    afternoon: profile.afternoonTime,
    dinner: profile.dinnerTime,
  };

  const logRecipe = (recipe: Recipe, slotOverride?: MealSlot) => {
    store.logMeal({
      slot: slotOverride ?? recipe.slot,
      title: recipe.title,
      proteinGrams: recipe.proteinGrams,
      calories: recipe.calories,
      carbsGrams: recipe.carbsGrams,
      fatGrams: recipe.fatGrams,
      recipeId: recipe.id,
      proteinSource: recipe.proteinSource,
    });
    onFeedback?.(`${recipe.title} (+${recipe.proteinGrams}g prot)`);
  };

  const canCycle =
    (activeBlock === 'breakfast' && breakfastOptionsCount > 1) ||
    (activeBlock === 'afternoon' && afternoonOptionsCount > 1) ||
    (activeBlock === 'dinner' && dinnerOptionsCount > 1);

  const handleCycle = () => {
    if (activeBlock === 'breakfast') onCycleBreakfast();
    else if (activeBlock === 'afternoon') onCycleAfternoon();
    else if (activeBlock === 'dinner') onCycleDinner();
  };

  return (
    <section
      aria-label="Agora na sua rotina"
      className="nutre-card relative overflow-hidden p-4"
    >
      {/* Subtle Ambient Corner Wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -right-12 w-36 h-36 rounded-full blur-2xl opacity-80"
        style={{
          background: isBlockDone
            ? 'radial-gradient(circle, rgba(16, 212, 142, 0.22) 0%, transparent 70%)'
            : meta.glow,
        }}
      />

      {/* Eyebrow Row */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              isBlockDone ? '' : 'animate-pulse'
            }`}
            style={{ backgroundColor: isBlockDone ? 'var(--accent)' : meta.color }}
          />
          <span
            className="text-[10.5px] font-bold uppercase tracking-[0.06em] font-rounded truncate"
            style={{ color: isBlockDone ? 'var(--accent)' : meta.color }}
          >
            Agora · {timeByBlock[activeBlock]} · {meta.eyebrow}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isBlockDone && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent)]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Feito
            </span>
          )}
          {canCycle && (
            <button
              type="button"
              onClick={handleCycle}
              aria-label="Trocar sugestão"
              className="nutre-press w-7 h-7 rounded-full bg-[var(--surface-2)] text-[var(--muted)] hover:text-[var(--text)] flex items-center justify-center"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Contextual Content & 1 Giant Primary CTA */}
      <div className="relative z-10 mt-2">
        {activeBlock === 'wake' && (
          <>
            <h2 className="text-[16.5px] font-bold tracking-[-0.02em] text-[var(--text)] leading-snug">
              {hasInitialWater
                ? 'Hidratação inicial destravada'
                : 'Primeiro copo do dia'}
            </h2>
            <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5 leading-snug">
              {hasInitialWater
                ? 'Ótimo começo! Mantenha o ritmo até o café das 10h.'
                : '350ml logo ao acordar já adiantam sua meta antes da academia.'}
            </p>
            <div className="mt-3">
              <button
                type="button"
                onClick={() => {
                  store.addWater(350, 'Água ao acordar');
                  onFeedback?.('+350ml de água inicial!');
                }}
                className="nutre-press w-full min-h-[44px] rounded-[15px] bg-[var(--accent-solid)] text-white text-[13.5px] font-bold flex items-center justify-center gap-2 shadow-sm"
              >
                <Droplets className="w-4 h-4" />
                Beber +350ml agora
              </button>
            </div>
          </>
        )}

        {activeBlock === 'breakfast' && breakfastRecipe && (
          <>
            <div className="flex items-start gap-2.5">
              <span className="text-[26px] leading-none mt-0.5" aria-hidden="true">
                {breakfastRecipe.emoji}
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-[16px] font-bold tracking-[-0.02em] text-[var(--text)] leading-snug">
                  {breakfastRecipe.title}
                </h2>
                <p className="font-rounded text-[12px] text-[var(--text-secondary)] mt-0.5">
                  <strong className="text-[var(--accent)]">
                    {breakfastRecipe.proteinGrams}g prot
                  </strong>{' '}
                  · {breakfastRecipe.prepMinutes} min
                  {breakfastRecipe.equipment[0]
                    ? ` · ${EQUIPMENT_LABELS[breakfastRecipe.equipment[0]]}`
                    : ''}
                </p>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => logRecipe(breakfastRecipe, 'breakfast')}
                className="nutre-press flex-1 min-h-[44px] rounded-[15px] bg-[var(--accent-solid)] text-white text-[13.5px] font-bold flex items-center justify-center gap-1.5 shadow-sm"
              >
                <Check className="w-4 h-4 stroke-[2.6]" />
                Já comi (+{breakfastRecipe.proteinGrams}g)
              </button>
              <button
                type="button"
                onClick={() => onOpenRecipe(breakfastRecipe.id)}
                className="nutre-press min-h-[44px] px-3.5 rounded-[15px] bg-[var(--surface-2)] text-[var(--text)] text-[13px] font-semibold flex items-center justify-center gap-1.5 shrink-0"
              >
                <BookOpen className="w-4 h-4 text-[var(--water)]" />
                Receita
              </button>
            </div>
          </>
        )}

        {activeBlock === 'workout' && (
          <>
            <h2 className="text-[16.5px] font-bold tracking-[-0.02em] text-[var(--text)] leading-snug">
              Musculação + Cardio · Hidratação
            </h2>
            <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5 leading-snug font-rounded">
              {todayLog.isTrainingDay
                ? `Bônus de +${profile.trainingDayWaterBonusMl}ml ativo — garanta a água intra-treino.`
                : 'Hoje está como descanso — ative se estiver treinando.'}
            </p>
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  store.addWater(500, 'Intra-treino');
                  onFeedback?.('+500ml intra-treino registrados!');
                }}
                className="nutre-press flex-1 min-h-[44px] rounded-[15px] bg-[var(--accent-solid)] text-white text-[13.5px] font-bold flex items-center justify-center gap-1.5 shadow-sm"
              >
                <Droplets className="w-4 h-4" />
                +500ml intra-treino
              </button>
              <button
                type="button"
                onClick={() => store.toggleTrainingDay()}
                className={`nutre-press min-h-[44px] px-3.5 rounded-[15px] text-[12.5px] font-semibold shrink-0 ${
                  todayLog.isTrainingDay
                    ? 'bg-[var(--water-soft)] text-[var(--water)]'
                    : 'bg-[var(--surface-2)] text-[var(--muted)]'
                }`}
              >
                {todayLog.isTrainingDay ? 'Treino ON' : 'Descanso'}
              </button>
            </div>
          </>
        )}

        {activeBlock === 'lunch' && (
          <>
            <h2 className="text-[16.5px] font-bold tracking-[-0.02em] text-[var(--text)] leading-snug">
              {lunchMeals.length > 0
                ? lunchMeals[lunchMeals.length - 1].title
                : 'Almoço da Mãe em 1 toque'}
            </h2>
            <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5 leading-snug">
              {lunchMeals.length > 0 ? (
                <span className="font-rounded text-[var(--accent)] font-semibold">
                  +{lunchMeals[lunchMeals.length - 1].proteinGrams}g prot ·{' '}
                  {lunchMeals[lunchMeals.length - 1].calories} kcal registrados
                </span>
              ) : untakenLunchSupps.length > 0 ? (
                <span className="inline-flex items-center gap-1 text-[var(--amber)]">
                  <Pill className="w-3.5 h-3.5 shrink-0" />
                  Lembre de tomar Vit D3 + Ômega 3 junto com o prato!
                </span>
              ) : (
                'Escolha só a proteína de hoje e o tamanho do prato.'
              )}
            </p>
            <div className="mt-3">
              <button
                type="button"
                onClick={onOpenMomsLunch}
                className="nutre-press w-full min-h-[44px] rounded-[15px] bg-[var(--accent-solid)] text-white text-[13.5px] font-bold flex items-center justify-center gap-2 shadow-sm"
              >
                <UtensilsCrossed className="w-4 h-4" />
                {lunchMeals.length > 0
                  ? 'Registrar outro prato do almoço'
                  : 'Registrar Almoço da Mãe'}
              </button>
            </div>
          </>
        )}

        {activeBlock === 'afternoon' && (
          <>
            <div className="flex items-start gap-2.5">
              <span className="text-[24px] leading-none mt-0.5" aria-hidden="true">
                {afternoonRecipe?.emoji ?? '🥤'}
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-[16px] font-bold tracking-[-0.02em] text-[var(--text)] leading-snug">
                  {afternoonRecipe
                    ? afternoonRecipe.title
                    : 'Ponte do Whey da Tarde'}
                </h2>
                <p className="font-rounded text-[12px] text-[var(--text-secondary)] mt-0.5">
                  {wheySupp && !isWheyTaken
                    ? `1 scoop garante +${wheySupp.proteinBonusGrams ?? 24}g · ou faça esse upgrade sem enjoar`
                    : afternoonRecipe
                      ? `${afternoonRecipe.proteinGrams}g prot · ${afternoonRecipe.prepMinutes} min`
                      : 'Proteína estratégica para chegar tranquilo no jantar'}
                </p>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-2">
              {wheySupp && !isWheyTaken ? (
                <button
                  type="button"
                  onClick={() => {
                    store.toggleSupplement(wheySupp.id);
                    onFeedback?.(
                      `Whey marcado (+${wheySupp.proteinBonusGrams ?? 24}g prot)`,
                    );
                  }}
                  className="nutre-press flex-1 min-h-[44px] rounded-[15px] bg-[var(--accent-solid)] text-white text-[13.5px] font-bold flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Check className="w-4 h-4 stroke-[2.6]" />
                  Marcar Whey (+{wheySupp.proteinBonusGrams ?? 24}g)
                </button>
              ) : afternoonRecipe ? (
                <button
                  type="button"
                  onClick={() => logRecipe(afternoonRecipe, 'afternoon')}
                  className="nutre-press flex-1 min-h-[44px] rounded-[15px] bg-[var(--accent-solid)] text-white text-[13.5px] font-bold flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Check className="w-4 h-4 stroke-[2.6]" />
                  Já comi (+{afternoonRecipe.proteinGrams}g)
                </button>
              ) : null}

              {afternoonRecipe && (
                <button
                  type="button"
                  onClick={() => onOpenRecipe(afternoonRecipe.id)}
                  className="nutre-press min-h-[44px] px-3.5 rounded-[15px] bg-[var(--surface-2)] text-[var(--text)] text-[13px] font-semibold flex items-center justify-center gap-1.5 shrink-0"
                >
                  <BookOpen className="w-4 h-4 text-[var(--violet)]" />
                  Upgrade
                </button>
              )}
            </div>
          </>
        )}

        {activeBlock === 'dinner' && (
          <>
            {dinnerRecipe ? (
              <div className="flex items-start gap-2.5">
                <span className="text-[26px] leading-none mt-0.5" aria-hidden="true">
                  {dinnerRecipe.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-[16px] font-bold tracking-[-0.02em] text-[var(--text)] leading-snug">
                    {dinnerRecipe.title}
                  </h2>
                  <p className="font-rounded text-[12px] text-[var(--text-secondary)] mt-0.5">
                    <strong className="text-[var(--accent)]">
                      {dinnerRecipe.proteinGrams}g prot
                    </strong>{' '}
                    · {dinnerRecipe.prepMinutes} min
                    {dinnerRecipe.equipment[0]
                      ? ` · ${EQUIPMENT_LABELS[dinnerRecipe.equipment[0]]}`
                      : ''}
                  </p>
                </div>
              </div>
            ) : (
              <h2 className="text-[16.5px] font-bold text-[var(--text)]">
                Jantar Cara de Lanche
              </h2>
            )}

            <div className="mt-3 flex items-center gap-2">
              {dinnerRecipe && (
                <button
                  type="button"
                  onClick={() => logRecipe(dinnerRecipe, 'dinner')}
                  className="nutre-press flex-1 min-h-[44px] rounded-[15px] bg-[var(--accent-solid)] text-white text-[13px] font-bold flex items-center justify-center gap-1.5 shadow-sm px-3"
                >
                  <Check className="w-4 h-4 stroke-[2.6] shrink-0" />
                  <span className="truncate">Já comi (+{dinnerRecipe.proteinGrams}g)</span>
                </button>
              )}

              <button
                type="button"
                onClick={onOpenSosSnack}
                className="nutre-press min-h-[44px] px-3 rounded-[15px] bg-[var(--danger-soft)] text-[var(--danger)] text-[12.5px] font-bold flex items-center justify-center gap-1 shrink-0"
              >
                <ShieldAlert className="w-4 h-4 shrink-0" />
                SOS Lanche
              </button>

              {dinnerRecipe && (
                <button
                  type="button"
                  onClick={() => onOpenRecipe(dinnerRecipe.id)}
                  aria-label="Ver receita do jantar"
                  className="nutre-press min-h-[44px] w-[44px] rounded-[15px] bg-[var(--surface-2)] text-[var(--text)] flex items-center justify-center shrink-0"
                >
                  <BookOpen className="w-4 h-4" />
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
