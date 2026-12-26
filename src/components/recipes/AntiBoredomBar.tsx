import { PauseCircle, RotateCcw, Shuffle, Sparkles } from 'lucide-react';
import { RECIPES } from '../../data/recipes';
import type { NutreStore } from '../../store/useNutreStore';
import type { Recipe } from '../../types';
import { Collapsible } from '../ui';
import {
  MOMENT_TABS,
  PAUSABLE_PROTEINS,
  PROTEIN_META,
  formatSnoozeCompact,
  formatSnoozeRemaining,
  isRecipeSnoozed,
  isSnoozeActive,
  recipeMatchesMoment,
  type MomentTab,
} from './recipeMeta';

interface AntiBoredomBarProps {
  open?: boolean;
  store: NutreStore;
  activeMoment: MomentTab;
  onSurprisePick: (recipe: Recipe) => void;
}

export function AntiBoredomBar({
  open = true,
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
      recipeMatchesMoment(
        recipe,
        activeMoment,
        antiBoredom.favoriteRecipeIds,
        antiBoredom.weeklyPlanRecipeIds,
      ),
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
    <Collapsible
      open={open}
      id="anti-boredom-panel"
      role="region"
      ariaLabel="Painel Anti-Enjoamento"
    >
      <div className="pt-2.5">
        <section className="nutre-card p-4 space-y-3.5">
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
                Pause uma proteína por 7 dias para renovar sugestões.
              </p>
            </div>

            {pausedProteinsCount > 0 && (
              <span className="font-rounded shrink-0 text-[11px] font-bold px-2.5 py-1 rounded-full bg-[var(--amber-soft)] text-[var(--amber)]">
                {pausedProteinsCount}{' '}
                {pausedProteinsCount === 1 ? 'pausada' : 'pausadas'}
              </span>
            )}
          </div>

          {/* 6 Pausable Proteins Grid (3x2, >=44px tiles, zero repeated "7d"/"Pausar 7 dias" copy) */}
          <div className="grid grid-cols-3 gap-2">
            {PAUSABLE_PROTEINS.map((protein) => {
              const meta = PROTEIN_META[protein];
              const untilDate = antiBoredom.snoozedProteins[protein];
              const isPaused = isSnoozeActive(untilDate, todayKey);
              const compactRemaining = formatSnoozeCompact(untilDate, todayKey);

              return (
                <button
                  key={protein}
                  type="button"
                  onClick={() => store.toggleSnoozeProtein(protein, 7)}
                  aria-pressed={isPaused}
                  aria-label={
                    isPaused
                      ? `Reativar ${meta.label} (pausada por ${formatSnoozeRemaining(untilDate, todayKey)})`
                      : `Pausar ${meta.label} por 7 dias`
                  }
                  className={`nutre-press min-h-[54px] flex flex-col items-center justify-center gap-1 rounded-[14px] px-2 py-2 text-center transition-colors ${
                    isPaused
                      ? 'bg-[var(--danger-soft)] text-[var(--danger)]'
                      : 'bg-[var(--surface-2)] text-[var(--text)]'
                  }`}
                >
                  <div className="flex items-center justify-center gap-1.5">
                    <span
                      className={`text-[18px] leading-none shrink-0 ${
                        isPaused ? 'opacity-65' : ''
                      }`}
                      aria-hidden="true"
                    >
                      {meta.emoji}
                    </span>
                    {isPaused && (
                      <span className="font-rounded shrink-0 rounded-full bg-[var(--danger)]/18 px-1.5 py-0.5 text-[10px] font-bold leading-none text-[var(--danger)]">
                        {compactRemaining}
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-[12.5px] font-semibold leading-tight max-w-full truncate ${
                      isPaused ? 'line-through' : ''
                    }`}
                  >
                    {meta.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Individually Snoozed Recipes */}
          {activeSnoozedRecipes.length > 0 && (
            <div className="pt-2.5 border-t border-[var(--hairline)] space-y-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--muted)]">
                Receitas pausadas ({activeSnoozedRecipes.length})
              </span>

              <div className="space-y-1.5 max-h-40 overflow-y-auto no-scrollbar">
                {activeSnoozedRecipes.map((recipe) => {
                  const remaining = formatSnoozeRemaining(
                    antiBoredom.snoozedRecipeIds[recipe.id],
                    todayKey,
                  );
                  return (
                    <div
                      key={recipe.id}
                      className="flex items-center justify-between gap-2 rounded-[14px] bg-[var(--surface-2)] pl-3 pr-1.5 py-1.5 min-h-[48px]"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-base shrink-0">{recipe.emoji}</span>
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-[var(--text)] truncate">
                            {recipe.title}
                          </p>
                          <p className="font-rounded text-[11px] text-[var(--muted)]">
                            {remaining}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => store.unsnoozeRecipe(recipe.id)}
                        className="nutre-press shrink-0 min-h-[40px] inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-3 text-[12px] font-semibold text-[var(--accent)]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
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
            className="nutre-press w-full min-h-[52px] flex items-center justify-between gap-3 rounded-[16px] bg-[var(--accent-solid)] px-4 py-3 text-white shadow-md shadow-emerald-500/20"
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
      </div>
    </Collapsible>
  );
}
