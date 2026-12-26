import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Clock,
  Flame,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { RECIPES } from '../../data/recipes';
import type { Recipe } from '../../types';
import type { NutreStore } from '../../store/useNutreStore';
import { EQUIPMENT_LABELS, getEligibleRecipes } from './todayHelpers';

interface SosSnackSheetProps {
  open: boolean;
  onClose: () => void;
  store: NutreStore;
  onOpenRecipe: (recipeId: string) => void;
  onLogged?: (summary: string) => void;
}

type SosFilter = 'all' | 'fast6' | 'sanduicheira';

export function SosSnackSheet({
  open,
  onClose,
  store,
  onOpenRecipe,
  onLogged,
}: SosSnackSheetProps) {
  const [filter, setFilter] = useState<SosFilter>('all');
  const [pageOffset, setPageOffset] = useState(0);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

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
    if (matchingRecipes.length <= 3) return matchingRecipes;
    const result: Recipe[] = [];
    for (let i = 0; i < 3; i += 1) {
      result.push(matchingRecipes[(pageOffset + i) % matchingRecipes.length]);
    }
    return result;
  }, [matchingRecipes, pageOffset]);

  if (!open) return null;

  const remainingProtein = Math.max(
    0,
    Math.round(store.proteinTargetGrams - store.proteinConsumedGrams),
  );

  const handleFilterChange = (next: SosFilter) => {
    setFilter(next);
    setPageOffset(0);
  };

  const handleLogNow = (recipe: Recipe) => {
    store.logMeal({
      slot: recipe.slot === 'sos' ? 'sos' : 'dinner',
      title: recipe.title,
      proteinGrams: recipe.proteinGrams,
      calories: recipe.calories,
      carbsGrams: recipe.carbsGrams,
      fatGrams: recipe.fatGrams,
      recipeId: recipe.id,
      proteinSource: recipe.proteinSource,
    });
    onLogged?.(`${recipe.title} registrado (+${recipe.proteinGrams}g prot)`);
    onClose();
  };

  const handleOpenStepByStep = (recipeId: string) => {
    onClose();
    onOpenRecipe(recipeId);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sos-snack-title"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Fechar"
        onClick={onClose}
        className="absolute inset-0 bg-black/65 backdrop-blur-md fade-in"
      />

      {/* iOS Sheet */}
      <div className="nutre-sheet sheet-up relative z-10 w-full max-w-[430px] max-h-[89dvh] flex flex-col overflow-hidden">
        {/* Grabber */}
        <div className="pt-2.5 pb-1 flex justify-center shrink-0">
          <div className="w-9 h-1 rounded-full bg-[var(--muted)]/35" />
        </div>

        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 pb-3.5 border-b border-[var(--hairline)] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-full bg-[var(--danger-soft)] text-[var(--danger)] flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3
                id="sos-snack-title"
                className="text-[18px] font-bold tracking-[-0.02em] text-[var(--text)] leading-tight"
              >
                SOS Vontade de Lanche
              </h3>
              <p className="text-[12.5px] text-[var(--muted)] mt-0.5 font-rounded">
                {remainingProtein > 0
                  ? `Faltam ${remainingProtein}g de proteína — vence o iFood em minutos!`
                  : 'Cara de lanche gostoso sem sair do plano'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="nutre-press w-8 h-8 rounded-full bg-[var(--surface-2)] text-[var(--muted)] flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Native Segmented Filters + Shuffle */}
        <div className="px-5 pt-3.5 pb-2 flex items-center gap-2 shrink-0">
          <div className="nutre-segmented grid-cols-3 flex-1">
            {(
              [
                { id: 'all', label: 'Mais rápidas' },
                { id: 'fast6', label: 'Até 6 min' },
                { id: 'sanduicheira', label: 'Sanduicheira' },
              ] as const
            ).map((chip) => {
              const active = filter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  data-active={active ? 'true' : 'false'}
                  onClick={() => handleFilterChange(chip.id)}
                  className="nutre-segmented-btn nutre-press text-[11.5px] px-1"
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          {matchingRecipes.length > 3 && (
            <button
              type="button"
              onClick={() =>
                setPageOffset((p) => (p + 3) % matchingRecipes.length)
              }
              aria-label="Ver outras sugestões"
              className="nutre-press w-10 h-10 rounded-[14px] bg-[var(--surface-2)] text-[var(--water)] flex items-center justify-center shrink-0"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Suggestions List (Borderless Tonal Cards) */}
        <div className="flex-1 overflow-y-auto px-5 pt-2 pb-5 pb-safe space-y-3 no-scrollbar">
          {visibleSuggestions.length === 0 ? (
            <div className="nutre-card-tonal p-5 text-center">
              <p className="text-[14px] font-semibold text-[var(--text)]">
                Nenhuma opção com esse filtro agora
              </p>
              <p className="text-[12px] text-[var(--muted)] mt-1">
                Limpe o filtro para ver todas as opções rápidas anti-lanche.
              </p>
              <button
                type="button"
                onClick={() => handleFilterChange('all')}
                className="nutre-press mt-3 px-4 py-2 rounded-full bg-[var(--accent-solid)] text-white text-[12px] font-semibold"
              >
                Ver todas as opções
              </button>
            </div>
          ) : (
            visibleSuggestions.map((recipe) => (
              <article key={recipe.id} className="nutre-card-tonal p-3.5">
                <div className="flex items-start gap-3">
                  <div
                    className="w-12 h-12 rounded-[16px] flex items-center justify-center text-[24px] shrink-0"
                    style={{ backgroundColor: `${recipe.accentColor}26` }}
                    aria-hidden="true"
                  >
                    {recipe.emoji}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-[15px] font-bold text-[var(--text)] leading-snug">
                        {recipe.title}
                      </h4>
                      <span className="font-rounded inline-flex items-center px-2.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[12px] font-extrabold shrink-0">
                        {recipe.proteinGrams}g prot
                      </span>
                    </div>

                    <p className="text-[12px] text-[var(--text-secondary)] mt-0.5 leading-snug">
                      {recipe.subtitle}
                    </p>

                    <div className="flex items-center flex-wrap gap-2 mt-2 font-rounded text-[11.5px] text-[var(--muted)]">
                      <span className="inline-flex items-center gap-1 font-semibold text-[var(--text)]">
                        <Clock className="w-3 h-3 text-[var(--water)]" />
                        {recipe.prepMinutes} min
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Flame className="w-3 h-3 text-[var(--amber)]" />
                        {recipe.calories} kcal
                      </span>
                      {recipe.equipment[0] && (
                        <span>· {EQUIPMENT_LABELS[recipe.equipment[0]]}</span>
                      )}
                    </div>
                  </div>
                </div>

                {recipe.antiBoredomTip && (
                  <p className="mt-2.5 flex items-start gap-1.5 text-[11.5px] text-[var(--text-secondary)] leading-snug">
                    <Sparkles className="w-3.5 h-3.5 text-[var(--amber)] shrink-0 mt-0.5" />
                    <span>{recipe.antiBoredomTip}</span>
                  </p>
                )}

                {/* Actions: 1 Solid Primary CTA + Clean Tonal Secondary */}
                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleLogNow(recipe)}
                    aria-label="Vou fazer agora (Registrar)"
                    className="nutre-press flex-1 min-h-[42px] rounded-[14px] bg-[var(--accent-solid)] text-white text-[13px] font-bold px-3 shadow-xs flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <Check className="w-4 h-4 stroke-[2.5] shrink-0" />
                    Vou fazer agora
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOpenStepByStep(recipe.id)}
                    aria-label={`Ver passo a passo de ${recipe.title}`}
                    className="nutre-press min-h-[42px] px-3 rounded-[14px] bg-[var(--surface)] text-[var(--text)] text-[12px] font-semibold flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[var(--water)] shrink-0" />
                    Passo a passo
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
