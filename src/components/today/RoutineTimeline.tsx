import { useState } from 'react';
import {
  Check,
  ChevronDown,
  Coffee,
  Droplets,
  Dumbbell,
  Moon,
  Plus,
  ShieldAlert,
  Sparkles,
  Sun,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import type { LoggedMeal, MealSlot, Recipe } from '../../types';
import type { NutreStore } from '../../store/useNutreStore';
import { Collapsible, useNutreUI } from '../ui';
import {
  SLOT_LABELS,
  formatTimeFromIso,
  getActiveRoutineBlock,
  type RoutineBlockId,
} from './todayHelpers';

interface RoutineTimelineProps {
  store: NutreStore;
  nowMinutes: number;
  breakfastRecipe: Recipe | null;
  afternoonRecipe: Recipe | null;
  dinnerRecipe: Recipe | null;
  onOpenRecipe?: (recipeId: string) => void;
  onOpenMomsLunch: () => void;
  onOpenSosSnack: () => void;
  onOpenQuickMeal?: () => void;
}

export function RoutineTimeline({
  store,
  nowMinutes,
  breakfastRecipe,
  afternoonRecipe,
  dinnerRecipe,
  onOpenRecipe,
  onOpenMomsLunch,
  onOpenSosSnack,
  onOpenQuickMeal,
}: RoutineTimelineProps) {
  const { openRecipe: openRecipeOverlay, showToast } = useNutreUI();
  const [roadmapOpen, setRoadmapOpen] = useState(false);

  const { profile, todayLog, supplements } = store;
  const activeBlock = getActiveRoutineBlock(profile, nowMinutes);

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
  const hasIntraWater = todayLog.waterEntries.some((e) =>
    (e.label ?? '').toLowerCase().includes('treino'),
  );

  const wheySupp = supplements.find(
    (s) => s.id === 'whey' || s.name.toLowerCase().includes('whey'),
  );
  const wheyBonus = wheySupp?.proteinBonusGrams ?? 24;
  const isWheyTaken = wheySupp
    ? todayLog.takenSupplementIds.includes(wheySupp.id)
    : false;

  const isBreakfastDone = breakfastMeals.length > 0;
  const isLunchDone = lunchMeals.length > 0;
  const isAfternoonDone = isWheyTaken || afternoonMeals.length > 0;
  const isDinnerDone = dinnerMeals.length > 0;

  const completedCount =
    Number(hasInitialWater) +
    Number(isBreakfastDone) +
    Number(hasIntraWater) +
    Number(isLunchDone) +
    Number(isAfternoonDone) +
    Number(isDinnerDone);

  const logRecipeQuick = (recipe: Recipe, slotOverride?: MealSlot) => {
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
      message: `${recipe.title} (+${recipe.proteinGrams}g prot)`,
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

  const handleRemoveMeal = (meal: LoggedMeal) => {
    store.removeMeal(meal.id);
    showToast({
      message: 'Refeição removida',
      tone: 'neutral',
      actionLabel: 'Desfazer',
      onAction: () => {
        store.logMeal({
          id: meal.id,
          timestamp: meal.timestamp,
          slot: meal.slot,
          title: meal.title,
          proteinGrams: meal.proteinGrams,
          calories: meal.calories,
          carbsGrams: meal.carbsGrams,
          fatGrams: meal.fatGrams,
          recipeId: meal.recipeId,
          proteinSource: meal.proteinSource,
          isMomsLunch: meal.isMomsLunch,
          isQuickLog: meal.isQuickLog,
          includesWheySupplement: meal.includesWheySupplement,
        });
      },
    });
  };

  const renderStatusIcon = (
    id: RoutineBlockId,
    isDone: boolean,
    icon: React.ReactNode,
  ) => {
    const isCurrent = activeBlock === id;
    if (isDone) {
      return (
        <div className="w-7 h-7 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
          <Check className="w-3.5 h-3.5 stroke-[2.8]" />
        </div>
      );
    }
    if (isCurrent) {
      return (
        <div className="w-7 h-7 rounded-full bg-[var(--water-soft)] text-[var(--water)] flex items-center justify-center shrink-0 ring-2 ring-[var(--water)]/30">
          {icon}
        </div>
      );
    }
    return (
      <div className="w-7 h-7 rounded-full bg-[var(--surface-2)] text-[var(--muted)] flex items-center justify-center shrink-0">
        {icon}
      </div>
    );
  };

  return (
    <div className="space-y-3.5">
      {/* Quiet Collapsible Routine Roadmap (Deduplicated against NowRoutineCard) */}
      <section aria-label="Rotina completa">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setRoadmapOpen((v) => !v)}
            aria-expanded={roadmapOpen}
            className="nutre-card nutre-press flex-1 min-h-[46px] !rounded-[18px] px-3.5 flex items-center justify-between gap-2 text-left"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[13px] font-semibold text-[var(--text)]">
                Rotina completa
              </span>
              <span className="font-rounded nutre-tabular px-2 py-0.5 rounded-full bg-[var(--surface-2)] text-[11.5px] font-bold text-[var(--text-secondary)]">
                {completedCount}/6
              </span>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-[var(--muted)] shrink-0 transition-transform duration-200 ${
                roadmapOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {onOpenQuickMeal && (
            <button
              type="button"
              onClick={onOpenQuickMeal}
              className="nutre-card nutre-press min-h-[46px] !rounded-[18px] px-3.5 text-[12.5px] font-semibold text-[var(--text)] inline-flex items-center gap-1.5 shrink-0"
            >
              <Plus className="w-4 h-4 text-[var(--accent)] stroke-[2.5]" />
              <span>Rápido</span>
            </button>
          )}
        </div>

        <Collapsible open={roadmapOpen} ariaLabel="Etapas da rotina do dia">
          <div className="pt-2">
            <div className="nutre-inset-group">
              {/* 1. Acordar + Água */}
              <div className="nutre-inset-row nutre-inset-row-icon px-3.5 py-2.5 flex items-center gap-3">
                {renderStatusIcon('wake', hasInitialWater, <Sun className="w-3.5 h-3.5" />)}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-rounded nutre-tabular text-[11.5px] font-bold text-[var(--muted)]">
                      {profile.wakeTime}
                    </span>
                    <span
                      className={`text-[13.5px] font-semibold ${
                        hasInitialWater ? 'text-[var(--muted)]' : 'text-[var(--text)]'
                      }`}
                    >
                      Água inicial
                    </span>
                  </div>
                </div>
                {hasInitialWater ? (
                  <span className="font-rounded text-[11.5px] font-semibold text-[var(--accent)] shrink-0">
                    Feito
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => logWaterQuick(350, 'Água ao acordar')}
                    className="nutre-press min-h-[40px] px-3 rounded-full bg-[var(--water-soft)] text-[var(--water)] font-rounded nutre-tabular text-[12px] font-bold shrink-0"
                  >
                    +350 ml
                  </button>
                )}
              </div>

              {/* 2. Café Sem Fome */}
              <div className="nutre-inset-row nutre-inset-row-icon px-3.5 py-2.5 flex items-center gap-3">
                {renderStatusIcon(
                  'breakfast',
                  isBreakfastDone,
                  <Coffee className="w-3.5 h-3.5" />,
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-rounded nutre-tabular text-[11.5px] font-bold text-[var(--muted)]">
                      {profile.breakfastTime}
                    </span>
                    <span
                      className={`text-[13.5px] font-semibold ${
                        isBreakfastDone ? 'text-[var(--muted)]' : 'text-[var(--text)]'
                      }`}
                    >
                      Café Sem Fome
                    </span>
                  </div>
                  {!isBreakfastDone && breakfastRecipe && (
                    <button
                      type="button"
                      onClick={() => handleOpenRecipe(breakfastRecipe.id)}
                      className="text-left text-[12px] text-[var(--text-secondary)] leading-snug mt-0.5 block"
                    >
                      {breakfastRecipe.emoji} {breakfastRecipe.title} ·{' '}
                      <span className="font-rounded nutre-tabular font-semibold text-[var(--accent)]">
                        {breakfastRecipe.proteinGrams}g
                      </span>
                    </button>
                  )}
                </div>
                {isBreakfastDone ? (
                  <span className="font-rounded nutre-tabular text-[11.5px] font-semibold text-[var(--accent)] shrink-0">
                    +{breakfastMeals[breakfastMeals.length - 1].proteinGrams}g
                  </span>
                ) : breakfastRecipe ? (
                  <button
                    type="button"
                    onClick={() => logRecipeQuick(breakfastRecipe, 'breakfast')}
                    className="nutre-press min-h-[40px] px-3 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[12px] font-semibold shrink-0"
                  >
                    Já comi
                  </button>
                ) : null}
              </div>

              {/* 3. Academia */}
              <div className="nutre-inset-row nutre-inset-row-icon px-3.5 py-2.5 flex items-center gap-3">
                {renderStatusIcon(
                  'workout',
                  hasIntraWater,
                  <Dumbbell className="w-3.5 h-3.5" />,
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-rounded nutre-tabular text-[11.5px] font-bold text-[var(--muted)]">
                      {profile.workoutStart}
                    </span>
                    <span
                      className={`text-[13.5px] font-semibold ${
                        hasIntraWater ? 'text-[var(--muted)]' : 'text-[var(--text)]'
                      }`}
                    >
                      Treino
                    </span>
                    {!hasIntraWater && (
                      <span className="font-rounded nutre-tabular text-[11px] text-[var(--muted)]">
                        {profile.workoutStart}–{profile.workoutEnd}
                      </span>
                    )}
                  </div>
                </div>
                {hasIntraWater ? (
                  <span className="font-rounded text-[11.5px] font-semibold text-[var(--accent)] shrink-0">
                    Feito
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => logWaterQuick(500, 'Intra-treino')}
                    className="nutre-press min-h-[40px] px-3 rounded-full bg-[var(--water-soft)] text-[var(--water)] font-rounded nutre-tabular text-[12px] font-bold inline-flex items-center gap-1 shrink-0"
                  >
                    <Droplets className="w-3 h-3" />
                    +500 ml
                  </button>
                )}
              </div>

              {/* 4. Almoço da Mãe */}
              <div className="nutre-inset-row nutre-inset-row-icon px-3.5 py-2.5 flex items-center gap-3">
                {renderStatusIcon(
                  'lunch',
                  isLunchDone,
                  <UtensilsCrossed className="w-3.5 h-3.5" />,
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-rounded nutre-tabular text-[11.5px] font-bold text-[var(--muted)]">
                      {profile.lunchTime}
                    </span>
                    <span
                      className={`text-[13.5px] font-semibold ${
                        isLunchDone ? 'text-[var(--muted)]' : 'text-[var(--text)]'
                      }`}
                    >
                      Almoço da Mãe
                    </span>
                  </div>
                </div>
                {isLunchDone ? (
                  <span className="font-rounded nutre-tabular text-[11.5px] font-semibold text-[var(--accent)] shrink-0">
                    +{lunchMeals[lunchMeals.length - 1].proteinGrams}g
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenMomsLunch}
                    aria-label="Registrar Almoço da Mãe"
                    className="nutre-press min-h-[40px] px-3 rounded-full bg-[var(--amber-soft)] text-[var(--amber)] text-[12px] font-bold shrink-0"
                  >
                    Registrar
                  </button>
                )}
              </div>

              {/* 5. Whey / Lanche da Tarde */}
              <div className="nutre-inset-row nutre-inset-row-icon px-3.5 py-2.5 flex items-center gap-3">
                {renderStatusIcon(
                  'afternoon',
                  isAfternoonDone,
                  <Sparkles className="w-3.5 h-3.5" />,
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-rounded nutre-tabular text-[11.5px] font-bold text-[var(--muted)]">
                      {profile.afternoonTime}
                    </span>
                    <span
                      className={`text-[13.5px] font-semibold ${
                        isAfternoonDone ? 'text-[var(--muted)]' : 'text-[var(--text)]'
                      }`}
                    >
                      Whey da Tarde
                    </span>
                  </div>
                  {!isAfternoonDone && afternoonRecipe && (
                    <button
                      type="button"
                      onClick={() => handleOpenRecipe(afternoonRecipe.id)}
                      className="text-left text-[12px] text-[var(--text-secondary)] leading-snug mt-0.5 block"
                    >
                      {afternoonRecipe.emoji} {afternoonRecipe.title} ·{' '}
                      <span className="font-rounded nutre-tabular font-semibold text-[var(--accent)]">
                        {afternoonRecipe.proteinGrams}g
                      </span>
                    </button>
                  )}
                </div>
                {isAfternoonDone ? (
                  <span className="font-rounded nutre-tabular text-[11.5px] font-semibold text-[var(--accent)] shrink-0">
                    +{afternoonMeals[afternoonMeals.length - 1]?.proteinGrams ?? wheyBonus}g
                  </span>
                ) : wheySupp ? (
                  <button
                    type="button"
                    onClick={() => {
                      store.toggleSupplement(wheySupp.id);
                      showToast({
                        message: `Whey registrado (+${wheyBonus}g prot)`,
                        tone: 'success',
                        actionLabel: 'Desfazer',
                        onAction: () => store.toggleSupplement(wheySupp.id),
                      });
                    }}
                    className="nutre-press min-h-[40px] px-3 rounded-full bg-[var(--violet-soft)] text-[var(--violet)] text-[12px] font-semibold shrink-0 font-rounded nutre-tabular"
                  >
                    +{wheyBonus}g Whey
                  </button>
                ) : afternoonRecipe ? (
                  <button
                    type="button"
                    onClick={() => logRecipeQuick(afternoonRecipe, 'afternoon')}
                    className="nutre-press min-h-[40px] px-3 rounded-full bg-[var(--violet-soft)] text-[var(--violet)] text-[12px] font-semibold shrink-0"
                  >
                    Já comi
                  </button>
                ) : null}
              </div>

              {/* 6. Jantar Anti-Lanche */}
              <div className="nutre-inset-row nutre-inset-row-icon px-3.5 py-2.5 flex items-center gap-3">
                {renderStatusIcon(
                  'dinner',
                  isDinnerDone,
                  <Moon className="w-3.5 h-3.5" />,
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-rounded nutre-tabular text-[11.5px] font-bold text-[var(--muted)]">
                      {profile.dinnerTime}
                    </span>
                    <span
                      className={`text-[13.5px] font-semibold ${
                        isDinnerDone ? 'text-[var(--muted)]' : 'text-[var(--text)]'
                      }`}
                    >
                      Jantar Prático
                    </span>
                  </div>
                  {!isDinnerDone && dinnerRecipe && (
                    <button
                      type="button"
                      onClick={() => handleOpenRecipe(dinnerRecipe.id)}
                      className="text-left text-[12px] text-[var(--text-secondary)] leading-snug mt-0.5 block"
                    >
                      {dinnerRecipe.emoji} {dinnerRecipe.title} ·{' '}
                      <span className="font-rounded nutre-tabular font-semibold text-[var(--accent)]">
                        {dinnerRecipe.proteinGrams}g
                      </span>
                    </button>
                  )}
                </div>
                {isDinnerDone ? (
                  <span className="font-rounded nutre-tabular text-[11.5px] font-semibold text-[var(--accent)] shrink-0">
                    +{dinnerMeals[dinnerMeals.length - 1].proteinGrams}g
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenSosSnack}
                    aria-label="Abrir Lanche SOS"
                    className="nutre-press min-h-[40px] px-3 rounded-full bg-[var(--danger-soft)] text-[var(--danger)] text-[12px] font-bold inline-flex items-center gap-1 shrink-0"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    SOS
                  </button>
                )}
              </div>
            </div>
          </div>
        </Collapsible>
      </section>

      {/* Logged Meals Today (Always Visible When Non-Empty, with Undo on Remove) */}
      {todayLog.meals.length > 0 && (
        <section aria-label="Refeições registradas hoje">
          <div className="flex items-center justify-between px-1 mb-1.5">
            <h2 className="nutre-section-header !px-0 !mb-0">Registrado Hoje</h2>
            <span className="font-rounded nutre-tabular text-[11.5px] font-semibold text-[var(--accent)]">
              {todayLog.meals.length}{' '}
              {todayLog.meals.length === 1 ? 'item' : 'itens'}
            </span>
          </div>

          <div className="nutre-inset-group">
            {todayLog.meals.map((meal) => (
              <div
                key={meal.id}
                className="nutre-inset-row px-4 py-2.5 flex items-center justify-between gap-2.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-semibold text-[var(--text)] leading-snug">
                    {meal.title}
                  </p>
                  <p className="text-[12px] text-[var(--muted)] font-rounded nutre-tabular mt-0.5">
                    {SLOT_LABELS[meal.slot]} · {formatTimeFromIso(meal.timestamp)}{' '}
                    ·{' '}
                    <strong className="text-[var(--accent)]">
                      {meal.proteinGrams}g prot
                    </strong>
                    {meal.calories > 0 ? ` · ${meal.calories} kcal` : ''}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleRemoveMeal(meal)}
                  aria-label={`Remover ${meal.title}`}
                  className="nutre-press min-w-[42px] min-h-[42px] -mr-1.5 rounded-full text-[var(--muted)]/70 flex items-center justify-center shrink-0 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
