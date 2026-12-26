import { PauseCircle, RotateCcw, Shuffle, Sparkles } from 'lucide-react';
import { RECIPES } from '../../data/recipes';
import type { NutreStore } from '../../store/useNutreStore';
import type { Recipe } from '../../types';
import {
  MOMENT_TABS,
  PAUSABLE_PROTEINS,
  PROTEIN_META,
  formatSnoozeRemaining,
  isRecipeSnoozed,
  isSnoozeActive,
  recipeMatchesMoment,
  type MomentTab,
} from './recipeMeta';

interface AntiBoredomBarProps {
  store: NutreStore;
  activeMoment: MomentTab;
  onSurprisePick: (recipe: Recipe) => void;
}

export function AntiBoredomBar({
  store,
  activeMoment,
  onSurprisePick,
}: AntiBoredomBarProps) {
  const { antiBoredom, todayKey, recentlyEatenRecipeIds } = store;

  const activeSnoozedRecipes = RECIPES.filter((recipe) =>
    isSnoozeActive(antiBoredom.snoozedRecipeIds[recipe.id], todayKey),
  );

  const pausedProteinsCount = PAUSABLE_PROTEINS.filter((protein) =>
    isSnoozeActive(antiBoredom.snoozedProteins[protein], todayKey),
  ).length;

  const activeMomentLabel =
    MOMENT_TABS.find((t) => t.id === activeMoment)?.shortLabel ?? 'Todas';

  const handleSurpriseMe = () => {
    const momentPool = RECIPES.filter((recipe) =>
      recipeMatchesMoment(recipe, activeMoment, antiBoredom.favoriteRecipeIds),
    );

    const basePool = momentPool.length > 0 ? momentPool : RECIPES;

    const freshNotSnoozed = basePool.filter((recipe) => {
      const snooze = isRecipeSnoozed(
        recipe,
        antiBoredom.snoozedRecipeIds,
        antiBoredom.snoozedProteins,
        todayKey,
      );
      return !snooze.paused && !recentlyEatenRecipeIds.includes(recipe.id);
    });

    const notSnoozedAny = basePool.filter((recipe) => {
      const snooze = isRecipeSnoozed(
        recipe,
        antiBoredom.snoozedRecipeIds,
        antiBoredom.snoozedProteins,
        todayKey,
      );
      return !snooze.paused;
    });

    const globalFresh = RECIPES.filter((recipe) => {
      const snooze = isRecipeSnoozed(
        recipe,
        antiBoredom.snoozedRecipeIds,
        antiBoredom.snoozedProteins,
        todayKey,
      );
      return !snooze.paused && !recentlyEatenRecipeIds.includes(recipe.id);
    });

    const candidates =
      freshNotSnoozed.length > 0
        ? freshNotSnoozed
        : notSnoozedAny.length > 0
          ? notSnoozedAny
          : globalFresh.length > 0
            ? globalFresh
            : RECIPES;

    if (candidates.length === 0) return;

    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    onSurprisePick(picked);
  };

  return (
    <section
      aria-label="Painel Anti-Enjoamento"
      className="nutre-card p-4 space-y-3.5 spring-pop"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <PauseCircle className="w-4 h-4 text-[var(--amber)] shrink-0" />
            <h2 className="text-[15.5px] font-bold tracking-[-0.02em] text-[var(--text)]">
              Estou enjoado de...
            </h2>
          </div>
          <p className="text-[12px] text-[var(--text-secondary)] mt-0.5 leading-snug">
            Pause qualquer proteína por 7 dias para renovar suas sugestões.
          </p>
        </div>

        {pausedProteinsCount > 0 && (
          <span className="font-rounded shrink-0 text-[11px] font-bold px-2.5 py-1 rounded-full bg-[var(--amber-soft)] text-[var(--amber)]">
            {pausedProteinsCount}{' '}
            {pausedProteinsCount === 1 ? 'pausada' : 'pausadas'}
          </span>
        )}
      </div>

      {/* 6 Pausable Proteins Grid (3x2, borderless tonal surfaces) */}
      <div className="grid grid-cols-3 gap-2">
        {PAUSABLE_PROTEINS.map((protein) => {
          const meta = PROTEIN_META[protein];
          const untilDate = antiBoredom.snoozedProteins[protein];
          const isPaused = isSnoozeActive(untilDate, todayKey);
          const remaining = formatSnoozeRemaining(untilDate, todayKey);

          return (
            <button
              key={protein}
              type="button"
              onClick={() => store.toggleSnoozeProtein(protein, 7)}
              aria-pressed={isPaused}
              className={`nutre-press flex flex-col items-start justify-between rounded-[16px] px-3 py-2.5 text-left transition-colors ${
                isPaused
                  ? 'bg-[var(--danger-soft)]'
                  : 'bg-[var(--surface-2)]'
              }`}
            >
              <div className="w-full flex items-center justify-between gap-1">
                <span className="text-[18px] leading-none" aria-hidden="true">
                  {meta.emoji}
                </span>
                <span
                  className={`font-rounded text-[10.5px] font-bold ${
                    isPaused ? 'text-[var(--danger)]' : 'text-[var(--muted)]'
                  }`}
                >
                  {isPaused ? remaining : '7d'}
                </span>
              </div>

              <div className="mt-2 min-w-0 w-full">
                <p
                  className={`text-[13px] font-semibold truncate ${
                    isPaused
                      ? 'line-through text-[var(--danger)]'
                      : 'text-[var(--text)]'
                  }`}
                >
                  {meta.label}
                </p>
                <p className="text-[10.5px] text-[var(--muted)] truncate">
                  {isPaused ? 'Toque p/ voltar' : 'Pausar 7 dias'}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Individually Snoozed Recipes */}
      {activeSnoozedRecipes.length > 0 && (
        <div className="pt-2 border-t border-[var(--hairline)] space-y-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--muted)]">
            Receitas pausadas ({activeSnoozedRecipes.length})
          </span>

          <div className="space-y-1 max-h-36 overflow-y-auto no-scrollbar">
            {activeSnoozedRecipes.map((recipe) => {
              const remaining = formatSnoozeRemaining(
                antiBoredom.snoozedRecipeIds[recipe.id],
                todayKey,
              );
              return (
                <div
                  key={recipe.id}
                  className="flex items-center justify-between gap-2 rounded-[14px] bg-[var(--surface-2)] px-3 py-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-base shrink-0">{recipe.emoji}</span>
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold text-[var(--text)] truncate">
                        {recipe.title}
                      </p>
                      <p className="font-rounded text-[11px] text-[var(--muted)]">
                        Pausada ({remaining})
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => store.unsnoozeRecipe(recipe.id)}
                    className="nutre-press shrink-0 inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--accent)]"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reativar
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Primary Surprise Me CTA */}
      <button
        type="button"
        onClick={handleSurpriseMe}
        className="nutre-press w-full flex items-center justify-between gap-3 rounded-[16px] bg-[var(--accent-solid)] px-4 py-3 text-white shadow-md shadow-emerald-500/20"
      >
        <div className="flex items-center gap-2.5 min-w-0 text-left">
          <div className="w-8 h-8 rounded-full bg-white/18 flex items-center justify-center shrink-0">
            <Shuffle className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <p className="text-[14px] font-bold leading-tight">
              Me surpreenda!
            </p>
            <p className="text-[11.5px] text-white/85 truncate">
              Sorteia uma receita nova
              {activeMoment !== 'all' ? ` em ${activeMomentLabel}` : ''} sem repetir
            </p>
          </div>
        </div>
        <Sparkles className="w-4 h-4 text-white/90 shrink-0" />
      </button>
    </section>
  );
}
