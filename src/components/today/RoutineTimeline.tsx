import {
  Check,
  Coffee,
  Droplets,
  Dumbbell,
  Moon,
  ShieldAlert,
  Sparkles,
  Sun,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import type { MealSlot, Recipe } from '../../types';
import type { NutreStore } from '../../store/useNutreStore';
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
  onOpenRecipe: (recipeId: string) => void;
  onOpenMomsLunch: () => void;
  onOpenSosSnack: () => void;
  onFeedback?: (msg: string) => void;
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
  onFeedback,
}: RoutineTimelineProps) {
  const { profile, todayLog, supplements } = store;
  const activeBlock = getActiveRoutineBlock(profile, nowMinutes);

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
  const isWheyTaken = wheySupp
    ? todayLog.takenSupplementIds.includes(wheySupp.id)
    : false;

  const logRecipeQuick = (recipe: Recipe, slotOverride?: MealSlot) => {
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

  const renderStatusIcon = (
    id: RoutineBlockId,
    isDone: boolean,
    icon: React.ReactNode,
  ) => {
    const isCurrent = activeBlock === id;
    if (isDone) {
      return (
        <div className="w-8 h-8 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
          <Check className="w-4 h-4 stroke-[2.8]" />
        </div>
      );
    }
    if (isCurrent) {
      return (
        <div className="w-8 h-8 rounded-full bg-[var(--water-soft)] text-[var(--water)] flex items-center justify-center shrink-0 ring-2 ring-[var(--water)]/30">
          {icon}
        </div>
      );
    }
    return (
      <div className="w-8 h-8 rounded-full bg-[var(--surface-2)] text-[var(--muted)] flex items-center justify-center shrink-0">
        {icon}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Lean iOS insetGrouped Routine Timeline */}
      <section aria-label="Linha do Tempo da Rotina">
        <div className="flex items-center justify-between px-1 mb-1.5">
          <h2 className="nutre-section-header !px-0 !mb-0">Rotina do Dia</h2>
          <span className="font-rounded text-[11.5px] font-medium text-[var(--muted)]">
            {todayLog.meals.length}{' '}
            {todayLog.meals.length === 1 ? 'refeição' : 'refeições'}
          </span>
        </div>

        <div className="nutre-inset-group">
          {/* 1. 09:25 Acordar + Água inicial */}
          <div className="nutre-inset-row nutre-inset-row-icon px-3.5 py-3 flex items-center gap-3">
            {renderStatusIcon('wake', hasInitialWater, <Sun className="w-4 h-4" />)}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="font-rounded text-[11.5px] font-bold text-[var(--muted)]">
                  {profile.wakeTime}
                </span>
                <span className="text-[14px] font-semibold text-[var(--text)] truncate">
                  Acordar + Água
                </span>
              </div>
              <p className="text-[12px] text-[var(--text-secondary)] truncate mt-0.5">
                {hasInitialWater
                  ? 'Primeiro copo do dia garantido'
                  : '350ml ao levantar para destravar a meta'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                store.addWater(350, 'Água ao acordar');
                onFeedback?.('+350ml adicionados');
              }}
              className="nutre-press h-8 px-3 rounded-full bg-[var(--water-soft)] text-[var(--water)] font-rounded text-[12px] font-bold shrink-0"
            >
              +350ml
            </button>
          </div>

          {/* 2. 10:00 Café da Manhã (Modo Sem Fome) */}
          <div className="nutre-inset-row nutre-inset-row-icon px-3.5 py-3 flex items-center gap-3">
            {renderStatusIcon(
              'breakfast',
              breakfastMeals.length > 0,
              <Coffee className="w-4 h-4" />,
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="font-rounded text-[11.5px] font-bold text-[var(--muted)]">
                  {profile.breakfastTime}
                </span>
                <span className="text-[14px] font-semibold text-[var(--text)] truncate">
                  Café Sem Fome
                </span>
              </div>
              {breakfastMeals.length > 0 ? (
                <p className="text-[12px] text-[var(--accent)] font-medium truncate mt-0.5 font-rounded">
                  {breakfastMeals[breakfastMeals.length - 1].title} · +
                  {breakfastMeals[breakfastMeals.length - 1].proteinGrams}g
                </p>
              ) : breakfastRecipe ? (
                <button
                  type="button"
                  onClick={() => onOpenRecipe(breakfastRecipe.id)}
                  className="text-left text-[12px] text-[var(--text-secondary)] hover:text-[var(--text)] truncate block w-full mt-0.5"
                >
                  {breakfastRecipe.emoji} {breakfastRecipe.title} ·{' '}
                  <span className="font-rounded font-semibold text-[var(--accent)]">
                    {breakfastRecipe.proteinGrams}g
                  </span>
                </button>
              ) : (
                <p className="text-[12px] text-[var(--muted)] mt-0.5">
                  Opção leve pré-treino
                </p>
              )}
            </div>
            {breakfastRecipe && (
              <button
                type="button"
                onClick={() => logRecipeQuick(breakfastRecipe, 'breakfast')}
                className={`nutre-press h-8 px-3 rounded-full text-[12px] font-semibold shrink-0 ${
                  breakfastMeals.length > 0
                    ? 'bg-[var(--surface-2)] text-[var(--text-secondary)]'
                    : 'bg-[var(--accent-soft)] text-[var(--accent)]'
                }`}
              >
                Já comi
              </button>
            )}
          </div>

          {/* 3. 11:30–13:30 Academia */}
          <div className="nutre-inset-row nutre-inset-row-icon px-3.5 py-3 flex items-center gap-3">
            {renderStatusIcon(
              'workout',
              hasIntraWater,
              <Dumbbell className="w-4 h-4" />,
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="font-rounded text-[11.5px] font-bold text-[var(--muted)]">
                  {profile.workoutStart}
                </span>
                <span className="text-[14px] font-semibold text-[var(--text)] truncate">
                  Academia
                </span>
              </div>
              <p className="text-[12px] text-[var(--text-secondary)] truncate mt-0.5 font-rounded">
                {profile.workoutStart}–{profile.workoutEnd} ·{' '}
                {todayLog.isTrainingDay
                  ? `+${profile.trainingDayWaterBonusMl}ml ativo`
                  : 'Dia de descanso'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                store.addWater(500, 'Intra-treino');
                onFeedback?.('+500ml intra-treino!');
              }}
              className="nutre-press h-8 px-3 rounded-full bg-[var(--water-soft)] text-[var(--water)] font-rounded text-[12px] font-bold inline-flex items-center gap-1 shrink-0"
            >
              <Droplets className="w-3 h-3" />
              +500ml
            </button>
          </div>

          {/* 4. 14:00 Almoço da Mãe */}
          <div className="nutre-inset-row nutre-inset-row-icon px-3.5 py-3 flex items-center gap-3">
            {renderStatusIcon(
              'lunch',
              lunchMeals.length > 0,
              <UtensilsCrossed className="w-4 h-4" />,
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="font-rounded text-[11.5px] font-bold text-[var(--muted)]">
                  {profile.lunchTime}
                </span>
                <span className="text-[14px] font-semibold text-[var(--text)] truncate">
                  Almoço da Mãe
                </span>
              </div>
              <p className="text-[12px] text-[var(--text-secondary)] truncate mt-0.5 font-rounded">
                {lunchMeals.length > 0 ? (
                  <span className="text-[var(--accent)] font-medium">
                    {lunchMeals[lunchMeals.length - 1].title} · +
                    {lunchMeals[lunchMeals.length - 1].proteinGrams}g
                  </span>
                ) : (
                  '1 toque: proteína + tamanho do prato'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenMomsLunch}
              aria-label="Registrar Almoço da Mãe"
              className={`nutre-press h-8 px-3 rounded-full text-[12px] font-bold shrink-0 ${
                lunchMeals.length > 0
                  ? 'bg-[var(--surface-2)] text-[var(--text-secondary)]'
                  : 'bg-[var(--amber-soft)] text-[var(--amber)]'
              }`}
            >
              {lunchMeals.length > 0 ? '+ Prato' : 'Registrar'}
            </button>
          </div>

          {/* 5. 17:00 Whey / Lanche da Tarde */}
          <div className="nutre-inset-row nutre-inset-row-icon px-3.5 py-3 flex items-center gap-3">
            {renderStatusIcon(
              'afternoon',
              isWheyTaken || afternoonMeals.length > 0,
              <Sparkles className="w-4 h-4" />,
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="font-rounded text-[11.5px] font-bold text-[var(--muted)]">
                  {profile.afternoonTime}
                </span>
                <span className="text-[14px] font-semibold text-[var(--text)] truncate">
                  Whey da Tarde
                </span>
              </div>
              {afternoonMeals.length > 0 ? (
                <p className="text-[12px] text-[var(--accent)] font-medium truncate mt-0.5 font-rounded">
                  {afternoonMeals[afternoonMeals.length - 1].title} · +
                  {afternoonMeals[afternoonMeals.length - 1].proteinGrams}g
                </p>
              ) : afternoonRecipe ? (
                <button
                  type="button"
                  onClick={() => onOpenRecipe(afternoonRecipe.id)}
                  className="text-left text-[12px] text-[var(--text-secondary)] hover:text-[var(--text)] truncate block w-full mt-0.5"
                >
                  Upgrade: {afternoonRecipe.emoji} {afternoonRecipe.title}
                </button>
              ) : (
                <p className="text-[12px] text-[var(--muted)] mt-0.5">
                  +24g de proteína prática
                </p>
              )}
            </div>
            {wheySupp ? (
              <button
                type="button"
                onClick={() => {
                  store.toggleSupplement(wheySupp.id);
                  if (!isWheyTaken) {
                    onFeedback?.(
                      `Whey marcado (+${wheySupp.proteinBonusGrams ?? 24}g prot)`,
                    );
                  }
                }}
                className={`nutre-press h-8 px-3 rounded-full text-[12px] font-semibold shrink-0 font-rounded ${
                  isWheyTaken
                    ? 'bg-[var(--surface-2)] text-[var(--accent)]'
                    : 'bg-[var(--violet-soft)] text-[var(--violet)]'
                }`}
              >
                {isWheyTaken ? 'Tomado ✓' : '+24g Whey'}
              </button>
            ) : afternoonRecipe ? (
              <button
                type="button"
                onClick={() => logRecipeQuick(afternoonRecipe, 'afternoon')}
                className="nutre-press h-8 px-3 rounded-full bg-[var(--violet-soft)] text-[var(--violet)] text-[12px] font-semibold shrink-0"
              >
                Já comi
              </button>
            ) : null}
          </div>

          {/* 6. 20:30 Jantar Anti-Lanche */}
          <div className="nutre-inset-row nutre-inset-row-icon px-3.5 py-3 flex items-center gap-3">
            {renderStatusIcon(
              'dinner',
              dinnerMeals.length > 0,
              <Moon className="w-4 h-4" />,
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="font-rounded text-[11.5px] font-bold text-[var(--muted)]">
                  {profile.dinnerTime}
                </span>
                <span className="text-[14px] font-semibold text-[var(--text)] truncate">
                  Jantar Anti-Lanche
                </span>
              </div>
              {dinnerMeals.length > 0 ? (
                <p className="text-[12px] text-[var(--accent)] font-medium truncate mt-0.5 font-rounded">
                  {dinnerMeals[dinnerMeals.length - 1].title} · +
                  {dinnerMeals[dinnerMeals.length - 1].proteinGrams}g
                </p>
              ) : dinnerRecipe ? (
                <button
                  type="button"
                  onClick={() => onOpenRecipe(dinnerRecipe.id)}
                  className="text-left text-[12px] text-[var(--text-secondary)] hover:text-[var(--text)] truncate block w-full mt-0.5"
                >
                  {dinnerRecipe.emoji} {dinnerRecipe.title} ·{' '}
                  <span className="font-rounded font-semibold text-[var(--accent)]">
                    {dinnerRecipe.proteinGrams}g
                  </span>
                </button>
              ) : (
                <p className="text-[12px] text-[var(--muted)] mt-0.5">
                  Cara de lanche sem iFood
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onOpenSosSnack}
              aria-label="SOS Vontade de Lanche"
              className="nutre-press h-8 px-3 rounded-full bg-[var(--danger-soft)] text-[var(--danger)] text-[12px] font-bold inline-flex items-center gap-1 shrink-0"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              SOS
            </button>
          </div>
        </div>
      </section>

      {/* Logged Meals Today (insetGrouped) */}
      {todayLog.meals.length > 0 && (
        <section aria-label="Refeições registradas hoje">
          <div className="flex items-center justify-between px-1 mb-1.5">
            <h2 className="nutre-section-header !px-0 !mb-0">Registrado Hoje</h2>
            <span className="font-rounded text-[11.5px] font-semibold text-[var(--accent)]">
              {todayLog.meals.length}{' '}
              {todayLog.meals.length === 1 ? 'item' : 'itens'}
            </span>
          </div>

          <div className="nutre-inset-group">
            {todayLog.meals.map((meal) => (
              <div
                key={meal.id}
                className="nutre-inset-row px-4 py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-semibold text-[var(--text)] leading-snug truncate">
                    {meal.title}
                  </p>
                  <p className="text-[12px] text-[var(--muted)] font-rounded mt-0.5">
                    {SLOT_LABELS[meal.slot]} · {formatTimeFromIso(meal.timestamp)}{' '}
                    ·{' '}
                    <strong className="text-[var(--accent)]">
                      {meal.proteinGrams}g prot
                    </strong>{' '}
                    · {meal.calories} kcal
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    store.removeMeal(meal.id);
                    onFeedback?.('Refeição removida');
                  }}
                  aria-label={`Remover ${meal.title}`}
                  className="nutre-press w-8 h-8 rounded-full text-[var(--muted)]/60 hover:text-[var(--danger)] hover:bg-[var(--danger-soft)] flex items-center justify-center shrink-0 transition-colors"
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
