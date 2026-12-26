import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarCheck2,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  Flame,
  Heart,
  PauseCircle,
  Plus,
  RotateCcw,
  ShoppingCart,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import type { NutreStore } from '../../store/useNutreStore';
import type { Recipe } from '../../types';
import { BottomSheet, Collapsible, useOptionalNutreUI } from '../ui';
import { RecipeArtwork } from './RecipeArtwork';
import {
  EQUIPMENT_META,
  PROTEIN_META,
  SLOT_META,
  formatIngredientQuantity,
  formatSnoozeCompact,
  isSnoozeActive,
} from './recipeMeta';

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

interface NavigatorWithWakeLock {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
}

interface RecipeDetailSheetProps {
  recipe: Recipe;
  store: NutreStore;
  fromSurprise?: boolean;
  open?: boolean;
  zIndexClassName?: string;
  onClose: () => void;
}

const OVERLAY_PILL_CLASS =
  'bg-[rgba(12,14,18,0.74)] border border-white/18 text-white';

export function RecipeDetailSheet({
  recipe,
  store,
  fromSurprise = false,
  open,
  zIndexClassName = 'z-[60]',
  onClose,
}: RecipeDetailSheetProps) {
  const ui = useOptionalNutreUI();
  const prefersReducedMotion = useReducedMotion();

  const [internalOpen, setInternalOpen] = useState(true);
  const closeTimerRef = useRef<number | null>(null);

  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});
  const [checkedIngredients, setCheckedIngredients] = useState<
    Record<string, boolean>
  >({});
  const [cookingMode, setCookingMode] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [justAddedToMarket, setJustAddedToMarket] = useState(false);
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);
  const marketAckTimerRef = useRef<number | null>(null);

  const isControlled = open !== undefined;
  const sheetOpen = isControlled ? open : internalOpen;

  const isFavorite = store.antiBoredom.favoriteRecipeIds.includes(recipe.id);
  const isInWeeklyPlan = store.antiBoredom.weeklyPlanRecipeIds.includes(
    recipe.id,
  );
  const snoozeUntil = store.antiBoredom.snoozedRecipeIds[recipe.id];
  const isSnoozed = isSnoozeActive(snoozeUntil, store.todayKey);

  const loggedTodayCount = useMemo(
    () => store.todayLog.meals.filter((m) => m.recipeId === recipe.id).length,
    [store.todayLog.meals, recipe.id],
  );

  const proteinPctOfGoal = Math.min(
    100,
    Math.round(
      (recipe.proteinGrams / Math.max(1, store.proteinTargetGrams)) * 100,
    ),
  );

  // Reset local interactive state when switching recipes
  useEffect(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setInternalOpen(true);
    setCheckedSteps({});
    setCheckedIngredients({});
    setJustAddedToMarket(false);
  }, [recipe.id]);

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
      if (marketAckTimerRef.current !== null) {
        window.clearTimeout(marketAckTimerRef.current);
      }
    };
  }, []);

  // Let BottomSheet play its silky exit slide before mount-driven callers unmount
  const handleRequestClose = useCallback(() => {
    if (isControlled) {
      onClose();
      return;
    }
    if (!internalOpen) return;
    setInternalOpen(false);
    closeTimerRef.current = window.setTimeout(
      () => {
        closeTimerRef.current = null;
        onClose();
      },
      prefersReducedMotion ? 140 : 270,
    );
  }, [isControlled, internalOpen, onClose, prefersReducedMotion]);

  // Silent Screen Wake Lock when Modo Cozinha is active
  useEffect(() => {
    let cancelled = false;

    const releaseWakeLock = async () => {
      if (wakeLockRef.current) {
        try {
          await wakeLockRef.current.release();
        } catch {
          // Silent fallback if browser already released wake lock
        }
        wakeLockRef.current = null;
      }
      if (!cancelled) setWakeLockActive(false);
    };

    const requestWakeLock = async () => {
      try {
        const nav = navigator as unknown as NavigatorWithWakeLock;
        if (!nav.wakeLock?.request) return;
        const sentinel = await nav.wakeLock.request('screen');
        if (cancelled) {
          await sentinel.release();
          return;
        }
        wakeLockRef.current = sentinel;
        setWakeLockActive(true);
      } catch {
        if (!cancelled) setWakeLockActive(false);
      }
    };

    if (cookingMode && sheetOpen) {
      void requestWakeLock();
    } else {
      void releaseWakeLock();
    }

    return () => {
      cancelled = true;
      if (wakeLockRef.current) {
        void wakeLockRef.current.release().catch(() => undefined);
        wakeLockRef.current = null;
      }
    };
  }, [cookingMode, sheetOpen]);

  const completedStepsCount = Object.values(checkedSteps).filter(Boolean).length;
  const activeStepIndex = recipe.steps.findIndex((_, idx) => !checkedSteps[idx]);

  const toggleStep = (index: number) => {
    setCheckedSteps((prev) => ({
      ...prev,
      [index]: !prev[index],
    }));
  };

  const toggleIngredientCheck = (key: string) => {
    setCheckedIngredients((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleLogMeal = () => {
    const logged = store.logMeal({
      slot: recipe.slot,
      title: recipe.title,
      proteinGrams: recipe.proteinGrams,
      calories: recipe.calories,
      carbsGrams: recipe.carbsGrams,
      fatGrams: recipe.fatGrams,
      recipeId: recipe.id,
      proteinSource: recipe.proteinSource,
    });

    ui?.showToast({
      message: 'Refeição registrada em Hoje',
      tone: 'success',
      actionLabel: 'Desfazer',
      onAction: () => {
        if (logged) store.removeMeal(logged.id);
      },
    });
  };

  const handleAddToShopping = () => {
    store.addRecipeIngredientsToShopping(recipe);
    setJustAddedToMarket(true);
    if (marketAckTimerRef.current !== null) {
      window.clearTimeout(marketAckTimerRef.current);
    }
    marketAckTimerRef.current = window.setTimeout(() => {
      setJustAddedToMarket(false);
    }, 2400);

    ui?.showToast({
      message: 'Ingredientes enviados pro Mercado',
      tone: 'success',
      actionLabel: 'Ver Mercado →',
      onAction: () => {
        onClose();
        ui.navigateTab('shopping');
      },
    });
  };

  const handleToggleSnooze = () => {
    if (isSnoozed) {
      store.unsnoozeRecipe(recipe.id);
      ui?.showToast({
        message: 'Receita reativada nas sugestões',
        tone: 'info',
        durationMs: 2800,
      });
    } else {
      store.snoozeRecipe(recipe.id, 7);
      ui?.showToast({
        message: 'Receita pausada por 7 dias',
        tone: 'warning',
        actionLabel: 'Desfazer',
        onAction: () => store.unsnoozeRecipe(recipe.id),
      });
    }
  };

  const slotMeta = SLOT_META[recipe.slot];
  const proteinMeta = PROTEIN_META[recipe.proteinSource];
  const equipmentSummary = recipe.equipment
    .map((eq) => `${EQUIPMENT_META[eq].emoji} ${EQUIPMENT_META[eq].shortLabel}`)
    .join(' · ');

  const heroNode = (
    <RecipeArtwork
      recipe={recipe}
      variant="hero"
      className="h-[208px]"
      topLeftOverlay={
        <>
          {fromSurprise && (
            <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider bg-[#0FB981] text-white border border-white/25">
              <Sparkles className="w-3 h-3" />
              Surpresa
            </span>
          )}
          <span
            className={`${OVERLAY_PILL_CLASS} inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11.5px] font-semibold leading-none`}
          >
            <span>{slotMeta.emoji}</span>
            <span>{slotMeta.label}</span>
          </span>
        </>
      }
      topRightOverlay={
        <>
          <button
            type="button"
            onClick={() => store.toggleFavoriteRecipe(recipe.id)}
            aria-label={
              isFavorite ? 'Remover dos favoritos' : 'Salvar nos favoritos'
            }
            className={`${OVERLAY_PILL_CLASS} nutre-press w-11 h-11 rounded-full flex items-center justify-center`}
          >
            <Heart
              className={`w-[18px] h-[18px] ${
                isFavorite ? 'fill-rose-400 text-rose-400' : 'text-white'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={handleRequestClose}
            aria-label="Fechar receita"
            className={`${OVERLAY_PILL_CLASS} nutre-press w-11 h-11 rounded-full flex items-center justify-center`}
          >
            <X className="w-[18px] h-[18px] text-white" />
          </button>
        </>
      }
      bottomOverlay={
        <div className="pr-[112px]">
          <h2
            id="recipe-sheet-title"
            className="text-[20px] font-bold tracking-[-0.025em] text-white leading-tight"
          >
            {recipe.title}
          </h2>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1.5 text-[12px] text-white/90 font-medium">
            <span className="inline-flex items-center gap-1 font-rounded font-semibold">
              <Clock className="w-3.5 h-3.5 opacity-85" />
              {recipe.prepMinutes} min
            </span>
            {equipmentSummary && (
              <>
                <span aria-hidden="true">·</span>
                <span>{equipmentSummary}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>
              {proteinMeta.emoji} {proteinMeta.label}
            </span>
          </div>
        </div>
      }
    />
  );

  const footerNode = (
    <div className="px-4 pt-3 pb-1">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleAddToShopping}
          aria-label="Adicionar ingredientes na lista de compras"
          className={`nutre-press h-[48px] px-3.5 rounded-[16px] inline-flex items-center justify-center gap-1.5 text-[13.5px] font-semibold shrink-0 transition-colors ${
            justAddedToMarket
              ? 'bg-[var(--water-soft)] text-[var(--water)]'
              : 'bg-[var(--surface-2)] text-[var(--text)]'
          }`}
        >
          {justAddedToMarket ? (
            <Check className="w-4 h-4 shrink-0 stroke-[2.5]" />
          ) : (
            <ShoppingCart className="w-4 h-4 text-[var(--water)] shrink-0" />
          )}
          <span className="whitespace-nowrap">
            {justAddedToMarket ? 'Enviado' : '+ Mercado'}
          </span>
        </button>

        {loggedTodayCount > 0 ? (
          <>
            <div
              role="status"
              className="flex-1 min-w-0 h-[48px] px-3 rounded-[16px] bg-[var(--accent-soft)] text-[var(--accent)] inline-flex items-center justify-center gap-1.5 text-[13.5px] font-bold"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span className="truncate">
                {loggedTodayCount > 1
                  ? `Registrado (${loggedTodayCount}×) ✓`
                  : 'Registrado hoje ✓'}
              </span>
            </div>

            <button
              type="button"
              onClick={handleLogMeal}
              aria-label="Registrar outra porção desta receita hoje"
              className="nutre-press h-[48px] px-3 rounded-[16px] bg-[var(--surface-2)] text-[var(--text)] inline-flex items-center justify-center gap-1 text-[12.5px] font-semibold shrink-0"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span className="whitespace-nowrap">Outra</span>
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={handleLogMeal}
            className="nutre-press flex-1 min-w-0 h-[48px] px-4 rounded-[16px] bg-[var(--accent-solid)] text-white inline-flex items-center justify-center gap-1.5 text-[14px] font-bold shadow-lg shadow-emerald-500/20"
          >
            <Flame className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">
              Comi essa receita ·{' '}
              <span className="font-rounded">+{recipe.proteinGrams}g</span>
            </span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <BottomSheet
      open={sheetOpen}
      onClose={handleRequestClose}
      ariaLabelledBy="recipe-sheet-title"
      hero={heroNode}
      footer={footerNode}
      maxHeightClassName="max-h-[93dvh]"
      zIndexClassName={zIndexClassName}
      bodyClassName="px-5 py-4 space-y-5 no-scrollbar bg-[var(--bg)]"
    >
      {/* Concise Editorial Subtitle (redundant Equipment/Vibe pill wall removed) */}
      <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed">
        {recipe.subtitle}
      </p>

      {/* Clean 4-Column Macro Strip (no textbook "energia"/"lipídios" captions) */}
      <div className="grid grid-cols-4 gap-2">
        <div className="rounded-[16px] bg-[var(--accent-soft)] px-2 py-2.5 text-center flex flex-col justify-center">
          <p className="text-[10px] font-bold uppercase tracking-[0.05em] text-[var(--accent)]">
            Proteína
          </p>
          <p className="font-rounded text-[21px] font-extrabold text-[var(--accent)] leading-tight mt-0.5">
            {recipe.proteinGrams}g
          </p>
          <p className="font-rounded text-[10px] font-semibold text-[var(--accent)]/85">
            {proteinPctOfGoal}% meta
          </p>
        </div>

        <div className="nutre-card-tonal px-2 py-2.5 text-center flex flex-col justify-center">
          <p className="text-[10px] font-semibold uppercase tracking-[0.05em] text-[var(--muted)]">
            Calorias
          </p>
          <p className="font-rounded text-[18px] font-bold text-[var(--text)] leading-tight mt-1">
            {recipe.calories}
          </p>
          <p className="text-[10px] text-[var(--muted)]">kcal</p>
        </div>

        <div className="nutre-card-tonal px-2 py-2.5 text-center flex flex-col justify-center">
          <p className="text-[10px] font-semibold uppercase tracking-[0.05em] text-[var(--muted)]">
            Carbo
          </p>
          <p className="font-rounded text-[19px] font-bold text-[var(--text)] leading-tight mt-1">
            {recipe.carbsGrams}g
          </p>
        </div>

        <div className="nutre-card-tonal px-2 py-2.5 text-center flex flex-col justify-center">
          <p className="text-[10px] font-semibold uppercase tracking-[0.05em] text-[var(--muted)]">
            Gordura
          </p>
          <p className="font-rounded text-[19px] font-bold text-[var(--text)] leading-tight mt-1">
            {recipe.fatGrams}g
          </p>
        </div>
      </div>

      {/* Ingredients (.nutre-inset-group Apple Reminders style) — immediately reachable! */}
      <section>
        <div className="flex items-center justify-between px-1 mb-2">
          <h3 className="nutre-section-header !px-0 !mb-0">
            Ingredientes · {recipe.ingredients.length}{' '}
            {recipe.ingredients.length === 1 ? 'item' : 'itens'}
          </h3>
          <span className="text-[11.5px] text-[var(--muted)]">
            Toque p/ separar
          </span>
        </div>

        <div className="nutre-inset-group">
          {recipe.ingredients.map((ing, idx) => {
            const ingKey = `${ing.id}-${idx}`;
            const checked = Boolean(checkedIngredients[ingKey]);
            return (
              <button
                key={ingKey}
                type="button"
                onClick={() => toggleIngredientCheck(ingKey)}
                aria-pressed={checked}
                className="nutre-inset-row nutre-inset-row-icon w-full min-h-[48px] flex items-center justify-between gap-3 px-4 py-3 text-left active:bg-[var(--surface-2)]/60 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                      checked
                        ? 'bg-[var(--accent-solid)] text-white check-bounce'
                        : 'border-[1.8px] border-[var(--border-strong)] bg-transparent'
                    }`}
                  >
                    {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </span>
                  <div className="min-w-0">
                    <p
                      className={`text-[15px] font-medium leading-snug ${
                        checked
                          ? 'line-through text-[var(--muted)] opacity-60'
                          : 'text-[var(--text)]'
                      }`}
                    >
                      {ing.name}
                    </p>
                    {ing.note && (
                      <p className="text-[12px] text-[var(--muted)] leading-snug mt-0.5">
                        {ing.note}
                      </p>
                    )}
                  </div>
                </div>

                <span className="font-rounded shrink-0 text-[13.5px] font-semibold text-[var(--accent)]">
                  {formatIngredientQuantity(ing.quantity, ing.unit)}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Modo de Preparo + Toggle Modo Cozinha */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2 min-w-0">
            <h3 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--text)]">
              Modo de Preparo
            </h3>
            <span className="font-rounded text-[12px] font-semibold text-[var(--muted)]">
              {completedStepsCount}/{recipe.steps.length}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setCookingMode((prev) => !prev)}
            aria-pressed={cookingMode}
            className={`nutre-press min-h-[40px] px-3.5 rounded-full inline-flex items-center gap-1.5 text-[12.5px] font-semibold transition-colors ${
              cookingMode
                ? 'bg-[var(--amber-soft)] text-[var(--amber)]'
                : 'bg-[var(--surface-2)] text-[var(--text-secondary)]'
            }`}
          >
            {cookingMode ? (
              <Sun className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <ChefHat className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>Modo Cozinha</span>
          </button>
        </div>

        <Collapsible open={cookingMode}>
          <div className="rounded-[14px] bg-[var(--amber-soft)] px-3.5 py-2.5 flex items-center justify-between gap-2 text-[12px] text-[var(--amber)] font-medium">
            <span>
              Leitura ampliada ativa — toque em cada passo ao concluir.
            </span>
            {wakeLockActive && (
              <span className="shrink-0 font-semibold">Tela ativa</span>
            )}
          </div>
        </Collapsible>

        <div className={cookingMode ? 'space-y-2.5' : 'nutre-inset-group'}>
          {recipe.steps.map((step, index) => {
            const done = Boolean(checkedSteps[index]);
            const isCurrentStep = cookingMode && index === activeStepIndex;

            if (cookingMode) {
              return (
                <button
                  key={index}
                  type="button"
                  onClick={() => toggleStep(index)}
                  aria-pressed={done}
                  className={`nutre-press w-full min-h-[56px] flex items-start gap-3.5 rounded-[20px] p-4 text-left transition-[background-color,opacity,transform] duration-200 ${
                    done
                      ? 'bg-[var(--surface)] opacity-50'
                      : isCurrentStep
                        ? 'bg-[var(--accent-soft)]'
                        : 'nutre-card'
                  }`}
                >
                  <span
                    className={`font-rounded w-8 h-8 rounded-full flex items-center justify-center text-[13px] font-bold shrink-0 mt-0.5 transition-colors ${
                      done
                        ? 'bg-[var(--accent-solid)] text-white check-bounce'
                        : isCurrentStep
                          ? 'bg-[var(--accent-solid)] text-white'
                          : 'bg-[var(--surface-2)] text-[var(--text)]'
                    }`}
                  >
                    {done ? (
                      <Check className="w-4 h-4 stroke-[3]" />
                    ) : (
                      index + 1
                    )}
                  </span>

                  <div className="min-w-0 flex-1">
                    {isCurrentStep && (
                      <span className="inline-block text-[10.5px] font-bold uppercase tracking-[0.06em] text-[var(--accent)] mb-1">
                        Passo atual
                      </span>
                    )}
                    <p
                      className={`text-[16.5px] leading-[1.55] font-medium ${
                        done
                          ? 'line-through text-[var(--muted)]'
                          : 'text-[var(--text)]'
                      }`}
                    >
                      {step}
                    </p>
                  </div>
                </button>
              );
            }

            return (
              <button
                key={index}
                type="button"
                onClick={() => toggleStep(index)}
                aria-pressed={done}
                className="nutre-inset-row nutre-inset-row-icon w-full min-h-[52px] flex items-start gap-3 px-4 py-3.5 text-left active:bg-[var(--surface-2)]/60 transition-colors"
              >
                <span
                  className={`font-rounded w-7 h-7 rounded-full flex items-center justify-center text-[12px] font-bold shrink-0 mt-0.5 transition-colors ${
                    done
                      ? 'bg-[var(--accent-solid)] text-white check-bounce'
                      : 'bg-[var(--surface-2)] text-[var(--text)]'
                  }`}
                >
                  {done ? (
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  ) : (
                    index + 1
                  )}
                </span>

                <p
                  className={`text-[14.5px] leading-relaxed pt-0.5 ${
                    done
                      ? 'line-through text-[var(--muted)] opacity-60'
                      : 'text-[var(--text)]'
                  }`}
                >
                  {step}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Dica Anti-Enjoamento (moved BELOW Modo de Preparo alongside Substituições) */}
      <div className="rounded-[18px] bg-[var(--violet-soft)] p-3.5 flex items-start gap-3">
        <div className="w-8 h-8 rounded-full bg-[var(--violet)]/20 flex items-center justify-center shrink-0 mt-0.5">
          <Sparkles className="w-4 h-4 text-[var(--violet)]" />
        </div>
        <div className="min-w-0">
          <p className="text-[11.5px] font-bold uppercase tracking-[0.05em] text-[var(--violet)]">
            Dica Anti-Enjoamento
          </p>
          <p className="text-[13.5px] text-[var(--text)] leading-relaxed mt-0.5">
            {recipe.antiBoredomTip}
          </p>
        </div>
      </div>

      {/* Substituições Fáceis */}
      {recipe.substitutions && recipe.substitutions.length > 0 && (
        <section>
          <h3 className="nutre-section-header">Substituições fáceis</h3>
          <div className="nutre-card-tonal p-3.5 space-y-2">
            {recipe.substitutions.map((sub, i) => (
              <div
                key={i}
                className="flex items-start gap-2 text-[13.5px] text-[var(--text-secondary)] leading-snug"
              >
                <span className="text-[var(--accent)] font-bold shrink-0">
                  •
                </span>
                <span>{sub}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Secondary Controls: Unmistakable Weekly Plan Toggle + Snooze 7d */}
      <div className="grid grid-cols-2 gap-2 pt-1 pb-2">
        <button
          type="button"
          onClick={() => store.toggleWeeklyPlanRecipe(recipe.id)}
          aria-pressed={isInWeeklyPlan}
          className={`nutre-press min-h-[46px] flex items-center justify-center gap-1.5 rounded-[16px] px-3 py-2.5 text-[13px] tracking-tight font-semibold transition-colors ${
            isInWeeklyPlan
              ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'bg-[var(--surface)] text-[var(--text)]'
          }`}
        >
          {isInWeeklyPlan ? (
            <>
              <CalendarCheck2 className="w-4 h-4 shrink-0" />
              <span className="whitespace-nowrap">Na semana ✓</span>
            </>
          ) : (
            <>
              <CalendarPlus className="w-4 h-4 shrink-0 text-[var(--muted)]" />
              <span className="whitespace-nowrap">+ Semana</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleToggleSnooze}
          aria-pressed={isSnoozed}
          className={`nutre-press min-h-[46px] flex items-center justify-center gap-1.5 rounded-[16px] px-3 py-2.5 text-[13px] tracking-tight font-semibold transition-colors ${
            isSnoozed
              ? 'bg-[var(--amber-soft)] text-[var(--amber)]'
              : 'bg-[var(--surface)] text-[var(--text-secondary)]'
          }`}
        >
          {isSnoozed ? (
            <>
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span className="whitespace-nowrap">
                Reativar ({formatSnoozeCompact(snoozeUntil, store.todayKey)})
              </span>
            </>
          ) : (
            <>
              <PauseCircle className="w-4 h-4 shrink-0" />
              <span className="whitespace-nowrap">Pausar 7d</span>
            </>
          )}
        </button>
      </div>
    </BottomSheet>
  );
}
