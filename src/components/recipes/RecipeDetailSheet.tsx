import { useEffect, useRef, useState } from 'react';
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
  RotateCcw,
  ShoppingCart,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import type { NutreStore } from '../../store/useNutreStore';
import type { Recipe } from '../../types';
import { RecipeArtwork } from './RecipeArtwork';
import {
  EQUIPMENT_META,
  PROTEIN_META,
  SLOT_META,
  VIBE_LABELS,
  formatIngredientQuantity,
  formatSnoozeRemaining,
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
  onClose: () => void;
}

export function RecipeDetailSheet({
  recipe,
  store,
  fromSurprise = false,
  onClose,
}: RecipeDetailSheetProps) {
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});
  const [checkedIngredients, setCheckedIngredients] = useState<
    Record<string, boolean>
  >({});
  const [cookingMode, setCookingMode] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);

  const [feedback, setFeedback] = useState<{
    type: 'meal' | 'shopping' | 'snooze';
    title: string;
    subtitle?: string;
  } | null>(null);

  const isFavorite = store.antiBoredom.favoriteRecipeIds.includes(recipe.id);
  const isInWeeklyPlan = store.antiBoredom.weeklyPlanRecipeIds.includes(
    recipe.id,
  );
  const snoozeUntil = store.antiBoredom.snoozedRecipeIds[recipe.id];
  const isSnoozed = isSnoozeActive(snoozeUntil, store.todayKey);

  const proteinPctOfGoal = Math.min(
    100,
    Math.round(
      (recipe.proteinGrams / Math.max(1, store.proteinTargetGrams)) * 100,
    ),
  );

  // Reset local step checklist when switching recipes
  useEffect(() => {
    setCheckedSteps({});
    setCheckedIngredients({});
    setFeedback(null);
  }, [recipe.id]);

  // Lock background scroll & close on Escape
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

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
        // Silent fallback on unsupported browsers or power-saving mode
        if (!cancelled) setWakeLockActive(false);
      }
    };

    if (cookingMode) {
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
  }, [cookingMode]);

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
    const nextProteinTotal = store.proteinConsumedGrams + recipe.proteinGrams;
    store.logMeal({
      slot: recipe.slot,
      title: recipe.title,
      proteinGrams: recipe.proteinGrams,
      calories: recipe.calories,
      carbsGrams: recipe.carbsGrams,
      fatGrams: recipe.fatGrams,
      recipeId: recipe.id,
      proteinSource: recipe.proteinSource,
    });
    setFeedback({
      type: 'meal',
      title: `+${recipe.proteinGrams}g de proteína somados hoje!`,
      subtitle: `Total do dia: ${nextProteinTotal}g / ${store.proteinTargetGrams}g`,
    });
  };

  const handleAddToShopping = () => {
    store.addRecipeIngredientsToShopping(recipe);
    const count = recipe.ingredients.length;
    setFeedback({
      type: 'shopping',
      title: `${count} ${count === 1 ? 'ingrediente adicionado' : 'ingredientes adicionados'} ao Mercado!`,
      subtitle: 'Quantidades somadas automaticamente por corredor.',
    });
  };

  const handleToggleSnooze = () => {
    if (isSnoozed) {
      store.unsnoozeRecipe(recipe.id);
      setFeedback({
        type: 'snooze',
        title: 'Receita reativada nas sugestões!',
      });
    } else {
      store.snoozeRecipe(recipe.id, 7);
      setFeedback({
        type: 'snooze',
        title: 'Receita pausada por 7 dias.',
        subtitle: 'Não aparecerá nas sugestões até você reativar.',
      });
    }
  };

  const slotMeta = SLOT_META[recipe.slot];
  const proteinMeta = PROTEIN_META[recipe.proteinSource];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-sm fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="recipe-sheet-title"
      onClick={onClose}
    >
      <div
        className="nutre-sheet w-full max-w-[430px] max-h-[93dvh] flex flex-col overflow-hidden sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Full-Bleed Culinary Artwork Hero */}
        <div className="relative shrink-0">
          {/* Subtle iOS Grab Handle floating over hero */}
          <div
            aria-hidden="true"
            className="w-10 h-1 rounded-full bg-white/45 absolute top-2 left-1/2 -translate-x-1/2 z-20"
          />

          <RecipeArtwork
            recipe={recipe}
            variant="hero"
            className="h-[196px]"
            topLeftOverlay={
              <>
                {fromSurprise && (
                  <span className="nutre-glass-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wider !bg-[#0FB981]/85 !border-white/30">
                    <Sparkles className="w-3 h-3" />
                    Surpresa
                  </span>
                )}
                <span className="nutre-glass-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold">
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
                  className="nutre-glass-pill nutre-press w-9 h-9 rounded-full flex items-center justify-center"
                >
                  <Heart
                    className={`w-4 h-4 ${
                      isFavorite ? 'fill-rose-400 text-rose-400' : 'text-white'
                    }`}
                  />
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fechar receita"
                  className="nutre-glass-pill nutre-press w-9 h-9 rounded-full flex items-center justify-center"
                >
                  <X className="w-4 h-4 text-white" />
                </button>
              </>
            }
            bottomOverlay={
              <div className="pr-16">
                <h2
                  id="recipe-sheet-title"
                  className="text-[21px] font-bold tracking-[-0.025em] text-white leading-tight drop-shadow-sm"
                >
                  {recipe.title}
                </h2>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-1.5 text-[12px] text-white/90 font-medium">
                  <span className="inline-flex items-center gap-1 font-rounded font-semibold">
                    <Clock className="w-3.5 h-3.5 opacity-85" />
                    {recipe.prepMinutes} min
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {proteinMeta.emoji} {proteinMeta.label}
                  </span>
                  {recipe.zeroHungerFriendly && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>🫧 Zero Fome</span>
                    </>
                  )}
                  {recipe.fastFoodCravingKiller && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>🔥 Mata Vontade</span>
                    </>
                  )}
                </div>
              </div>
            }
          />
        </div>

        {/* Scrollable Editorial Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5 no-scrollbar bg-[var(--bg)]">
          {/* Appetizing Editorial Subtitle + Equipment/Vibes */}
          <div className="space-y-2.5">
            <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed">
              {recipe.subtitle}
            </p>

            <div className="flex flex-wrap items-center gap-1.5">
              {recipe.equipment.map((eq) => {
                const eqMeta = EQUIPMENT_META[eq];
                return (
                  <span
                    key={eq}
                    className="inline-flex items-center gap-1 text-[12px] font-semibold px-2.5 py-1 rounded-full bg-[var(--surface-2)] text-[var(--text)]"
                  >
                    <span>{eqMeta.emoji}</span>
                    {eqMeta.label}
                  </span>
                );
              })}
              {recipe.vibes.map((vibe) => (
                <span
                  key={vibe}
                  className="text-[11.5px] font-medium px-2.5 py-1 rounded-full bg-[var(--surface)] text-[var(--muted)]"
                >
                  {VIBE_LABELS[vibe]}
                </span>
              ))}
            </div>
          </div>

          {/* 4-Column Macro Strip (.nutre-card-tonal, zero borders) */}
          <div className="grid grid-cols-4 gap-2">
            <div className="rounded-[16px] bg-[var(--accent-soft)] px-2 py-2.5 text-center">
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

            <div className="nutre-card-tonal px-2 py-2.5 text-center">
              <p className="text-[10px] font-semibold uppercase tracking-[0.05em] text-[var(--muted)]">
                Calorias
              </p>
              <p className="font-rounded text-[18px] font-bold text-[var(--text)] leading-tight mt-1">
                {recipe.calories}
              </p>
              <p className="text-[10px] text-[var(--muted)]">kcal</p>
            </div>

            <div className="nutre-card-tonal px-2 py-2.5 text-center">
              <p className="text-[10px] font-semibold uppercase tracking-[0.05em] text-[var(--muted)]">
                Carbo
              </p>
              <p className="font-rounded text-[18px] font-bold text-[var(--text)] leading-tight mt-1">
                {recipe.carbsGrams}g
              </p>
              <p className="text-[10px] text-[var(--muted)]">energia</p>
            </div>

            <div className="nutre-card-tonal px-2 py-2.5 text-center">
              <p className="text-[10px] font-semibold uppercase tracking-[0.05em] text-[var(--muted)]">
                Gordura
              </p>
              <p className="font-rounded text-[18px] font-bold text-[var(--text)] leading-tight mt-1">
                {recipe.fatGrams}g
              </p>
              <p className="text-[10px] text-[var(--muted)]">lipídios</p>
            </div>
          </div>

          {/* Dica Anti-Enjoamento (Tonal Callout, zero border) */}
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

          {/* Ingredients (.nutre-inset-group Apple Reminders style) */}
          <section>
            <div className="flex items-center justify-between px-1 mb-2">
              <h3 className="nutre-section-header !px-0 !mb-0">
                Ingredientes · {recipe.ingredients.length} itens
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
                    className="nutre-inset-row nutre-inset-row-icon w-full flex items-center justify-between gap-3 px-4 py-3 text-left active:bg-[var(--surface-2)]/60 transition-colors"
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
                className={`nutre-press h-8 px-3 rounded-full inline-flex items-center gap-1.5 text-[12px] font-semibold transition-colors ${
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

            {cookingMode && (
              <div className="rounded-[14px] bg-[var(--amber-soft)] px-3.5 py-2 flex items-center justify-between gap-2 text-[12px] text-[var(--amber)] font-medium spring-pop">
                <span>
                  Leitura ampliada ativa — toque em cada passo ao concluir.
                </span>
                {wakeLockActive && (
                  <span className="shrink-0 font-semibold">Tela ativa</span>
                )}
              </div>
            )}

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
                      className={`nutre-press w-full flex items-start gap-3.5 rounded-[20px] p-4 text-left transition-all ${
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
                    className="nutre-inset-row nutre-inset-row-icon w-full flex items-start gap-3 px-4 py-3.5 text-left active:bg-[var(--surface-2)]/60 transition-colors"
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

          {/* Secondary Controls: Weekly Plan + Snooze 7 days (borderless tonal) */}
          <div className="grid grid-cols-2 gap-2 pt-1 pb-2">
            <button
              type="button"
              onClick={() => store.toggleWeeklyPlanRecipe(recipe.id)}
              className={`nutre-press flex items-center justify-center gap-1.5 rounded-[16px] px-3 py-3 text-[12.5px] tracking-tight font-semibold transition-colors ${
                isInWeeklyPlan
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'bg-[var(--surface)] text-[var(--text)]'
              }`}
            >
              {isInWeeklyPlan ? (
                <>
                  <CalendarCheck2 className="w-4 h-4 shrink-0" />
                  <span className="whitespace-nowrap">No plano semanal</span>
                </>
              ) : (
                <>
                  <CalendarPlus className="w-4 h-4 shrink-0 text-[var(--muted)]" />
                  <span className="whitespace-nowrap">No plano semanal</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleToggleSnooze}
              className={`nutre-press flex items-center justify-center gap-1.5 rounded-[16px] px-3 py-3 text-[12.5px] tracking-tight font-semibold transition-colors ${
                isSnoozed
                  ? 'bg-[var(--amber-soft)] text-[var(--amber)]'
                  : 'bg-[var(--surface)] text-[var(--text-secondary)]'
              }`}
            >
              {isSnoozed ? (
                <>
                  <RotateCcw className="w-4 h-4 shrink-0" />
                  <span className="whitespace-nowrap">
                    Reativar ({formatSnoozeRemaining(snoozeUntil, store.todayKey)})
                  </span>
                </>
              ) : (
                <>
                  <PauseCircle className="w-4 h-4 shrink-0" />
                  <span className="whitespace-nowrap">Pausar 7d (enjoei)</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Sticky Liquid Glass Footer: 1 Primary CTA + 1 Tonal Action */}
        <div className="shrink-0 px-4 pt-3 pb-[max(env(safe-area-inset-bottom),16px)] bg-[var(--surface-glass-strong)] backdrop-blur-2xl border-t border-[var(--hairline)] space-y-2.5">
          {feedback && (
            <div
              role="status"
              className={`flex items-center gap-2.5 rounded-[16px] px-3.5 py-2.5 text-left spring-pop ${
                feedback.type === 'meal'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : feedback.type === 'shopping'
                    ? 'bg-[var(--water-soft)] text-[var(--water)]'
                    : 'bg-[var(--amber-soft)] text-[var(--amber)]'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <div className="min-w-0">
                <p className="text-[13px] font-bold leading-tight">
                  {feedback.title}
                </p>
                {feedback.subtitle && (
                  <p className="font-rounded text-[11.5px] opacity-85 leading-snug mt-0.5">
                    {feedback.subtitle}
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleAddToShopping}
              aria-label="Adicionar ingredientes na lista de compras"
              className="nutre-press h-[48px] px-4 rounded-[16px] bg-[var(--surface-2)] text-[var(--text)] inline-flex items-center justify-center gap-1.5 text-[13.5px] font-semibold shrink-0"
            >
              <ShoppingCart className="w-4 h-4 text-[var(--water)] shrink-0" />
              <span className="whitespace-nowrap">+ Mercado</span>
            </button>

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
          </div>
        </div>
      </div>
    </div>
  );
}
