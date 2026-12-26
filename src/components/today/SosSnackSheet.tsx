import { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  RefreshCw,
  ShieldAlert,
  X,
} from 'lucide-react';
import { RECIPES } from '../../data/recipes';
import type { Recipe } from '../../types';
import type { NutreStore } from '../../store/useNutreStore';
import { BottomSheet, SegmentedControl, useNutreUI } from '../ui';
import { EQUIPMENT_LABELS, getEligibleRecipes } from './todayHelpers';

interface SosSnackSheetProps {
  open: boolean;
  onClose: () => void;
  store: NutreStore;
  onOpenRecipe?: (recipeId: string) => void;
}

type SosFilter = 'all' | 'fast6' | 'sanduicheira';

const FILTER_OPTIONS: ReadonlyArray<{ value: SosFilter; label: string }> = [
  { value: 'all', label: 'Rápidas' },
  { value: 'fast6', label: 'Até 6 min' },
  { value: 'sanduicheira', label: 'Chapa' },
];

export function SosSnackSheet({
  open,
  onClose,
  store,
  onOpenRecipe,
}: SosSnackSheetProps) {
  const { openRecipe: openRecipeOverlay, showToast } = useNutreUI();
  const [filter, setFilter] = useState<SosFilter>('all');
  const [pageOffset, setPageOffset] = useState(0);

  const matchingRecipes = useMemo(() => {
    const eligible = getEligibleRecipes(
      RECIPES,
      (r) => r.fastFoodCravingKiller || r.slot === 'sos',
      store.antiBoredom,
      store.recentlyEatenRecipeIds,
      store.todayKey,
    );

    const filtered = eligible.filter((r) => {
      if (filter === 'fast6') return r.prepMinutes <= 6;
      if (filter === 'sanduicheira') return r.equipment.includes('sanduicheira');
      return true;
    });

    return [...filtered].sort((a, b) => {
      const aSos = a.slot === 'sos' ? 0 : 1;
      const bSos = b.slot === 'sos' ? 0 : 1;
      if (aSos !== bSos) return aSos - bSos;
      return a.prepMinutes - b.prepMinutes;
    });
  }, [filter, store.antiBoredom, store.recentlyEatenRecipeIds, store.todayKey]);

  const visibleSuggestions = useMemo(() => {
    if (matchingRecipes.length <= 4) return matchingRecipes;
    const result: Recipe[] = [];
    for (let i = 0; i < 4; i += 1) {
      result.push(matchingRecipes[(pageOffset + i) % matchingRecipes.length]);
    }
    return result;
  }, [matchingRecipes, pageOffset]);

  const remainingProtein = Math.max(
    0,
    Math.round(store.proteinTargetGrams - store.proteinConsumedGrams),
  );

  const handleFilterChange = (next: SosFilter) => {
    setFilter(next);
    setPageOffset(0);
  };

  const handleLogNow = (recipe: Recipe) => {
    const logged = store.logMeal({
      slot: recipe.slot === 'sos' ? 'sos' : 'dinner',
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
    onClose();
  };

  const handleOpenStepByStep = (recipeId: string) => {
    onClose();
    openRecipeOverlay(recipeId);
    if (!openRecipeOverlay && onOpenRecipe) {
      onOpenRecipe(recipeId);
    }
  };

  const headerNode = (
    <div className="px-5 pb-3 border-b border-[var(--hairline)] space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-full bg-[var(--danger-soft)] text-[var(--danger)] flex items-center justify-center shrink-0">
            <ShieldAlert className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3
              id="sos-snack-title"
              className="text-[17px] font-bold tracking-[-0.02em] text-[var(--text)] leading-tight"
            >
              Lanche rápido SOS
            </h3>
            <p className="text-[12px] text-[var(--muted)] font-rounded nutre-tabular truncate">
              {remainingProtein > 0
                ? `Faltam ${remainingProtein}g de proteína · pronto em minutos`
                : 'Cara de lanche gostoso sem sair leve do plano'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          className="nutre-press min-w-[42px] min-h-[42px] -mr-1.5 rounded-full bg-[var(--surface-2)] text-[var(--muted)] flex items-center justify-center shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Shared Spring Segmented Filters + Shuffle */}
      <div className="flex items-center gap-2">
        <SegmentedControl<SosFilter>
          layoutId="sos-snack-filter"
          ariaLabel="Filtrar lanches rápidos"
          value={filter}
          onChange={handleFilterChange}
          options={FILTER_OPTIONS}
          size="sm"
          className="flex-1"
        />

        {matchingRecipes.length > 4 && (
          <button
            type="button"
            onClick={() =>
              setPageOffset((p) => (p + 4) % matchingRecipes.length)
            }
            aria-label="Ver outras sugestões"
            className="nutre-press min-w-[42px] min-h-[42px] rounded-[14px] bg-[var(--surface-2)] text-[var(--water)] flex items-center justify-center shrink-0"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      ariaLabelledBy="sos-snack-title"
      header={headerNode}
      bodyClassName="px-5 pt-3 pb-5 space-y-2.5 no-scrollbar"
    >
      {visibleSuggestions.length === 0 ? (
        <div className="nutre-card-tonal p-5 text-center">
          <p className="text-[14px] font-semibold text-[var(--text)]">
            Nenhuma opção com esse filtro agora
          </p>
          <p className="text-[12px] text-[var(--muted)] mt-1">
            Volte para todas as opções rápidas.
          </p>
          <button
            type="button"
            onClick={() => handleFilterChange('all')}
            className="nutre-press mt-3 min-h-[42px] px-4 rounded-full bg-[var(--accent-solid)] text-white text-[12.5px] font-semibold"
          >
            Ver todas as opções
          </button>
        </div>
      ) : (
        visibleSuggestions.map((recipe) => (
          <article key={recipe.id} className="nutre-card-tonal p-3">
            <div className="flex items-center gap-2.5">
              <div
                className="w-11 h-11 rounded-[14px] flex items-center justify-center text-[22px] shrink-0"
                style={{ backgroundColor: `${recipe.accentColor}26` }}
                aria-hidden="true"
              >
                {recipe.emoji}
              </div>

              <div className="flex-1 min-w-0">
                <h4 className="text-[14.5px] font-bold text-[var(--text)] leading-snug truncate">
                  {recipe.title}
                </h4>
                <p className="font-rounded nutre-tabular text-[12px] text-[var(--text-secondary)] mt-0.5 truncate">
                  <strong className="text-[var(--accent)]">
                    {recipe.proteinGrams}g prot
                  </strong>{' '}
                  · {recipe.prepMinutes} min
                  {recipe.equipment[0]
                    ? ` · ${EQUIPMENT_LABELS[recipe.equipment[0]]}`
                    : ''}
                </p>
                {recipe.subtitle && (
                  <p className="text-[11.5px] text-[var(--muted)] mt-0.5 truncate">
                    {recipe.subtitle}
                  </p>
                )}
              </div>
            </div>

            {/* Fast Decisive Actions: 1-Tap Registrar + Passo a passo */}
            <div className="mt-2.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleLogNow(recipe)}
                aria-label={`Registrar ${recipe.title}`}
                className="nutre-press flex-1 min-h-[42px] rounded-[13px] bg-[var(--accent-solid)] text-white text-[13px] font-bold px-3 flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Check className="w-4 h-4 stroke-[2.5] shrink-0" />
                Registrar
              </button>

              <button
                type="button"
                onClick={() => handleOpenStepByStep(recipe.id)}
                aria-label={`Ver passo a passo de ${recipe.title}`}
                className="nutre-press min-h-[42px] px-3 rounded-[13px] bg-[var(--surface)] text-[var(--text)] text-[12px] font-semibold flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5 text-[var(--water)] shrink-0" />
                Passo a passo
              </button>
            </div>
          </article>
        ))
      )}
    </BottomSheet>
  );
}
