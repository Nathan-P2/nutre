import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  ShoppingCart,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { RECIPES } from '../../data/recipes';
import type { NutreStore } from '../../store/useNutreStore';
import type { MealSlot } from '../../types';
import {
  buildStarterWeeklyCombo,
  normalizeUnitKey,
} from '../../utils/calculations';
import { BottomSheet, useOptionalNutreUI } from '../ui';
import { PROTEIN_META, isRecipeSnoozed } from './recipeMeta';

interface WeeklyPlannerSheetProps {
  open?: boolean;
  store: NutreStore;
  onClose: () => void;
}

const PLANNER_GROUPS: Array<{
  slot: MealSlot;
  title: string;
  emoji: string;
  recommendedCount: number;
}> = [
  {
    slot: 'breakfast',
    title: 'Cafés Sem Fome',
    emoji: '☀️',
    recommendedCount: 3,
  },
  {
    slot: 'afternoon',
    title: 'Upgrades de Whey',
    emoji: '⚡',
    recommendedCount: 2,
  },
  {
    slot: 'dinner',
    title: 'Jantares Cara de Lanche',
    emoji: '🍔',
    recommendedCount: 3,
  },
  {
    slot: 'sos',
    title: 'SOS 5 Minutos',
    emoji: '🚨',
    recommendedCount: 1,
  },
];

export function WeeklyPlannerSheet({
  open = true,
  store,
  onClose,
}: WeeklyPlannerSheetProps) {
  const ui = useOptionalNutreUI();

  const [generatedSummary, setGeneratedSummary] = useState<{
    recipeCount: number;
    ingredientCount: number;
    lowStockIncluded: number;
  } | null>(null);
  const [autoNotice, setAutoNotice] = useState<string | null>(null);

  // Reset transient notices when sheet opens fresh
  useEffect(() => {
    if (open) {
      setGeneratedSummary(null);
      setAutoNotice(null);
    }
  }, [open]);

  const selectedIds = store.antiBoredom.weeklyPlanRecipeIds;
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const selectedRecipes = useMemo(
    () => RECIPES.filter((r) => selectedSet.has(r.id)),
    [selectedSet],
  );

  const uniqueIngredientsCount = useMemo(() => {
    const keys = new Set<string>();
    for (const recipe of selectedRecipes) {
      for (const ing of recipe.ingredients) {
        keys.add(`${ing.id}::${normalizeUnitKey(ing.unit)}`);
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
    const ids = buildStarterWeeklyCombo(store.antiBoredom.snoozedProteins, {
      recipes: RECIPES,
      todayKey: store.todayKey,
      pausedRecipeIds: store.antiBoredom.snoozedRecipeIds,
      randomize: true,
    });
    const chosen = RECIPES.filter((r) => ids.includes(r.id));
    const distinctProteins = new Set(chosen.map((r) => r.proteinSource)).size;

    store.setWeeklyPlanRecipes(ids);
    setGeneratedSummary(null);
    setAutoNotice(
      `Sugestão variada: ${ids.length} receitas com ${distinctProteins} fontes de proteína.`,
    );
  };

  const handleOpenMarket = () => {
    onClose();
    ui?.navigateTab('shopping');
  };

  const handleGenerateShopping = () => {
    if (selectedRecipes.length === 0) return;
    store.generateShoppingFromWeeklyPlan(RECIPES, true);
    const summary = {
      recipeCount: selectedRecipes.length,
      ingredientCount: uniqueIngredientsCount,
      lowStockIncluded: lowStockSupplementsCount,
    };
    setGeneratedSummary(summary);

    ui?.showToast({
      message: `Lista gerada (${summary.ingredientCount} itens no Mercado)`,
      tone: 'success',
      actionLabel: 'Abrir Mercado →',
      onAction: handleOpenMarket,
    });
  };

  const handleClearPlan = () => {
    store.setWeeklyPlanRecipes([]);
    setGeneratedSummary(null);
    setAutoNotice(null);
  };

  const headerNode = (
    <div className="px-5 pt-1 pb-3.5 border-b border-[var(--hairline)] bg-[var(--surface)]">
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
          className="nutre-press w-11 h-11 rounded-full flex items-center justify-center bg-[var(--surface-2)] text-[var(--text-secondary)] shrink-0 -mr-1 -mt-1"
        >
          <X className="w-[18px] h-[18px]" />
        </button>
      </div>

      {/* Unified Pause-Aware Weekly Suggestion Button */}
      <button
        type="button"
        onClick={handleSuggestAutoCombo}
        className="nutre-press mt-3 w-full min-h-[54px] flex items-center justify-between gap-3 rounded-[18px] bg-[var(--accent-soft)] px-3.5 py-2.5 text-left"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-full bg-[var(--accent-solid)] text-white flex items-center justify-center shrink-0">
            <Wand2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[13.5px] font-bold text-[var(--text)] leading-tight">
              Sugerir semana
            </p>
            <p className="text-[11.5px] text-[var(--text-secondary)] leading-snug mt-0.5">
              2 cafés · 2 wheys · 3 jantares · 1 SOS sem repetir proteína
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
      <div className="mt-2.5 flex items-center justify-between gap-2 text-[12px]">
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
            className="nutre-press shrink-0 min-h-[40px] px-2 -mr-2 inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--muted)] active:text-[var(--danger)] transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Limpar
          </button>
        )}
      </div>
    </div>
  );

  const footerNode = (
    <div className="px-4 pt-3 pb-1 space-y-2.5">
      {generatedSummary ? (
        <>
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-[16px] bg-[var(--accent-soft)] px-3.5 py-2.5 spring-pop"
          >
            <CheckCircle2 className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-[13px] font-bold text-[var(--accent)] leading-tight">
                Lista da semana pronta!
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

          <button
            type="button"
            onClick={handleOpenMarket}
            className="nutre-press w-full h-[50px] flex items-center justify-center gap-2 rounded-[16px] px-4 text-[14.5px] font-bold bg-[var(--accent-solid)] text-white shadow-lg shadow-emerald-500/20"
          >
            <span>Abrir Mercado</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
        </>
      ) : (
        <button
          type="button"
          disabled={selectedRecipes.length === 0}
          onClick={handleGenerateShopping}
          className={`nutre-press w-full h-[50px] flex items-center justify-center gap-2 rounded-[16px] px-4 text-[14.5px] font-bold transition-[background-color,color,transform] duration-150 ${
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
      )}
    </div>
  );

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      ariaLabelledBy="weekly-planner-title"
      header={headerNode}
      footer={footerNode}
      maxHeightClassName="max-h-[92dvh]"
      bodyClassName="px-5 py-4 space-y-5 no-scrollbar bg-[var(--bg)]"
    >
      {PLANNER_GROUPS.map((group) => {
        const groupRecipes = RECIPES.filter((r) => r.slot === group.slot);
        const selectedInGroup = groupRecipes.filter((r) =>
          selectedSet.has(r.id),
        ).length;

        return (
          <section key={group.slot}>
            {/* Unified Group Header: Emoji + Title · selected/recommended */}
            <div className="flex items-center justify-between gap-2 px-1 mb-2">
              <h3 className="nutre-section-header !px-0 !mb-0 flex items-center gap-1.5">
                <span>{group.emoji}</span>
                <span>{group.title}</span>
                <span aria-hidden="true" className="opacity-50">
                  ·
                </span>
                <span
                  className={`font-rounded font-bold ${
                    selectedInGroup > 0
                      ? 'text-[var(--accent)]'
                      : 'text-[var(--muted)]'
                  }`}
                >
                  {selectedInGroup}/{group.recommendedCount}
                </span>
              </h3>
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
                  <div
                    key={recipe.id}
                    className={`nutre-inset-row nutre-inset-row-icon flex items-center gap-1 pr-2 transition-colors ${
                      isSelected
                        ? 'bg-[var(--accent-soft)]/50'
                        : snooze.paused
                          ? 'opacity-60'
                          : ''
                    }`}
                  >
                    {/* Toggle Selection Button */}
                    <button
                      type="button"
                      onClick={() => {
                        store.toggleWeeklyPlanRecipe(recipe.id);
                        setGeneratedSummary(null);
                      }}
                      aria-pressed={isSelected}
                      className="flex-1 min-w-0 min-h-[58px] flex items-center gap-3 pl-4 py-3 text-left active:bg-[var(--surface-2)]/60 transition-colors"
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

                      <span
                        className="text-xl leading-none shrink-0"
                        aria-hidden="true"
                      >
                        {recipe.emoji}
                      </span>

                      <div className="flex-1 min-w-0">
                        <p className="text-[14px] font-semibold text-[var(--text)] leading-snug line-clamp-2">
                          {recipe.title}
                        </p>
                        <div className="font-rounded flex flex-nowrap items-center gap-1 mt-0.5 text-[11.5px] text-[var(--muted)] overflow-hidden whitespace-nowrap">
                          <span className="font-bold text-[var(--accent)] shrink-0">
                            {recipe.proteinGrams}g prot
                          </span>
                          <span aria-hidden="true" className="shrink-0">
                            ·
                          </span>
                          <span className="inline-flex items-center gap-0.5 shrink-0">
                            <Clock className="w-3 h-3" />
                            {recipe.prepMinutes}m
                          </span>
                          <span aria-hidden="true" className="shrink-0">
                            ·
                          </span>
                          <span className="min-w-0 truncate">
                            {proteinMeta.emoji} {proteinMeta.label}
                          </span>
                          {snooze.paused && (
                            <span className="text-[var(--amber)] font-semibold shrink-0">
                              · pausada
                            </span>
                          )}
                        </div>
                      </div>
                    </button>

                    {/* Dedicated Preview Button (inspect recipe without toggling selection) */}
                    <button
                      type="button"
                      onClick={() => ui?.openRecipe(recipe.id)}
                      aria-label={`Ver receita: ${recipe.title}`}
                      className="nutre-press w-11 h-11 rounded-full flex items-center justify-center shrink-0 text-[var(--muted)] active:bg-[var(--surface-2)] transition-colors"
                    >
                      <Eye className="w-[17px] h-[17px]" />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </BottomSheet>
  );
}
