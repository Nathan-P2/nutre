import {
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  Droplets,
  Pill,
  RefreshCw,
  ShieldAlert,
  UtensilsCrossed,
} from 'lucide-react';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import type { MealSlot, Recipe } from '../../types';
import type { NutreStore } from '../../store/useNutreStore';
import { EASE, useNutreUI } from '../ui';
import {
  EQUIPMENT_LABELS,
  getActiveRoutineBlock,
  isRecipeWheyBased,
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
  onOpenRecipe?: (recipeId: string) => void;
  onOpenMomsLunch: () => void;
  onOpenSosSnack: () => void;
}

const BLOCK_ACCENT_META: Record<
  RoutineBlockId,
  { glow: string; color: string }
> = {
  wake: {
    glow: 'radial-gradient(circle, rgba(56, 189, 248, 0.22) 0%, transparent 70%)',
    color: 'var(--water)',
  },
  breakfast: {
    glow: 'radial-gradient(circle, rgba(56, 189, 248, 0.20) 0%, transparent 70%)',
    color: 'var(--water)',
  },
  workout: {
    glow: 'radial-gradient(circle, rgba(16, 212, 142, 0.20) 0%, transparent 70%)',
    color: 'var(--accent)',
  },
  lunch: {
    glow: 'radial-gradient(circle, rgba(251, 191, 36, 0.22) 0%, transparent 70%)',
    color: 'var(--amber)',
  },
  afternoon: {
    glow: 'radial-gradient(circle, rgba(167, 139, 250, 0.22) 0%, transparent 70%)',
    color: 'var(--violet)',
  },
  dinner: {
    glow: 'radial-gradient(circle, rgba(251, 113, 133, 0.20) 0%, transparent 70%)',
    color: 'var(--danger)',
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
}: NowRoutineCardProps) {
  const { openRecipe: openRecipeOverlay, showToast } = useNutreUI();
  const prefersReducedMotion = useReducedMotion();

  const { profile, todayLog, supplements } = store;
  const activeBlock = getActiveRoutineBlock(profile, nowMinutes);
  const meta = BLOCK_ACCENT_META[activeBlock];

  const handleOpenRecipe = (recipeId: string) => {
    openRecipeOverlay(recipeId);
    if (!openRecipeOverlay && onOpenRecipe) {
      onOpenRecipe(recipeId);
    }
  };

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
  const wheyBonus = wheySupp?.proteinBonusGrams ?? 24;
  const isWheyTaken = wheySupp
    ? todayLog.takenSupplementIds.includes(wheySupp.id)
    : false;
  const isWheyPlainOnly =
    isWheyTaken && !store.wheyCoveredByMeal && afternoonMeals.length === 0;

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

  const logRecipe = (recipe: Recipe, slotOverride?: MealSlot, customNote?: string) => {
    const logged = store.logMeal({
      slot: slotOverride ?? recipe.slot,
      title: recipe.title,
      proteinGrams: recipe.proteinGrams,
      calories: recipe.calories,
      carbsGrams: recipe.carbsGrams,
      fatGrams: recipe.fatGrams,
      recipeId: recipe.id,
      proteinSource: recipe.proteinSource,
    });
    showToast({
      message: customNote ?? `${recipe.title} (+${recipe.proteinGrams}g prot)`,
      tone: 'success',
      actionLabel: 'Desfazer',
      onAction: () => {
        store.removeMeal(logged.id);
      },
    });
  };

  const logWaterQuick = (amountMl: number, label: string) => {
    store.addWater(amountMl, label);
    showToast({
      message: `+${amountMl} ml registrados`,
      tone: 'info',
      actionLabel: 'Desfazer',
      onAction: () => {
        store.undoLastWater();
      },
    });
  };

  const logPlainWhey = () => {
    if (!wheySupp || isWheyTaken) return;
    store.toggleSupplement(wheySupp.id);
    showToast({
      message: `Whey registrado (+${wheyBonus}g prot)`,
      tone: 'success',
      actionLabel: 'Desfazer',
      onAction: () => {
        store.toggleSupplement(wheySupp.id);
      },
    });
  };

  const canCycle =
    (activeBlock === 'breakfast' && breakfastOptionsCount > 1) ||
    (activeBlock === 'afternoon' &&
      afternoonOptionsCount > 1 &&
      !store.wheyCoveredByMeal) ||
    (activeBlock === 'dinner' && dinnerOptionsCount > 1);

  const handleCycle = () => {
    if (activeBlock === 'breakfast') onCycleBreakfast();
    else if (activeBlock === 'afternoon') onCycleAfternoon();
    else if (activeBlock === 'dinner') onCycleDinner();
  };

  const cycleKey =
    activeBlock === 'breakfast'
      ? `b-${breakfastRecipe?.id ?? 'none'}`
      : activeBlock === 'afternoon'
        ? `a-${afternoonRecipe?.id ?? 'none'}-${isWheyPlainOnly ? 'plain' : store.wheyCoveredByMeal ? 'upg' : 'open'}`
        : activeBlock === 'dinner'
          ? `d-${dinnerRecipe?.id ?? 'none'}`
          : activeBlock;

  const afternoonUpgradeDelta =
    afternoonRecipe && isRecipeWheyBased(afternoonRecipe)
      ? Math.max(0, afternoonRecipe.proteinGrams - wheyBonus)
      : afternoonRecipe?.proteinGrams ?? 0;

  return (
    <section
      aria-label="Agora na sua rotina"
      className="nutre-card relative overflow-hidden p-4"
    >
      {/* Subtle Ambient Corner Wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -right-12 w-36 h-36 rounded-full opacity-75"
        style={{
          background: isBlockDone
            ? 'radial-gradient(circle, rgba(16, 212, 142, 0.22) 0%, transparent 70%)'
            : meta.glow,
        }}
      />

      {/* Eyebrow Row: Short & Crisp ("AGORA · 17:00") */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 min-w-0">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: isBlockDone ? 'var(--accent)' : meta.color }}
          />
          <span
            className="text-[11px] font-bold uppercase tracking-[0.06em] font-rounded nutre-tabular truncate"
            style={{ color: isBlockDone ? 'var(--accent)' : meta.color }}
          >
            Agora · {timeByBlock[activeBlock]}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isBlockDone && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[11px] font-semibold text-[var(--accent)]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Feito
            </span>
          )}
          {canCycle && (
            <button
              type="button"
              onClick={handleCycle}
              aria-label="Trocar sugestão"
              className="nutre-press min-w-[42px] min-h-[42px] -my-1.5 -mr-1 rounded-full bg-[var(--surface-2)] text-[var(--text-secondary)] flex items-center justify-center"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Contextual Content & Clear Action Row */}
      <AnimatePresence mode="wait" initial={false}>
        <m.div
          key={cycleKey}
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
          animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -3 }}
          transition={{ duration: 0.16, ease: EASE.outQuint }}
          className="relative z-10 mt-2.5"
        >
          {activeBlock === 'wake' && (
            <>
              <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--text)] leading-snug">
                {hasInitialWater ? 'Hidratação inicial feita' : 'Primeiro copo do dia'}
              </h2>
              <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5 truncate">
                {hasInitialWater
                  ? 'Ritmo aberto até o café da manhã'
                  : '350 ml ao acordar para destravar o dia'}
              </p>
              <div className="mt-3">
                <button
                  type="button"
                  onClick={() => logWaterQuick(350, 'Água ao acordar')}
                  className="nutre-press w-full min-h-[44px] rounded-[15px] bg-[var(--accent-solid)] text-white text-[13.5px] font-bold flex items-center justify-center gap-2 shadow-sm"
                >
                  <Droplets className="w-4 h-4" />
                  Beber +350 ml agora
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
                  <p className="font-rounded nutre-tabular text-[12px] text-[var(--text-secondary)] mt-0.5 truncate">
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
                  className="nutre-press flex-1 min-h-[44px] rounded-[15px] bg-[var(--accent-solid)] text-white text-[13.5px] font-bold flex items-center justify-center gap-1.5 shadow-sm px-3"
                >
                  <Check className="w-4 h-4 stroke-[2.6] shrink-0" />
                  <span className="truncate">
                    Já comi (+{breakfastRecipe.proteinGrams}g)
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenRecipe(breakfastRecipe.id)}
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
                Treino · Hidratação
              </h2>
              <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5 truncate font-rounded nutre-tabular">
                {todayLog.isTrainingDay
                  ? `Bônus +${profile.trainingDayWaterBonusMl} ml ativo · mantenha a garrafa perto`
                  : 'Hoje está em descanso · ative se for treinar'}
              </p>
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => logWaterQuick(500, 'Intra-treino')}
                  className="nutre-press flex-1 min-h-[44px] rounded-[15px] bg-[var(--accent-solid)] text-white text-[13.5px] font-bold flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Droplets className="w-4 h-4" />
                  +500 ml intra-treino
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = !todayLog.isTrainingDay;
                    store.toggleTrainingDay();
                    showToast({
                      message: next
                        ? `Treino ativo (+${profile.trainingDayWaterBonusMl} ml)`
                        : 'Dia de descanso',
                      tone: 'info',
                    });
                  }}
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
                  : 'Almoço da Mãe'}
              </h2>
              <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5 truncate">
                {lunchMeals.length > 0 ? (
                  <span className="font-rounded nutre-tabular text-[var(--accent)] font-semibold">
                    +{lunchMeals[lunchMeals.length - 1].proteinGrams}g prot ·{' '}
                    {lunchMeals[lunchMeals.length - 1].calories} kcal registrados
                  </span>
                ) : untakenLunchSupps.length > 0 ? (
                  <span className="inline-flex items-center gap-1 text-[var(--amber)]">
                    <Pill className="w-3.5 h-3.5 shrink-0" />
                    Aproveite para tomar Vit D3 + Ômega 3 junto
                  </span>
                ) : (
                  'Proteína do dia + tamanho do prato em 1 toque'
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
                    ? 'Registrar outro prato'
                    : 'Registrar Almoço da Mãe'}
                </button>
              </div>
            </>
          )}

          {activeBlock === 'afternoon' && (
            <>
              {/* Case 1: Upgrade or afternoon meal already logged */}
              {store.wheyCoveredByMeal || afternoonMeals.length > 0 ? (
                <>
                  <h2 className="text-[16px] font-bold tracking-[-0.02em] text-[var(--text)] leading-snug">
                    {afternoonMeals[afternoonMeals.length - 1]?.title ??
                      'Lanche da tarde registrado'}
                  </h2>
                  <p className="font-rounded nutre-tabular text-[12px] text-[var(--accent)] font-semibold mt-0.5 truncate">
                    +{afternoonMeals[afternoonMeals.length - 1]?.proteinGrams ?? wheyBonus}g prot · tudo certo para chegar leve no jantar
                  </p>
                  {afternoonRecipe && (
                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenRecipe(afternoonRecipe.id)}
                        className="nutre-press flex-1 min-h-[44px] rounded-[15px] bg-[var(--surface-2)] text-[var(--text)] text-[13px] font-semibold flex items-center justify-center gap-1.5"
                      >
                        <BookOpen className="w-4 h-4 text-[var(--violet)]" />
                        Ver receita do upgrade
                      </button>
                    </div>
                  )}
                </>
              ) : isWheyPlainOnly ? (
                /* Case 2: Plain Whey already marked — calm feedback + optional delta upgrade */
                <>
                  <h2 className="text-[16px] font-bold tracking-[-0.02em] text-[var(--text)] leading-snug">
                    Whey da tarde garantido (+{wheyBonus}g)
                  </h2>
                  <p className="font-rounded nutre-tabular text-[12px] text-[var(--text-secondary)] mt-0.5 truncate">
                    {afternoonRecipe && afternoonUpgradeDelta > 0
                      ? `Quer turbinar? ${afternoonRecipe.title} (+${afternoonUpgradeDelta}g extras)`
                      : 'Proteína da tarde em dia · próximo passo é o jantar'}
                  </p>
                  {afternoonRecipe && (
                    <div className="mt-3 flex items-center gap-2">
                      {afternoonUpgradeDelta > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            logRecipe(
                              afternoonRecipe,
                              'afternoon',
                              `${afternoonRecipe.title} (+${afternoonUpgradeDelta}g extras)`,
                            )
                          }
                          className="nutre-press flex-1 min-h-[44px] rounded-[15px] bg-[var(--surface-2)] text-[var(--text)] text-[13px] font-bold flex items-center justify-center gap-1.5 px-3"
                        >
                          <Check className="w-4 h-4 text-[var(--accent)] stroke-[2.6] shrink-0" />
                          <span className="truncate">
                            Turbinar (+{afternoonUpgradeDelta}g)
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleOpenRecipe(afternoonRecipe.id)}
                        className="nutre-press min-h-[44px] px-3.5 rounded-[15px] bg-[var(--surface-2)] text-[var(--text)] text-[13px] font-semibold flex items-center justify-center gap-1.5 shrink-0"
                      >
                        <BookOpen className="w-4 h-4 text-[var(--violet)]" />
                        Receita
                      </button>
                    </div>
                  )}
                </>
              ) : afternoonRecipe ? (
                /* Case 3: Fresh afternoon card — primary CTA matches displayed upgrade recipe! */
                <>
                  <button
                    type="button"
                    onClick={() => handleOpenRecipe(afternoonRecipe.id)}
                    className="nutre-press w-full text-left flex items-center gap-2.5 rounded-[14px] -mx-1 px-1 py-0.5"
                  >
                    <span className="text-[26px] leading-none shrink-0" aria-hidden="true">
                      {afternoonRecipe.emoji}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h2 className="text-[16px] font-bold tracking-[-0.02em] text-[var(--text)] leading-snug">
                        {afternoonRecipe.title}
                      </h2>
                      <p className="font-rounded nutre-tabular text-[12px] text-[var(--text-secondary)] mt-0.5 truncate">
                        <strong className="text-[var(--accent)]">
                          {afternoonRecipe.proteinGrams}g prot
                        </strong>{' '}
                        · {afternoonRecipe.prepMinutes} min
                        {afternoonRecipe.equipment[0]
                          ? ` · ${EQUIPMENT_LABELS[afternoonRecipe.equipment[0]]}`
                          : ''}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[var(--muted)] shrink-0" />
                  </button>

                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => logRecipe(afternoonRecipe, 'afternoon')}
                      className="nutre-press flex-1 min-h-[44px] rounded-[15px] bg-[var(--accent-solid)] text-white text-[13px] font-bold flex items-center justify-center gap-1.5 shadow-sm px-3"
                    >
                      <Check className="w-4 h-4 stroke-[2.6] shrink-0" />
                      <span className="truncate">
                        Fiz este upgrade (+{afternoonRecipe.proteinGrams}g)
                      </span>
                    </button>

                    {wheySupp && (
                      <button
                        type="button"
                        onClick={logPlainWhey}
                        className="nutre-press min-h-[44px] px-3 rounded-[15px] bg-[var(--surface-2)] text-[var(--text)] font-rounded nutre-tabular text-[12.5px] font-semibold flex items-center justify-center shrink-0 whitespace-nowrap"
                      >
                        Só Whey (+{wheyBonus}g)
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <h2 className="text-[16px] font-bold tracking-[-0.02em] text-[var(--text)] leading-snug">
                    Whey da Tarde
                  </h2>
                  <p className="font-rounded nutre-tabular text-[12px] text-[var(--text-secondary)] mt-0.5 truncate">
                    +{wheyBonus}g · 1 scoop rápido
                  </p>
                  {wheySupp && (
                    <div className="mt-3">
                      <button
                        type="button"
                        onClick={logPlainWhey}
                        className="nutre-press w-full min-h-[44px] rounded-[15px] bg-[var(--accent-solid)] text-white text-[13.5px] font-bold flex items-center justify-center gap-1.5 shadow-sm"
                      >
                        <Check className="w-4 h-4 stroke-[2.6]" />
                        Marcar Whey (+{wheyBonus}g)
                      </button>
                    </div>
                  )}
                </>
              )}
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
                    <p className="font-rounded nutre-tabular text-[12px] text-[var(--text-secondary)] mt-0.5 truncate">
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
                <>
                  <h2 className="text-[16.5px] font-bold text-[var(--text)]">
                    Jantar Prático
                  </h2>
                  <p className="text-[12px] text-[var(--text-secondary)] mt-0.5 truncate">
                    Cara de lanche para fechar o dia leve
                  </p>
                </>
              )}

              <div className="mt-3 flex items-center gap-2">
                {dinnerRecipe && (
                  <button
                    type="button"
                    onClick={() => logRecipe(dinnerRecipe, 'dinner')}
                    className="nutre-press flex-1 min-h-[44px] rounded-[15px] bg-[var(--accent-solid)] text-white text-[13px] font-bold flex items-center justify-center gap-1.5 shadow-sm px-3"
                  >
                    <Check className="w-4 h-4 stroke-[2.6] shrink-0" />
                    <span className="truncate">
                      Já comi (+{dinnerRecipe.proteinGrams}g)
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onOpenSosSnack}
                  className="nutre-press min-h-[44px] px-3 rounded-[15px] bg-[var(--danger-soft)] text-[var(--danger)] text-[12.5px] font-bold flex items-center justify-center gap-1 shrink-0"
                >
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  Lanche SOS
                </button>

                {dinnerRecipe && (
                  <button
                    type="button"
                    onClick={() => handleOpenRecipe(dinnerRecipe.id)}
                    aria-label="Ver receita do jantar"
                    className="nutre-press min-h-[44px] w-[44px] rounded-[15px] bg-[var(--surface-2)] text-[var(--text)] flex items-center justify-center shrink-0"
                  >
                    <BookOpen className="w-4 h-4" />
                  </button>
                )}
              </div>
            </>
          )}
        </m.div>
      </AnimatePresence>
    </section>
  );
}
