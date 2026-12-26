import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  ShoppingCart,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { RECIPES } from '../../data/recipes';
import type { NutreStore } from '../../store/useNutreStore';
import type { MealSlot, ProteinSource, Recipe } from '../../types';
import { PROTEIN_META, isRecipeSnoozed } from './recipeMeta';

interface WeeklyPlannerSheetProps {
  store: NutreStore;
  onClose: () => void;
}

const PLANNER_GROUPS: Array<{
  slot: MealSlot;
  title: string;
  emoji: string;
  targetHint: string;
  autoCount: number;
}> = [
  {
    slot: 'breakfast',
    title: 'Cafés Sem Fome',
    emoji: '☀️',
    targetHint: '2–3 opções',
    autoCount: 3,
  },
  {
    slot: 'afternoon',
    title: 'Upgrades de Whey',
    emoji: '⚡',
    targetHint: '1–2 opções',
    autoCount: 2,
  },
  {
    slot: 'dinner',
    title: 'Jantares Cara de Lanche',
    emoji: '🍔',
    targetHint: '3–4 opções',
    autoCount: 4,
  },
  {
    slot: 'sos',
    title: 'SOS 5 Minutos',
    emoji: '🚨',
    targetHint: '1 curinga',
    autoCount: 1,
  },
];

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pickDiverseRecipes(
  pool: Recipe[],
  count: number,
  alreadyUsedProteins: Set<ProteinSource>,
): Recipe[] {
  const shuffled = shuffleArray(pool);
  const picked: Recipe[] = [];
  const localProteins = new Set<ProteinSource>();

  for (const recipe of shuffled) {
    if (picked.length >= count) break;
    if (
      !localProteins.has(recipe.proteinSource) &&
      !alreadyUsedProteins.has(recipe.proteinSource)
    ) {
      picked.push(recipe);
      localProteins.add(recipe.proteinSource);
      alreadyUsedProteins.add(recipe.proteinSource);
    }
  }

  for (const recipe of shuffled) {
    if (picked.length >= count) break;
    if (
      !picked.some((r) => r.id === recipe.id) &&
      !localProteins.has(recipe.proteinSource)
    ) {
      picked.push(recipe);
      localProteins.add(recipe.proteinSource);
      alreadyUsedProteins.add(recipe.proteinSource);
    }
  }

  for (const recipe of shuffled) {
    if (picked.length >= count) break;
    if (!picked.some((r) => r.id === recipe.id)) {
      picked.push(recipe);
    }
  }

  return picked;
}

export function WeeklyPlannerSheet({
  store,
  onClose,
}: WeeklyPlannerSheetProps) {
  const [generatedSummary, setGeneratedSummary] = useState<{
    recipeCount: number;
    ingredientCount: number;
    lowStockIncluded: number;
  } | null>(null);
  const [autoNotice, setAutoNotice] = useState<string | null>(null);

  const selectedIds = store.antiBoredom.weeklyPlanRecipeIds;
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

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

  const selectedRecipes = useMemo(
    () => RECIPES.filter((r) => selectedSet.has(r.id)),
    [selectedSet],
  );

  const uniqueIngredientsCount = useMemo(() => {
    const keys = new Set<string>();
    for (const recipe of selectedRecipes) {
      for (const ing of recipe.ingredients) {
        keys.add(`${ing.id}::${ing.unit.trim().toLowerCase()}`);
      }
    }
    return keys.size;
  }, [selectedRecipes]);

  const uniqueProteinCount = useMemo(
    () => new Set(selectedRecipes.map((r) => r.proteinSource)).size,
    [selectedRecipes],
  );

  const avgProtein = useMemo(() => {
    if (selectedRecipes.length === 0) return 0;
    const total = selectedRecipes.reduce((acc, r) => acc + r.proteinGrams, 0);
    return Math.round(total / selectedRecipes.length);
  }, [selectedRecipes]);

  const lowStockSupplementsCount = useMemo(
    () =>
      store.supplements.filter(
        (s) =>
          s.enabled &&
          s.stockRemaining !== undefined &&
          s.lowStockThreshold !== undefined &&
          s.stockRemaining <= s.lowStockThreshold,
      ).length,
    [store.supplements],
  );

  const handleSuggestAutoCombo = () => {
    const usedProteins = new Set<ProteinSource>();
    const chosen: Recipe[] = [];

    for (const group of PLANNER_GROUPS) {
      const slotRecipes = RECIPES.filter((r) => r.slot === group.slot);
      const freshEligible = slotRecipes.filter((r) => {
        const snooze = isRecipeSnoozed(
          r,
          store.antiBoredom.snoozedRecipeIds,
          store.antiBoredom.snoozedProteins,
          store.todayKey,
        );
        return !snooze.paused;
      });

      const pool =
        freshEligible.length >= group.autoCount ? freshEligible : slotRecipes;
      const slotUsed =
        group.slot === 'dinner' ? new Set<ProteinSource>() : usedProteins;
      const picked = pickDiverseRecipes(pool, group.autoCount, slotUsed);
      chosen.push(...picked);
    }

    const ids = chosen.map((r) => r.id);
    const distinctProteins = new Set(chosen.map((r) => r.proteinSource)).size;
    store.setWeeklyPlanRecipes(ids);
    setGeneratedSummary(null);
    setAutoNotice(
      `Combo variado: ${ids.length} receitas com ${distinctProteins} fontes de proteína!`,
    );
  };

  const handleGenerateShopping = () => {
    if (selectedRecipes.length === 0) return;
    store.generateShoppingFromWeeklyPlan(RECIPES, true);
    setGeneratedSummary({
      recipeCount: selectedRecipes.length,
      ingredientCount: uniqueIngredientsCount,
      lowStockIncluded: lowStockSupplementsCount,
    });
  };

  const handleClearPlan = () => {
    store.setWeeklyPlanRecipes([]);
    setGeneratedSummary(null);
    setAutoNotice(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-sm fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="weekly-planner-title"
      onClick={onClose}
    >
      <div
        className="nutre-sheet w-full max-w-[430px] max-h-[92dvh] flex flex-col overflow-hidden sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sheet Header */}
        <div className="px-5 pt-3 pb-3.5 border-b border-[var(--hairline)] shrink-0 bg-[var(--surface)]">
          <div className="w-10 h-1 rounded-full bg-[var(--muted)]/35 mx-auto mb-3" />

          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2
                id="weekly-planner-title"
                className="text-[20px] font-bold tracking-[-0.025em] text-[var(--text)] leading-tight"
              >
                Cardápio da Semana
              </h2>
              <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5 leading-snug">
                Escolha o que preparar e gere a lista somada por corredor.
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar planejador semanal"
              className="nutre-press w-9 h-9 rounded-full flex items-center justify-center bg-[var(--surface-2)] text-[var(--text-secondary)] shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Featured Tonal Auto-Suggest Button (zero heavy borders) */}
          <button
            type="button"
            onClick={handleSuggestAutoCombo}
            className="nutre-press mt-3 w-full flex items-center justify-between gap-3 rounded-[18px] bg-[var(--accent-soft)] px-3.5 py-3 text-left"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-[var(--accent-solid)] text-white flex items-center justify-center shrink-0">
                <Wand2 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[13.5px] font-bold text-[var(--text)] leading-tight">
                  Sugerir Combo Automático da Semana
                </p>
                <p className="text-[11.5px] text-[var(--text-secondary)] leading-snug mt-0.5">
                  3 cafés + 2 wheys + 4 jantares + 1 SOS sem repetir proteína
                </p>
              </div>
            </div>
            <Sparkles className="w-4 h-4 text-[var(--accent)] shrink-0" />
          </button>

          {autoNotice && (
            <p className="text-[11.5px] font-semibold text-[var(--accent)] mt-2 flex items-center gap-1.5 spring-pop">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              {autoNotice}
            </p>
          )}

          {/* Selection Summary */}
          <div className="mt-3 flex items-center justify-between gap-2 text-[12px]">
            <div className="font-rounded flex items-center gap-1.5 flex-wrap">
              <span className="font-bold text-[var(--text)]">
                {selectedRecipes.length}{' '}
                {selectedRecipes.length === 1 ? 'receita' : 'receitas'}
              </span>
              <span className="text-[var(--muted)]">·</span>
              <span className="text-[var(--text-secondary)]">
                {uniqueIngredientsCount} itens
              </span>
              {selectedRecipes.length > 0 && (
                <>
                  <span className="text-[var(--muted)]">·</span>
                  <span className="text-[var(--accent)] font-semibold">
                    ~{avgProtein}g prot · {uniqueProteinCount} fontes
                  </span>
                </>
              )}
            </div>

            {selectedRecipes.length > 0 && (
              <button
                type="button"
                onClick={handleClearPlan}
                className="shrink-0 inline-flex items-center gap-1 text-[11.5px] font-semibold text-[var(--muted)] hover:text-[var(--danger)] transition-colors"
              >
                <Trash2 className="w-3 h-3" />
                Limpar
              </button>
            )}
          </div>
        </div>

        {/* Grouped Recipe Selector Lists (.nutre-inset-group Apple Reminders style) */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5 no-scrollbar bg-[var(--bg)]">
          {PLANNER_GROUPS.map((group) => {
            const groupRecipes = RECIPES.filter((r) => r.slot === group.slot);
            const selectedInGroup = groupRecipes.filter((r) =>
              selectedSet.has(r.id),
            ).length;

            return (
              <section key={group.slot}>
                <div className="flex items-center justify-between gap-2 px-1 mb-1.5">
                  <h3 className="nutre-section-header !px-0 !mb-0 flex items-center gap-1.5">
                    <span>{group.emoji}</span>
                    <span>{group.title}</span>
                  </h3>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[11px] text-[var(--muted)]">
                      {group.targetHint}
                    </span>
                    <span
                      className={`font-rounded text-[11px] font-bold px-2 py-0.5 rounded-full ${
                        selectedInGroup > 0
                          ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'bg-[var(--surface-2)] text-[var(--muted)]'
                      }`}
                    >
                      {selectedInGroup}
                    </span>
                  </div>
                </div>

                <div className="nutre-inset-group">
                  {groupRecipes.map((recipe) => {
                    const isSelected = selectedSet.has(recipe.id);
                    const snooze = isRecipeSnoozed(
                      recipe,
                      store.antiBoredom.snoozedRecipeIds,
                      store.antiBoredom.snoozedProteins,
                      store.todayKey,
                    );
                    const proteinMeta = PROTEIN_META[recipe.proteinSource];

                    return (
                      <button
                        key={recipe.id}
                        type="button"
                        onClick={() => {
                          store.toggleWeeklyPlanRecipe(recipe.id);
                          setGeneratedSummary(null);
                        }}
                        aria-pressed={isSelected}
                        className={`nutre-inset-row nutre-inset-row-icon w-full flex items-center gap-3 px-4 py-3 text-left transition-colors active:bg-[var(--surface-2)]/60 ${
                          isSelected
                            ? 'bg-[var(--accent-soft)]/55'
                            : snooze.paused
                              ? 'opacity-55'
                              : ''
                        }`}
                      >
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                            isSelected
                              ? 'bg-[var(--accent-solid)] text-white check-bounce'
                              : 'border-[1.8px] border-[var(--border-strong)] bg-transparent'
                          }`}
                        >
                          {isSelected && (
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                          )}
                        </span>

                        <span className="text-xl leading-none shrink-0">
                          {recipe.emoji}
                        </span>

                        <div className="flex-1 min-w-0">
                          <p className="text-[14.5px] font-semibold text-[var(--text)] truncate leading-tight">
                            {recipe.title}
                          </p>
                          <div className="font-rounded flex items-center gap-1.5 mt-0.5 text-[11.5px] text-[var(--muted)]">
                            <span className="font-bold text-[var(--accent)]">
                              {recipe.proteinGrams}g prot
                            </span>
                            <span>·</span>
                            <span className="inline-flex items-center gap-0.5">
                              <Clock className="w-3 h-3" />
                              {recipe.prepMinutes}m
                            </span>
                            <span>·</span>
                            <span className="truncate">
                              {proteinMeta.emoji} {proteinMeta.label}
                            </span>
                            {snooze.paused && (
                              <span className="text-[var(--amber)] font-semibold">
                                · pausada
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        {/* Sticky Liquid Glass Footer CTA */}
        <div className="shrink-0 px-4 pt-3 pb-[max(env(safe-area-inset-bottom),16px)] bg-[var(--surface-glass-strong)] backdrop-blur-2xl border-t border-[var(--hairline)] space-y-2.5">
          {generatedSummary && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-[16px] bg-[var(--accent-soft)] px-3.5 py-2.5 spring-pop"
            >
              <CheckCircle2 className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-[13px] font-bold text-[var(--accent)] leading-tight">
                  Lista da semana pronta na aba Mercado!
                </p>
                <p className="font-rounded text-[11.5px] text-[var(--text-secondary)] mt-0.5 leading-snug">
                  {generatedSummary.recipeCount} receitas →{' '}
                  {generatedSummary.ingredientCount} ingredientes por corredor
                  {generatedSummary.lowStockIncluded > 0
                    ? ` + ${generatedSummary.lowStockIncluded} suplemento(s) baixo estoque.`
                    : '.'}
                </p>
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={selectedRecipes.length === 0}
            onClick={handleGenerateShopping}
            className={`nutre-press w-full h-[50px] flex items-center justify-center gap-2 rounded-[16px] px-4 text-[14.5px] font-bold transition-all ${
              selectedRecipes.length === 0
                ? 'bg-[var(--surface-2)] text-[var(--muted)] cursor-not-allowed'
                : 'bg-[var(--accent-solid)] text-white shadow-lg shadow-emerald-500/20'
            }`}
          >
            <ShoppingCart className="w-4 h-4 shrink-0" />
            {selectedRecipes.length === 0
              ? 'Selecione ao menos 1 receita acima'
              : `Gerar Lista de Compras (${selectedRecipes.length})`}
          </button>
        </div>
      </div>
    </div>
  );
}
