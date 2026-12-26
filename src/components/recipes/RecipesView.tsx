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
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { m, useReducedMotion } from 'motion/react';
import { RECIPES } from '../../data/recipes';
import type { NutreStore } from '../../store/useNutreStore';
import type { Equipment, Recipe } from '../../types';
import { Collapsible, EASE, staggerDelay, useNutreUI } from '../ui';
import { AntiBoredomBar } from './AntiBoredomBar';
import { RecipeArtwork } from './RecipeArtwork';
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

const CARD_PILL_CLASS =
  'bg-[rgba(12,14,18,0.74)] border border-white/18 text-white';

export function RecipesView({
  store,
  initialRecipeId,
  onClearInitialRecipe,
}: {
  store: NutreStore;
  initialRecipeId: string | null;
  onClearInitialRecipe: () => void;
}) {
  const {
    openRecipe,
    showToast,
    weeklyPlannerRequestTick,
    ackWeeklyPlannerRequest,
  } = useNutreUI();
  const prefersReducedMotion = useReducedMotion();

  const [searchQuery, setSearchQuery] = useState('');
  const [activeMoment, setActiveMoment] = useState<MomentTab>('all');
  const [selectedEquipment, setSelectedEquipment] = useState<Equipment | null>(
    null,
  );
  const [maxMinutes, setMaxMinutes] = useState<5 | 10 | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [showAntiBoredom, setShowAntiBoredom] = useState(false);
  const [showWeeklyPlanner, setShowWeeklyPlanner] = useState(false);
  const [showPausedSection, setShowPausedSection] = useState(false);

  const { antiBoredom, todayKey, recentlyEatenRecipeIds } = store;
  const weeklyPlanCount = antiBoredom.weeklyPlanRecipeIds.length;
  const favoritesCount = antiBoredom.favoriteRecipeIds.length;

  // Backward-compatible handoff if an initialRecipeId prop is ever passed
  useEffect(() => {
    if (!initialRecipeId) return;
    openRecipe(initialRecipeId);
    onClearInitialRecipe();
  }, [initialRecipeId, openRecipe, onClearInitialRecipe]);

  // Close cross-tab handoff from Shopping empty state ("Escolher receitas primeiro")
  useEffect(() => {
    if (weeklyPlannerRequestTick > 0) {
      setShowWeeklyPlanner(true);
      ackWeeklyPlannerRequest();
    }
  }, [weeklyPlannerRequestTick, ackWeeklyPlannerRequest]);

  // If user clears their weekly plan while viewing "Minha Semana", return smoothly to "Todas"
  useEffect(() => {
    if (activeMoment === 'week' && weeklyPlanCount === 0) {
      setActiveMoment('all');
    }
  }, [activeMoment, weeklyPlanCount]);

  const visibleMomentTabs = useMemo(
    () =>
      MOMENT_TABS.filter((tab) =>
        tab.id === 'week' ? weeklyPlanCount > 0 : true,
      ),
    [weeklyPlanCount],
  );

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

  const drawerFilterCount =
    (selectedEquipment !== null ? 1 : 0) + (maxMinutes !== null ? 1 : 0);

  // Editorial "Sugeridas para Hoje" (4–5 diverse fresh picks, no repetition, excludes snoozed)
  const suggestedToday = useMemo(() => {
    const eligible = RECIPES.filter((recipe) => {
      if (
        activeMoment !== 'all' &&
        !recipeMatchesMoment(
          recipe,
          activeMoment,
          antiBoredom.favoriteRecipeIds,
          antiBoredom.weeklyPlanRecipeIds,
        )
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
        if (result.length >= 5) break;
        if (!seenSlots.has(r.slot) && !seenProteins.has(r.proteinSource)) {
          result.push(r);
          seenSlots.add(r.slot);
          seenProteins.add(r.proteinSource);
        }
      }
      for (const r of eligible) {
        if (result.length >= 5) break;
        if (!result.some((item) => item.id === r.id)) {
          result.push(r);
        }
      }
      return result;
    }

    return eligible.slice(0, 5);
  }, [
    activeMoment,
    antiBoredom.favoriteRecipeIds,
    antiBoredom.weeklyPlanRecipeIds,
    antiBoredom.snoozedProteins,
    antiBoredom.snoozedRecipeIds,
    recentlyEatenRecipeIds,
    todayKey,
  ]);

  // Filtered catalog recipes split into fresh vs paused
  const { visibleRecipes, pausedFilteredRecipes } = useMemo(() => {
    const matching = RECIPES.filter((recipe) => {
      if (
        !recipeMatchesMoment(
          recipe,
          activeMoment,
          antiBoredom.favoriteRecipeIds,
          antiBoredom.weeklyPlanRecipeIds,
        )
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
    antiBoredom.weeklyPlanRecipeIds,
    antiBoredom.snoozedProteins,
    antiBoredom.snoozedRecipeIds,
    maxMinutes,
    recentlyEatenRecipeIds,
    searchQuery,
    selectedEquipment,
    todayKey,
  ]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 || drawerFilterCount > 0;

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedEquipment(null);
    setMaxMinutes(null);
  };

  const handleSurprisePick = (recipe: Recipe) => {
    openRecipe(recipe.id);
    showToast({
      message: `Sugestão sorteada: ${recipe.emoji} ${recipe.title}`,
      tone: 'info',
      durationMs: 2800,
    });
  };

  const showSuggestedCarousel =
    !hasActiveFilters &&
    activeMoment !== 'favorites' &&
    activeMoment !== 'week' &&
    suggestedToday.length > 0;

  return (
    <div className="px-4 pt-safe pb-6">
      {/* Compact 1-Line Editorial Header + >=40px Action Pills */}
      <header className="pt-1 flex items-center justify-between gap-2">
        <h1 className="text-[28px] font-bold tracking-[-0.03em] leading-[1.12] text-[var(--text)]">
          Receitas
        </h1>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowAntiBoredom((prev) => !prev)}
            aria-expanded={showAntiBoredom}
            aria-controls="anti-boredom-panel"
            aria-label="Abrir Modo Anti-Enjoamento"
            className={`nutre-press min-h-[40px] px-3 rounded-full inline-flex items-center gap-1.5 text-[12.5px] font-semibold transition-colors ${
              showAntiBoredom || activePausedCount > 0
                ? 'bg-[var(--amber-soft)] text-[var(--amber)]'
                : 'bg-[var(--surface-2)] text-[var(--text-secondary)]'
            }`}
          >
            <PauseCircle className="w-4 h-4 shrink-0" />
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
            className={`nutre-press min-h-[40px] px-3 rounded-full inline-flex items-center gap-1.5 text-[12.5px] font-semibold transition-colors ${
              weeklyPlanCount > 0
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'bg-[var(--surface-2)] text-[var(--text)]'
            }`}
          >
            <Calendar className="w-4 h-4 shrink-0" />
            <span className="font-rounded whitespace-nowrap">
              {weeklyPlanCount > 0 ? `${weeklyPlanCount} · Semana` : 'Semana'}
            </span>
          </button>
        </div>
      </header>

      {/* Search + Collapsible Filters Button (reclaims ~72px above the fold) */}
      <div className="mt-3 flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-[var(--muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar receita, ingrediente..."
            aria-label="Buscar receitas por nome, ingrediente ou equipamento"
            className="w-full h-[44px] rounded-[14px] bg-[var(--surface-2)] pl-10 pr-11 text-[15px] text-[var(--text)] placeholder:text-[var(--muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40 transition-shadow"
          />
          {searchQuery.length > 0 && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Limpar busca"
              className="w-10 h-10 flex items-center justify-center absolute right-0.5 top-1/2 -translate-y-1/2 nutre-press"
            >
              <span className="w-5 h-5 rounded-full bg-[var(--surface-3)] text-[var(--text-secondary)] flex items-center justify-center">
                <X className="w-3 h-3" />
              </span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowFilters((prev) => !prev)}
          aria-expanded={showFilters}
          aria-controls="recipe-filters-panel"
          aria-label="Filtrar por tempo e equipamento"
          className={`nutre-press relative h-[44px] min-w-[44px] px-3 rounded-[14px] inline-flex items-center justify-center gap-1.5 text-[13px] font-semibold shrink-0 transition-colors ${
            showFilters || drawerFilterCount > 0
              ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'bg-[var(--surface-2)] text-[var(--text-secondary)]'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4 shrink-0" />
          <span>Filtros</span>
          {drawerFilterCount > 0 && (
            <span
              aria-label={`${drawerFilterCount} filtro(s) ativo(s)`}
              className="font-rounded inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--accent-solid)] text-white text-[10.5px] font-bold leading-none"
            >
              {drawerFilterCount}
            </span>
          )}
        </button>
      </div>

      {/* Collapsible Time + Equipment Filter Drawer */}
      <Collapsible
        open={showFilters}
        id="recipe-filters-panel"
        role="region"
        ariaLabel="Filtros de tempo e equipamento"
      >
        <div className="pt-2.5">
          <div className="nutre-card-tonal p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                {([5, 10] as const).map((limit) => {
                  const active = maxMinutes === limit;
                  return (
                    <button
                      key={limit}
                      type="button"
                      onClick={() =>
                        setMaxMinutes((prev) => (prev === limit ? null : limit))
                      }
                      aria-pressed={active}
                      className={`nutre-press min-h-[40px] inline-flex items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-semibold font-rounded transition-colors ${
                        active
                          ? 'bg-[var(--water-soft)] text-[var(--water)]'
                          : 'bg-[var(--surface)] text-[var(--text-secondary)]'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      ≤ {limit} min
                    </button>
                  );
                })}
              </div>

              {drawerFilterCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedEquipment(null);
                    setMaxMinutes(null);
                  }}
                  className="nutre-press min-h-[40px] inline-flex items-center gap-1 rounded-full px-3 text-[12px] font-semibold bg-[var(--danger-soft)] text-[var(--danger)] shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                  Limpar
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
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
                    aria-pressed={active}
                    className={`nutre-press min-h-[40px] inline-flex items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium transition-colors ${
                      active
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                        : 'bg-[var(--surface)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <span className="text-[13px] leading-none">
                      {meta.emoji}
                    </span>
                    <span className="whitespace-nowrap">{meta.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </Collapsible>

      {/* Active Filter Chips Preview when Filter Drawer is collapsed */}
      {!showFilters && drawerFilterCount > 0 && (
        <div className="mt-2 flex items-center gap-1.5 flex-wrap">
          {maxMinutes !== null && (
            <button
              type="button"
              onClick={() => setMaxMinutes(null)}
              className="nutre-press min-h-[40px] inline-flex items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold font-rounded bg-[var(--water-soft)] text-[var(--water)]"
            >
              <Clock className="w-3.5 h-3.5" />
              ≤ {maxMinutes}m
              <X className="w-3.5 h-3.5 opacity-80" />
            </button>
          )}
          {selectedEquipment !== null && (
            <button
              type="button"
              onClick={() => setSelectedEquipment(null)}
              className="nutre-press min-h-[40px] inline-flex items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold bg-[var(--accent-soft)] text-[var(--accent)]"
            >
              <span>{EQUIPMENT_META[selectedEquipment].emoji}</span>
              <span>{EQUIPMENT_META[selectedEquipment].shortLabel}</span>
              <X className="w-3.5 h-3.5 opacity-80" />
            </button>
          )}
        </div>
      )}

      {/* Expandable Anti-Boredom Panel (wrapped in shared <Collapsible>) */}
      <AntiBoredomBar
        open={showAntiBoredom}
        store={store}
        activeMoment={activeMoment}
        onSurprisePick={handleSurprisePick}
      />

      {/* Sleek 1-line Moments Strip (includes 📅 Minha Semana when weekly plan has items) */}
      <div className="mt-3 -mx-4 px-4 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1.5 w-max py-0.5">
          {visibleMomentTabs.map((tab) => {
            const isActive = activeMoment === tab.id;
            const badgeCount =
              tab.id === 'week' && weeklyPlanCount > 0
                ? weeklyPlanCount
                : tab.id === 'favorites' && favoritesCount > 0
                  ? favoritesCount
                  : null;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveMoment(tab.id)}
                aria-pressed={isActive}
                className={`nutre-press min-h-[40px] inline-flex items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition-colors ${
                  isActive
                    ? 'bg-[var(--text)] text-[var(--bg)]'
                    : 'bg-[var(--surface-2)] text-[var(--text-secondary)]'
                }`}
              >
                <span className="text-[13px] leading-none">{tab.emoji}</span>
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

      {/* Editorial Carousel: Sugeridas para Hoje (4–5 lush banner cards, zero backdrop-filter) */}
      {showSuggestedCarousel && (
        <section className="mt-4 space-y-2.5">
          <div className="px-0.5">
            <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--text)] leading-tight">
              Sugeridas para Hoje
            </h2>
            <p className="text-[12px] text-[var(--muted)] leading-snug mt-0.5">
              {pausedProteinNames.length > 0
                ? `Sem repetição · pulando ${pausedProteinNames.join(', ')}`
                : 'Sem repetição · proteínas variadas'}
            </p>
          </div>

          <div className="-mx-4 px-4 overflow-x-auto no-scrollbar">
            <div className="flex gap-3 w-max pb-1 snap-x snap-mandatory">
              {suggestedToday.map((recipe) => {
                const isFav = antiBoredom.favoriteRecipeIds.includes(recipe.id);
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
                    onClick={() => openRecipe(recipe.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openRecipe(recipe.id);
                      }
                    }}
                    className="snap-start w-[264px] shrink-0 nutre-card overflow-hidden text-left nutre-press cursor-pointer flex flex-col"
                  >
                    <RecipeArtwork
                      recipe={recipe}
                      variant="carousel"
                      className="h-[140px]"
                      topLeftOverlay={
                        <span
                          className={`${CARD_PILL_CLASS} inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none`}
                        >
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
                            className={`nutre-press w-10 h-10 rounded-full flex items-center justify-center border transition-colors ${
                              inPlan
                                ? 'bg-[#0FB981] border-white/30 text-white'
                                : CARD_PILL_CLASS
                            }`}
                          >
                            {inPlan ? (
                              <CalendarCheck2 className="w-4 h-4 text-white" />
                            ) : (
                              <CalendarPlus className="w-4 h-4 text-white/90" />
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
                            className={`${CARD_PILL_CLASS} nutre-press w-10 h-10 rounded-full flex items-center justify-center`}
                          >
                            <Heart
                              className={`w-4 h-4 ${
                                isFav
                                  ? 'fill-rose-400 text-rose-400'
                                  : 'text-white/90'
                              }`}
                            />
                          </button>
                        </>
                      }
                      bottomOverlay={
                        <div className="pr-[86px]">
                          <span
                            className={`${CARD_PILL_CLASS} font-rounded inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-bold leading-none`}
                          >
                            <span
                              className="w-2 h-2 rounded-full bg-[#10D48E] shrink-0"
                              aria-hidden="true"
                            />
                            <span>{recipe.proteinGrams}g prot</span>
                            <span aria-hidden="true" className="opacity-60">
                              ·
                            </span>
                            <span className="font-semibold opacity-95">
                              {recipe.prepMinutes} min
                            </span>
                          </span>
                        </div>
                      }
                    />

                    <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                      <h3 className="text-[15px] font-bold tracking-[-0.02em] text-[var(--text)] leading-snug line-clamp-2">
                        {recipe.title}
                      </h3>

                      <div className="flex items-center justify-between gap-2 text-[12px] text-[var(--muted)]">
                        <span className="font-rounded font-semibold text-[var(--text-secondary)]">
                          {recipe.calories} kcal
                        </span>
                        {firstEq && (
                          <span className="truncate">
                            {firstEq.emoji} {firstEq.shortLabel}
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

      {/* Main Compact Editorial Catalog (cuts scroll height >50%) */}
      <section className="mt-5 space-y-2.5">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div className="flex items-baseline gap-2 min-w-0">
            <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--text)] truncate">
              {activeMoment === 'all'
                ? hasActiveFilters
                  ? 'Resultados'
                  : 'Catálogo Completo'
                : MOMENT_TABS.find((t) => t.id === activeMoment)?.label}
            </h2>
            <span className="font-rounded text-[12.5px] font-semibold text-[var(--muted)] shrink-0">
              {visibleRecipes.length}
            </span>
          </div>

          {activeMoment === 'week' && (
            <button
              type="button"
              onClick={() => setShowWeeklyPlanner(true)}
              className="nutre-press min-h-[40px] px-3 -mr-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[12.5px] font-semibold shrink-0"
            >
              Editar semana
            </button>
          )}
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
                    ? `${pausedFilteredRecipes.length} receita(s) combinam com a busca, mas estão pausadas no Anti-Enjoo.`
                    : 'Tente outro ingrediente, equipamento ou limpe os filtros.'}
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-1">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="nutre-press min-h-[44px] rounded-full bg-[var(--accent-solid)] px-5 text-[13.5px] font-semibold text-white"
                >
                  Limpar filtros
                </button>
              )}
              {activeMoment === 'favorites' && (
                <button
                  type="button"
                  onClick={() => setActiveMoment('all')}
                  className="nutre-press min-h-[44px] rounded-full bg-[var(--accent-solid)] px-5 text-[13.5px] font-semibold text-white"
                >
                  Explorar receitas
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="nutre-inset-group">
            {visibleRecipes.map((recipe, index) => (
              <m.div
                key={recipe.id}
                initial={
                  prefersReducedMotion ? false : { opacity: 0, y: 8 }
                }
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.22,
                  delay: staggerDelay(index, 0.03, 7),
                  ease: EASE.outQuint,
                }}
                className="nutre-inset-row"
              >
                <CompactRecipeRow
                  recipe={recipe}
                  isFavorite={antiBoredom.favoriteRecipeIds.includes(recipe.id)}
                  isInWeeklyPlan={antiBoredom.weeklyPlanRecipeIds.includes(
                    recipe.id,
                  )}
                  isRecent={recentlyEatenRecipeIds.includes(recipe.id)}
                  onOpen={() => openRecipe(recipe.id)}
                  onToggleFavorite={() => store.toggleFavoriteRecipe(recipe.id)}
                  onToggleWeeklyPlan={() =>
                    store.toggleWeeklyPlanRecipe(recipe.id)
                  }
                />
              </m.div>
            ))}
          </div>
        )}

        {/* Collapsible Paused Recipes Disclosure */}
        {pausedFilteredRecipes.length > 0 && (
          <div className="pt-2">
            <button
              type="button"
              onClick={() => setShowPausedSection((prev) => !prev)}
              aria-expanded={showPausedSection}
              className="nutre-card-tonal nutre-press w-full min-h-[46px] flex items-center justify-between gap-2 px-4 py-2.5 text-[13px] font-semibold text-[var(--text-secondary)]"
            >
              <span className="flex items-center gap-2 min-w-0">
                <PauseCircle className="w-4 h-4 text-[var(--amber)] shrink-0" />
                <span className="truncate">
                  {pausedFilteredRecipes.length}{' '}
                  {pausedFilteredRecipes.length === 1
                    ? 'receita pausada'
                    : 'receitas pausadas'}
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

            <Collapsible open={showPausedSection}>
              <div className="pt-2.5">
                <div className="nutre-inset-group opacity-75">
                  {pausedFilteredRecipes.map((recipe) => (
                    <div key={recipe.id} className="nutre-inset-row">
                      <CompactRecipeRow
                        recipe={recipe}
                        isFavorite={antiBoredom.favoriteRecipeIds.includes(
                          recipe.id,
                        )}
                        isInWeeklyPlan={antiBoredom.weeklyPlanRecipeIds.includes(
                          recipe.id,
                        )}
                        isRecent={recentlyEatenRecipeIds.includes(recipe.id)}
                        isPaused
                        onOpen={() => openRecipe(recipe.id)}
                        onToggleFavorite={() =>
                          store.toggleFavoriteRecipe(recipe.id)
                        }
                        onToggleWeeklyPlan={() =>
                          store.toggleWeeklyPlanRecipe(recipe.id)
                        }
                      />
                    </div>
                  ))}
                </div>
              </div>
            </Collapsible>
          </div>
        )}
      </section>

      {/* Weekly Planner -> Market Bottom Sheet (kept mounted for smooth exit) */}
      <WeeklyPlannerSheet
        open={showWeeklyPlanner}
        store={store}
        onClose={() => setShowWeeklyPlanner(false)}
      />
    </div>
  );
}

interface CompactRecipeRowProps {
  recipe: Recipe;
  isFavorite: boolean;
  isInWeeklyPlan: boolean;
  isRecent: boolean;
  isPaused?: boolean;
  onOpen: () => void;
  onToggleFavorite: () => void;
  onToggleWeeklyPlan: () => void;
}

function CompactRecipeRow({
  recipe,
  isFavorite,
  isInWeeklyPlan,
  isRecent,
  isPaused = false,
  onOpen,
  onToggleFavorite,
  onToggleWeeklyPlan,
}: CompactRecipeRowProps) {
  const firstEq = recipe.equipment[0]
    ? EQUIPMENT_META[recipe.equipment[0]]
    : null;

  return (
    <div className="flex items-center gap-1 pr-2">
      {/* Main Open-Recipe Row Trigger (thumb + 2-line title + crisp 3-token meta) */}
      <button
        type="button"
        onClick={onOpen}
        className="flex-1 min-w-0 flex items-center gap-3 pl-3 py-2.5 text-left active:bg-[var(--surface-2)]/60 transition-colors"
      >
        <RecipeArtwork
          recipe={recipe}
          variant="thumbnail"
          className="w-[72px] h-[72px] rounded-[16px] shrink-0"
        />

        <div className="flex-1 min-w-0">
          <h3 className="text-[14.5px] font-bold tracking-[-0.015em] text-[var(--text)] leading-snug line-clamp-2">
            {recipe.title}
          </h3>

          <div className="font-rounded flex flex-nowrap items-center gap-1 mt-1 text-[11.5px] text-[var(--muted)] overflow-hidden whitespace-nowrap">
            <span className="font-bold text-[var(--accent)] shrink-0">
              {recipe.proteinGrams}g prot
            </span>
            <span aria-hidden="true" className="shrink-0">
              ·
            </span>
            <span className="shrink-0">{recipe.prepMinutes} min</span>
            {firstEq && (
              <>
                <span aria-hidden="true" className="shrink-0">
                  ·
                </span>
                <span className="min-w-0 truncate font-sans">
                  {firstEq.shortLabel}
                </span>
              </>
            )}
          </div>

          {(isPaused || isRecent) && (
            <div className="mt-1 flex items-center gap-1.5">
              {isPaused && (
                <span className="text-[10.5px] font-semibold text-[var(--amber)]">
                  Pausada
                </span>
              )}
              {isRecent && !isPaused && (
                <span className="text-[10.5px] font-medium text-[var(--muted)]">
                  Comida recente
                </span>
              )}
            </div>
          )}
        </div>
      </button>

      {/* >=40px Favorite & Weekly Plan Controls */}
      <div className="flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          onClick={onToggleWeeklyPlan}
          aria-pressed={isInWeeklyPlan}
          aria-label={
            isInWeeklyPlan
              ? `Remover ${recipe.title} do plano semanal`
              : `Adicionar ${recipe.title} ao plano semanal`
          }
          className={`nutre-press w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
            isInWeeklyPlan
              ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'text-[var(--muted)] active:bg-[var(--surface-2)]'
          }`}
        >
          {isInWeeklyPlan ? (
            <CalendarCheck2 className="w-[18px] h-[18px]" />
          ) : (
            <CalendarPlus className="w-[18px] h-[18px]" />
          )}
        </button>

        <button
          type="button"
          onClick={onToggleFavorite}
          aria-pressed={isFavorite}
          aria-label={
            isFavorite
              ? `Remover ${recipe.title} dos favoritos`
              : `Favoritar ${recipe.title}`
          }
          className={`nutre-press w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
            isFavorite
              ? 'bg-rose-500/12 text-rose-400'
              : 'text-[var(--muted)] active:bg-[var(--surface-2)]'
          }`}
        >
          <Heart
            className={`w-[18px] h-[18px] ${
              isFavorite ? 'fill-rose-400 text-rose-400' : ''
            }`}
          />
        </button>
      </div>
    </div>
  );
}
