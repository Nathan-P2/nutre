import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CalendarCheck2,
  CalendarPlus,
  ChevronDown,
  ChevronUp,
  Clock,
  Heart,
  PauseCircle,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { RECIPES } from '../../data/recipes';
import type { NutreStore } from '../../store/useNutreStore';
import type { Equipment, Recipe } from '../../types';
import { AntiBoredomBar } from './AntiBoredomBar';
import { RecipeArtwork } from './RecipeArtwork';
import { RecipeDetailSheet } from './RecipeDetailSheet';
import { WeeklyPlannerSheet } from './WeeklyPlannerSheet';
import {
  EQUIPMENT_META,
  EQUIPMENT_ORDER,
  MOMENT_TABS,
  PAUSABLE_PROTEINS,
  PROTEIN_META,
  SLOT_META,
  isRecipeSnoozed,
  isSnoozeActive,
  recipeMatchesMoment,
  recipeMatchesSearch,
  type MomentTab,
} from './recipeMeta';

export function RecipesView({
  store,
  initialRecipeId,
  onClearInitialRecipe,
}: {
  store: NutreStore;
  initialRecipeId: string | null;
  onClearInitialRecipe: () => void;
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeMoment, setActiveMoment] = useState<MomentTab>('all');
  const [selectedEquipment, setSelectedEquipment] = useState<Equipment | null>(
    null,
  );
  const [maxMinutes, setMaxMinutes] = useState<5 | 10 | null>(null);
  const [showAntiBoredom, setShowAntiBoredom] = useState(false);
  const [showWeeklyPlanner, setShowWeeklyPlanner] = useState(false);
  const [showPausedSection, setShowPausedSection] = useState(false);

  const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null);
  const [openedFromSurprise, setOpenedFromSurprise] = useState(false);

  // Auto-open recipe when navigated from Today tab
  useEffect(() => {
    if (!initialRecipeId) return;
    const match = RECIPES.find((r) => r.id === initialRecipeId);
    if (match) {
      setSelectedRecipe(match);
      setOpenedFromSurprise(false);
    }
  }, [initialRecipeId]);

  const handleCloseDetail = () => {
    setSelectedRecipe(null);
    setOpenedFromSurprise(false);
    if (initialRecipeId) {
      onClearInitialRecipe();
    }
  };

  const handleOpenRecipe = (recipe: Recipe, fromSurprise = false) => {
    setSelectedRecipe(recipe);
    setOpenedFromSurprise(fromSurprise);
  };

  const { antiBoredom, todayKey, recentlyEatenRecipeIds } = store;

  const activePausedCount = useMemo(() => {
    const pausedProteins = PAUSABLE_PROTEINS.filter((p) =>
      isSnoozeActive(antiBoredom.snoozedProteins[p], todayKey),
    ).length;
    const pausedRecipes = Object.entries(antiBoredom.snoozedRecipeIds).filter(
      ([, until]) => isSnoozeActive(until, todayKey),
    ).length;
    return pausedProteins + pausedRecipes;
  }, [antiBoredom.snoozedProteins, antiBoredom.snoozedRecipeIds, todayKey]);

  const pausedProteinNames = useMemo(
    () =>
      PAUSABLE_PROTEINS.filter((p) =>
        isSnoozeActive(antiBoredom.snoozedProteins[p], todayKey),
      ).map((p) => PROTEIN_META[p].label.toLowerCase()),
    [antiBoredom.snoozedProteins, todayKey],
  );

  // Editorial "Suggested for You Today" (No repetition, excludes snoozed)
  const suggestedToday = useMemo(() => {
    const eligible = RECIPES.filter((recipe) => {
      if (
        activeMoment !== 'all' &&
        !recipeMatchesMoment(recipe, activeMoment, antiBoredom.favoriteRecipeIds)
      ) {
        return false;
      }
      if (recentlyEatenRecipeIds.includes(recipe.id)) return false;
      const snooze = isRecipeSnoozed(
        recipe,
        antiBoredom.snoozedRecipeIds,
        antiBoredom.snoozedProteins,
        todayKey,
      );
      return !snooze.paused;
    });

    if (activeMoment === 'all') {
      const result: Recipe[] = [];
      const seenSlots = new Set<string>();
      const seenProteins = new Set<string>();

      for (const r of eligible) {
        if (result.length >= 6) break;
        if (!seenSlots.has(r.slot) && !seenProteins.has(r.proteinSource)) {
          result.push(r);
          seenSlots.add(r.slot);
          seenProteins.add(r.proteinSource);
        }
      }
      for (const r of eligible) {
        if (result.length >= 6) break;
        if (!result.some((item) => item.id === r.id)) {
          result.push(r);
        }
      }
      return result;
    }

    return eligible.slice(0, 6);
  }, [
    activeMoment,
    antiBoredom.favoriteRecipeIds,
    antiBoredom.snoozedProteins,
    antiBoredom.snoozedRecipeIds,
    recentlyEatenRecipeIds,
    todayKey,
  ]);

  // Filtered catalog recipes split into fresh vs paused
  const { visibleRecipes, pausedFilteredRecipes } = useMemo(() => {
    const matching = RECIPES.filter((recipe) => {
      if (
        !recipeMatchesMoment(recipe, activeMoment, antiBoredom.favoriteRecipeIds)
      ) {
        return false;
      }
      if (selectedEquipment && !recipe.equipment.includes(selectedEquipment)) {
        return false;
      }
      if (maxMinutes !== null && recipe.prepMinutes > maxMinutes) {
        return false;
      }
      if (!recipeMatchesSearch(recipe, searchQuery)) {
        return false;
      }
      return true;
    });

    const fresh: Recipe[] = [];
    const paused: Recipe[] = [];

    for (const recipe of matching) {
      const snooze = isRecipeSnoozed(
        recipe,
        antiBoredom.snoozedRecipeIds,
        antiBoredom.snoozedProteins,
        todayKey,
      );
      if (snooze.paused) {
        paused.push(recipe);
      } else {
        fresh.push(recipe);
      }
    }

    fresh.sort((a, b) => {
      const aRecent = recentlyEatenRecipeIds.includes(a.id) ? 1 : 0;
      const bRecent = recentlyEatenRecipeIds.includes(b.id) ? 1 : 0;
      if (aRecent !== bRecent) return aRecent - bRecent;
      return b.proteinGrams - a.proteinGrams;
    });

    return { visibleRecipes: fresh, pausedFilteredRecipes: paused };
  }, [
    activeMoment,
    antiBoredom.favoriteRecipeIds,
    antiBoredom.snoozedProteins,
    antiBoredom.snoozedRecipeIds,
    maxMinutes,
    recentlyEatenRecipeIds,
    searchQuery,
    selectedEquipment,
    todayKey,
  ]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    selectedEquipment !== null ||
    maxMinutes !== null;

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedEquipment(null);
    setMaxMinutes(null);
  };

  const weeklyPlanCount = antiBoredom.weeklyPlanRecipeIds.length;
  const favoritesCount = antiBoredom.favoriteRecipeIds.length;

  return (
    <div className="px-4 pt-safe pb-6 space-y-3.5">
      {/* Compact 1-line Editorial Header + Compact Action Pills */}
      <header className="pt-1 flex items-center justify-between gap-2">
        <h1 className="text-[28px] font-bold tracking-[-0.03em] leading-[1.12] text-[var(--text)]">
          Receitas
        </h1>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowAntiBoredom((prev) => !prev)}
            aria-expanded={showAntiBoredom}
            aria-label="Abrir Modo Anti-Enjoamento"
            className={`nutre-press h-9 px-2.5 rounded-full inline-flex items-center gap-1 text-[12px] font-semibold transition-colors ${
              showAntiBoredom || activePausedCount > 0
                ? 'bg-[var(--amber-soft)] text-[var(--amber)]'
                : 'bg-[var(--surface-2)] text-[var(--text-secondary)]'
            }`}
          >
            <PauseCircle className="w-3.5 h-3.5 shrink-0" />
            <span className="whitespace-nowrap">Anti-Enjoo</span>
            {activePausedCount > 0 && (
              <span className="font-rounded text-[10.5px] font-bold px-1.5 py-0.5 rounded-full bg-[var(--amber)] text-[#111318] leading-none">
                {activePausedCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowWeeklyPlanner(true)}
            aria-label="Montar cardápio da semana"
            className={`nutre-press h-9 px-2.5 rounded-full inline-flex items-center gap-1 text-[12px] font-semibold transition-colors ${
              weeklyPlanCount > 0
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'bg-[var(--surface-2)] text-[var(--text)]'
            }`}
          >
            <Calendar className="w-3.5 h-3.5 shrink-0" />
            <span className="font-rounded whitespace-nowrap">
              {weeklyPlanCount > 0 ? `${weeklyPlanCount} · Semana` : 'Semana'}
            </span>
          </button>
        </div>
      </header>

      {/* Borderless iOS Search Field */}
      <div className="relative">
        <Search className="w-4 h-4 text-[var(--muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Buscar: sanduicheira, whey, patinho, pizza..."
          aria-label="Buscar receitas por nome, ingrediente ou equipamento"
          className="w-full h-[40px] rounded-[14px] bg-[var(--surface-2)] pl-10 pr-9 text-[14px] text-[var(--text)] placeholder:text-[var(--muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40 transition-shadow"
        />
        {searchQuery.length > 0 && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Limpar busca"
            className="w-5 h-5 rounded-full bg-[var(--surface-3)] text-[var(--text-secondary)] flex items-center justify-center absolute right-3 top-1/2 -translate-y-1/2 nutre-press"
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* Expandable Anti-Boredom Panel */}
      {showAntiBoredom && (
        <AntiBoredomBar
          store={store}
          activeMoment={activeMoment}
          onSurprisePick={(recipe) => handleOpenRecipe(recipe, true)}
        />
      )}

      {/* Sleek 1-line Moments Strip */}
      <div className="-mx-4 px-4 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1.5 w-max py-0.5">
          {MOMENT_TABS.map((tab) => {
            const isActive = activeMoment === tab.id;
            const badgeCount =
              tab.id === 'favorites' && favoritesCount > 0
                ? favoritesCount
                : null;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveMoment(tab.id)}
                className={`nutre-press h-[34px] inline-flex items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition-colors ${
                  isActive
                    ? 'bg-[var(--text)] text-[var(--bg)]'
                    : 'bg-[var(--surface-2)] text-[var(--text-secondary)]'
                }`}
              >
                <span className="text-[12.5px] leading-none">{tab.emoji}</span>
                <span className="whitespace-nowrap">{tab.label}</span>
                {badgeCount !== null && (
                  <span
                    className={`font-rounded text-[11px] font-bold px-1.5 py-0.5 rounded-full leading-none ${
                      isActive
                        ? 'bg-[var(--bg)]/18 text-[var(--bg)]'
                        : 'bg-[var(--surface-3)] text-[var(--text)]'
                    }`}
                  >
                    {badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Compact Quick Filters (Time + Equipment, borderless tonal chips) */}
      <div className="-mx-4 px-4 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1.5 w-max">
          {([5, 10] as const).map((limit) => {
            const active = maxMinutes === limit;
            return (
              <button
                key={limit}
                type="button"
                onClick={() =>
                  setMaxMinutes((prev) => (prev === limit ? null : limit))
                }
                className={`nutre-press h-[30px] inline-flex items-center gap-1 rounded-full px-2.5 text-[12px] font-semibold font-rounded transition-colors ${
                  active
                    ? 'bg-[var(--water-soft)] text-[var(--water)]'
                    : 'bg-[var(--surface)] text-[var(--text-secondary)]'
                }`}
              >
                <Clock className="w-3 h-3" />
                ≤ {limit}m
              </button>
            );
          })}

          <span
            className="w-1 h-1 rounded-full bg-[var(--muted)]/40 mx-0.5 shrink-0"
            aria-hidden="true"
          />

          {EQUIPMENT_ORDER.map((eq) => {
            const meta = EQUIPMENT_META[eq];
            const active = selectedEquipment === eq;
            return (
              <button
                key={eq}
                type="button"
                onClick={() =>
                  setSelectedEquipment((prev) => (prev === eq ? null : eq))
                }
                className={`nutre-press h-[30px] inline-flex items-center gap-1 rounded-full px-2.5 text-[12px] font-medium transition-colors ${
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                    : 'bg-[var(--surface)] text-[var(--text-secondary)]'
                }`}
              >
                <span className="text-[12px] leading-none">{meta.emoji}</span>
                <span className="whitespace-nowrap">{meta.shortLabel}</span>
              </button>
            );
          })}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="nutre-press h-[30px] inline-flex items-center gap-1 rounded-full px-2.5 text-[12px] font-semibold bg-[var(--danger-soft)] text-[var(--danger)]"
            >
              <X className="w-3 h-3" />
              Limpar
            </button>
          )}
        </div>
      </div>

      {/* Editorial Carousel: Sugeridas para Hoje (Sem Repetição) */}
      {!hasActiveFilters &&
        activeMoment !== 'favorites' &&
        suggestedToday.length > 0 && (
          <section className="space-y-2.5 pt-0.5">
            <div className="flex items-baseline justify-between gap-2 px-0.5">
              <div className="min-w-0">
                <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--text)] leading-tight">
                  Sugeridas para Hoje
                </h2>
                <p className="text-[12px] text-[var(--muted)] leading-snug mt-0.5">
                  Sem repetição
                  {pausedProteinNames.length > 0
                    ? ` · pulando ${pausedProteinNames.join(', ')}`
                    : ' · proteínas variadas · zero airfryer'}
                </p>
              </div>
              <span className="shrink-0 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent)]">
                <Sparkles className="w-3 h-3" />
                Novas
              </span>
            </div>

            <div className="-mx-4 px-4 overflow-x-auto no-scrollbar">
              <div className="flex gap-3 w-max pb-1.5 snap-x snap-mandatory">
                {suggestedToday.map((recipe) => {
                  const isFav = antiBoredom.favoriteRecipeIds.includes(
                    recipe.id,
                  );
                  const inPlan = antiBoredom.weeklyPlanRecipeIds.includes(
                    recipe.id,
                  );
                  const slotMeta = SLOT_META[recipe.slot];
                  const firstEq = recipe.equipment[0]
                    ? EQUIPMENT_META[recipe.equipment[0]]
                    : null;

                  return (
                    <article
                      key={recipe.id}
                      onClick={() => handleOpenRecipe(recipe)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleOpenRecipe(recipe);
                        }
                      }}
                      className="snap-start w-[268px] shrink-0 nutre-card overflow-hidden text-left nutre-press cursor-pointer flex flex-col"
                    >
                      <RecipeArtwork
                        recipe={recipe}
                        variant="carousel"
                        className="h-[132px]"
                        topLeftOverlay={
                          <span className="nutre-glass-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none">
                            <span>{slotMeta.emoji}</span>
                            <span>{slotMeta.shortLabel}</span>
                          </span>
                        }
                        topRightOverlay={
                          <>
                            <button
                              type="button"
                              aria-label={
                                inPlan
                                  ? 'Remover do plano semanal'
                                  : 'Adicionar ao plano semanal'
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                store.toggleWeeklyPlanRecipe(recipe.id);
                              }}
                              className={`nutre-glass-pill nutre-press w-8 h-8 rounded-full flex items-center justify-center ${
                                inPlan ? '!bg-[#0FB981]/85 !border-white/30' : ''
                              }`}
                            >
                              {inPlan ? (
                                <CalendarCheck2 className="w-3.5 h-3.5 text-white" />
                              ) : (
                                <CalendarPlus className="w-3.5 h-3.5 text-white/90" />
                              )}
                            </button>

                            <button
                              type="button"
                              aria-label={
                                isFav ? 'Remover favorito' : 'Favoritar receita'
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                store.toggleFavoriteRecipe(recipe.id);
                              }}
                              className="nutre-glass-pill nutre-press w-8 h-8 rounded-full flex items-center justify-center"
                            >
                              <Heart
                                className={`w-3.5 h-3.5 ${
                                  isFav
                                    ? 'fill-rose-400 text-rose-400'
                                    : 'text-white/90'
                                }`}
                              />
                            </button>
                          </>
                        }
                        bottomOverlay={
                          <div className="flex items-center gap-1.5">
                            <span className="nutre-glass-pill font-rounded inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-extrabold leading-none">
                              <span
                                className="w-2 h-2 rounded-full bg-[#10D48E] shrink-0"
                                aria-hidden="true"
                              />
                              {recipe.proteinGrams}g prot
                            </span>
                            <span className="nutre-glass-pill font-rounded inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-semibold leading-none">
                              <Clock className="w-3 h-3 opacity-85" />
                              {recipe.prepMinutes} min
                            </span>
                          </div>
                        }
                      />

                      <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                        <div>
                          <h3 className="text-[15.5px] font-bold tracking-[-0.02em] text-[var(--text)] leading-snug line-clamp-2">
                            {recipe.title}
                          </h3>
                          <p className="text-[12.5px] text-[var(--text-secondary)] line-clamp-2 mt-1 leading-snug">
                            {recipe.subtitle}
                          </p>
                        </div>

                        <div className="flex items-center justify-between text-[12px] text-[var(--muted)] pt-0.5">
                          <span className="font-rounded font-semibold text-[var(--text-secondary)]">
                            {recipe.calories} kcal
                          </span>
                          {firstEq && (
                            <span className="truncate">
                              {firstEq.emoji} {firstEq.label}
                            </span>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </section>
        )}

      {/* Main Editorial Catalog */}
      <section className="space-y-3 pt-1">
        <div className="flex items-baseline justify-between gap-2 px-0.5">
          <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--text)]">
            {activeMoment === 'all'
              ? hasActiveFilters
                ? 'Resultados'
                : 'Catálogo Completo'
              : MOMENT_TABS.find((t) => t.id === activeMoment)?.label}
          </h2>
          <span className="font-rounded text-[12.5px] font-semibold text-[var(--muted)]">
            {visibleRecipes.length}{' '}
            {visibleRecipes.length === 1 ? 'receita' : 'receitas'}
          </span>
        </div>

        {visibleRecipes.length === 0 ? (
          <div className="nutre-card p-6 text-center space-y-3">
            <p className="text-3xl">
              {activeMoment === 'favorites' ? '🤍' : '🍳'}
            </p>
            <div className="space-y-1">
              <p className="text-[15px] font-bold text-[var(--text)]">
                {activeMoment === 'favorites'
                  ? 'Nenhuma receita favoritada ainda'
                  : 'Nenhuma receita encontrada'}
              </p>
              <p className="text-[13px] text-[var(--text-secondary)] leading-snug">
                {activeMoment === 'favorites'
                  ? 'Toque no coração das receitas que curtir para montar sua lista rápida.'
                  : pausedFilteredRecipes.length > 0
                    ? `${pausedFilteredRecipes.length} receita(s) combinam com a busca mas estão em pausa no Anti-Enjoamento.`
                    : 'Tente outro ingrediente, equipamento ou limpe os filtros.'}
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-1">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="nutre-press rounded-full bg-[var(--accent-solid)] px-4 py-2 text-[13px] font-semibold text-white"
                >
                  Limpar filtros
                </button>
              )}
              {activeMoment === 'favorites' && (
                <button
                  type="button"
                  onClick={() => setActiveMoment('all')}
                  className="nutre-press rounded-full bg-[var(--accent-solid)] px-4 py-2 text-[13px] font-semibold text-white"
                >
                  Explorar receitas
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleRecipes.map((recipe) => (
              <EditorialRecipeCard
                key={recipe.id}
                recipe={recipe}
                isFavorite={antiBoredom.favoriteRecipeIds.includes(recipe.id)}
                isInWeeklyPlan={antiBoredom.weeklyPlanRecipeIds.includes(
                  recipe.id,
                )}
                isRecent={recentlyEatenRecipeIds.includes(recipe.id)}
                onOpen={() => handleOpenRecipe(recipe)}
                onToggleFavorite={() => store.toggleFavoriteRecipe(recipe.id)}
                onToggleWeeklyPlan={() =>
                  store.toggleWeeklyPlanRecipe(recipe.id)
                }
              />
            ))}
          </div>
        )}

        {/* Collapsible Paused Recipes Disclosure */}
        {pausedFilteredRecipes.length > 0 && (
          <div className="pt-2 space-y-2.5">
            <button
              type="button"
              onClick={() => setShowPausedSection((prev) => !prev)}
              className="nutre-card-tonal nutre-press w-full flex items-center justify-between gap-2 px-4 py-3 text-[13px] font-semibold text-[var(--text-secondary)]"
            >
              <span className="flex items-center gap-2 min-w-0">
                <PauseCircle className="w-4 h-4 text-[var(--amber)] shrink-0" />
                <span className="truncate">
                  {pausedFilteredRecipes.length}{' '}
                  {pausedFilteredRecipes.length === 1
                    ? 'receita pausada'
                    : 'receitas pausadas'}{' '}
                  (Anti-Enjoamento)
                </span>
              </span>
              <span className="shrink-0 inline-flex items-center gap-1 text-[var(--accent)]">
                {showPausedSection ? (
                  <>
                    Ocultar <ChevronUp className="w-4 h-4" />
                  </>
                ) : (
                  <>
                    Ver <ChevronDown className="w-4 h-4" />
                  </>
                )}
              </span>
            </button>

            {showPausedSection && (
              <div className="space-y-3 opacity-75">
                {pausedFilteredRecipes.map((recipe) => (
                  <EditorialRecipeCard
                    key={recipe.id}
                    recipe={recipe}
                    isFavorite={antiBoredom.favoriteRecipeIds.includes(
                      recipe.id,
                    )}
                    isInWeeklyPlan={antiBoredom.weeklyPlanRecipeIds.includes(
                      recipe.id,
                    )}
                    isRecent={recentlyEatenRecipeIds.includes(recipe.id)}
                    isPaused
                    onOpen={() => handleOpenRecipe(recipe)}
                    onToggleFavorite={() =>
                      store.toggleFavoriteRecipe(recipe.id)
                    }
                    onToggleWeeklyPlan={() =>
                      store.toggleWeeklyPlanRecipe(recipe.id)
                    }
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Recipe Detail Bottom Sheet */}
      {selectedRecipe && (
        <RecipeDetailSheet
          recipe={selectedRecipe}
          store={store}
          fromSurprise={openedFromSurprise}
          onClose={handleCloseDetail}
        />
      )}

      {/* Weekly Planner -> Market Bottom Sheet */}
      {showWeeklyPlanner && (
        <WeeklyPlannerSheet
          store={store}
          onClose={() => setShowWeeklyPlanner(false)}
        />
      )}
    </div>
  );
}

interface EditorialRecipeCardProps {
  recipe: Recipe;
  isFavorite: boolean;
  isInWeeklyPlan: boolean;
  isRecent: boolean;
  isPaused?: boolean;
  onOpen: () => void;
  onToggleFavorite: () => void;
  onToggleWeeklyPlan: () => void;
}

function EditorialRecipeCard({
  recipe,
  isFavorite,
  isInWeeklyPlan,
  isRecent,
  isPaused = false,
  onOpen,
  onToggleFavorite,
  onToggleWeeklyPlan,
}: EditorialRecipeCardProps) {
  const proteinMeta = PROTEIN_META[recipe.proteinSource];
  const slotMeta = SLOT_META[recipe.slot];

  const primaryBadgeText = recipe.zeroHungerFriendly
    ? '🫧 Zero Fome'
    : recipe.fastFoodCravingKiller
      ? '🔥 Mata Vontade'
      : `${slotMeta.emoji} ${slotMeta.shortLabel}`;

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen();
        }
      }}
      className="nutre-card overflow-hidden nutre-press cursor-pointer text-left"
    >
      {/* Full-Bleed Culinary Studio Artwork */}
      <RecipeArtwork
        recipe={recipe}
        variant="catalog"
        className="h-[118px]"
        topLeftOverlay={
          <>
            <span className="nutre-glass-pill inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none">
              {primaryBadgeText}
            </span>
            {isRecent && !isPaused && (
              <span className="nutre-glass-pill inline-flex items-center rounded-full px-2 py-1 text-[10.5px] font-medium leading-none opacity-90">
                Recente
              </span>
            )}
            {isPaused && (
              <span className="nutre-glass-pill inline-flex items-center rounded-full px-2 py-1 text-[10.5px] font-semibold leading-none !bg-amber-500/70">
                Pausada
              </span>
            )}
          </>
        }
        topRightOverlay={
          <>
            <button
              type="button"
              aria-label={
                isInWeeklyPlan
                  ? 'Remover do plano semanal'
                  : 'Adicionar ao plano semanal'
              }
              onClick={(e) => {
                e.stopPropagation();
                onToggleWeeklyPlan();
              }}
              className={`nutre-glass-pill nutre-press h-8 px-2.5 rounded-full inline-flex items-center gap-1 text-[11px] font-semibold ${
                isInWeeklyPlan ? '!bg-[#0FB981]/85 !border-white/30' : ''
              }`}
            >
              {isInWeeklyPlan ? (
                <>
                  <CalendarCheck2 className="w-3.5 h-3.5 text-white" />
                  <span>Semana</span>
                </>
              ) : (
                <CalendarPlus className="w-3.5 h-3.5 text-white/90" />
              )}
            </button>

            <button
              type="button"
              aria-label={
                isFavorite ? 'Remover dos favoritos' : 'Salvar nos favoritos'
              }
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavorite();
              }}
              className="nutre-glass-pill nutre-press w-8 h-8 rounded-full flex items-center justify-center"
            >
              <Heart
                className={`w-3.5 h-3.5 ${
                  isFavorite ? 'fill-rose-400 text-rose-400' : 'text-white/90'
                }`}
              />
            </button>
          </>
        }
        bottomOverlay={
          <div className="flex items-center gap-1.5">
            <span className="nutre-glass-pill font-rounded inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12.5px] font-extrabold leading-none">
              <span
                className="w-2 h-2 rounded-full bg-[#10D48E] shrink-0"
                aria-hidden="true"
              />
              {recipe.proteinGrams}g prot
            </span>
            <span className="nutre-glass-pill font-rounded inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-semibold leading-none">
              <Clock className="w-3 h-3 opacity-85" />
              {recipe.prepMinutes} min
            </span>
          </div>
        }
      />

      {/* Crisp Editorial Text Body (Zero nested bordered boxes) */}
      <div className="px-4 py-3.5 space-y-2">
        <div>
          <h3 className="text-[16px] font-bold tracking-[-0.02em] text-[var(--text)] leading-snug">
            {recipe.title}
          </h3>
          <p className="text-[13px] text-[var(--text-secondary)] leading-snug mt-0.5 line-clamp-2">
            {recipe.subtitle}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 text-[12px] text-[var(--muted)] pt-0.5">
          <div className="flex items-center gap-1.5 min-w-0 truncate">
            <span className="font-rounded font-semibold text-[var(--text-secondary)] shrink-0">
              {recipe.calories} kcal
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate">
              {recipe.equipment
                .map((eq) => `${EQUIPMENT_META[eq].emoji} ${EQUIPMENT_META[eq].shortLabel}`)
                .join(' · ')}
            </span>
          </div>

          <span className="shrink-0 font-medium text-[var(--text-secondary)]">
            {proteinMeta.emoji} {proteinMeta.label}
          </span>
        </div>
      </div>
    </article>
  );
}
