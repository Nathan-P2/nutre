import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { RECIPES } from '../../data/recipes';
import type { AppTab } from '../../types';
import type { NutreStore } from '../../store/useNutreStore';
import { useNutreUI } from '../ui';
import { HydrationCard, HydrationMicroBar } from './HydrationCard';
import { MacroDetailDrawer, MacroRingsCard } from './MacroRingsCard';
import { MomsLunchSheet } from './MomsLunchSheet';
import { NowRoutineCard } from './NowRoutineCard';
import { QuickMealSheet } from './QuickMealSheet';
import { RoutineTimeline } from './RoutineTimeline';
import { SosSnackSheet } from './SosSnackSheet';
import { SupplementsStrip } from './SupplementsStrip';
import { WeekStrip } from './WeekStrip';
import {
  formatShortDatePtBr,
  getCurrentMinutes,
  getGreeting,
  pickDailyRecipe,
} from './todayHelpers';

export function TodayView({
  store,
  onNavigateTab,
  onOpenRecipe,
}: {
  store: NutreStore;
  onNavigateTab: (tab: AppTab) => void;
  onOpenRecipe: (recipeId: string) => void;
}) {
  const { openRecipe: openRecipeOverlay } = useNutreUI();

  const [now, setNow] = useState<Date>(() => new Date());
  const [selectedDateKey, setSelectedDateKey] = useState<string>(
    () => store.todayKey,
  );
  const [macroExpanded, setMacroExpanded] = useState(false);
  const [checkpointsExpanded, setCheckpointsExpanded] = useState(false);

  const [breakfastCycle, setBreakfastCycle] = useState(0);
  const [afternoonCycle, setAfternoonCycle] = useState(0);
  const [dinnerCycle, setDinnerCycle] = useState(0);

  const [momsLunchOpen, setMomsLunchOpen] = useState(false);
  const [sosSnackOpen, setSosSnackOpen] = useState(false);
  const [quickMealOpen, setQuickMealOpen] = useState(false);

  // Sync selectedDateKey if the day rolls over past midnight
  const prevTodayKeyRef = useRef(store.todayKey);
  useEffect(() => {
    if (prevTodayKeyRef.current !== store.todayKey) {
      if (selectedDateKey === prevTodayKeyRef.current) {
        setSelectedDateKey(store.todayKey);
      }
      prevTodayKeyRef.current = store.todayKey;
    }
  }, [store.todayKey, selectedDateKey]);

  // Keep clock fresh every minute and on app resume
  useEffect(() => {
    const refreshNow = () => setNow(new Date());
    const interval = window.setInterval(refreshNow, 60_000);
    const onVis = () => {
      if (document.visibilityState === 'visible') refreshNow();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  // Open any recipe directly over Hoje via global overlay (zero tab stranding)
  const handleOpenRecipe = (recipeId: string) => {
    openRecipeOverlay(recipeId);
    if (!openRecipeOverlay) {
      onOpenRecipe(recipeId);
    }
  };

  // Shared daily anti-boredom recipe picks (synced between NowRoutineCard & RoutineTimeline)
  const { antiBoredom, recentlyEatenRecipeIds, todayKey } = store;

  const breakfastPick = useMemo(
    () =>
      pickDailyRecipe(
        RECIPES,
        (r) =>
          r.zeroHungerFriendly &&
          (r.slot === 'breakfast' ||
            Boolean(r.secondarySlots?.includes('breakfast'))),
        antiBoredom,
        recentlyEatenRecipeIds,
        todayKey,
        breakfastCycle,
      ),
    [antiBoredom, recentlyEatenRecipeIds, todayKey, breakfastCycle],
  );

  const afternoonPick = useMemo(
    () =>
      pickDailyRecipe(
        RECIPES,
        (r) =>
          r.slot === 'afternoon' ||
          Boolean(r.secondarySlots?.includes('afternoon')),
        antiBoredom,
        recentlyEatenRecipeIds,
        todayKey,
        afternoonCycle,
      ),
    [antiBoredom, recentlyEatenRecipeIds, todayKey, afternoonCycle],
  );

  const dinnerPick = useMemo(
    () =>
      pickDailyRecipe(
        RECIPES,
        (r) => r.fastFoodCravingKiller && r.slot === 'dinner',
        antiBoredom,
        recentlyEatenRecipeIds,
        todayKey,
        dinnerCycle,
      ),
    [antiBoredom, recentlyEatenRecipeIds, todayKey, dinnerCycle],
  );

  const nowMinutes = getCurrentMinutes(now);
  const greeting = getGreeting(now, store.profile);
  const dateLabel = formatShortDatePtBr(now);
  const firstName = store.profile.name.trim().split(/\s+/)[0] || 'Nathan';
  const weightFormatted = store.profile.currentWeightKg.toLocaleString('pt-BR', {
    maximumFractionDigits: 1,
  });

  return (
    <div className="pt-safe px-4 pb-6 space-y-3">
      {/* 1. Compact Editorial iOS Header */}
      <header className="flex items-center justify-between gap-3 pt-0.5">
        <div className="min-w-0">
          <p className="text-[12px] font-medium text-[var(--muted)] leading-tight">
            {dateLabel}
          </p>
          <h1 className="text-[24px] font-bold tracking-[-0.03em] text-[var(--text)] leading-[1.15] mt-0.5 truncate">
            {greeting}, {firstName}
          </h1>
        </div>

        {/* Clean Tonal Weight Pill -> Profile */}
        <button
          type="button"
          onClick={() => onNavigateTab('profile')}
          aria-label={`Peso atual ${weightFormatted} kg, meta ${store.profile.goalWeightKg} kg. Abrir Perfil`}
          className="nutre-card-tonal nutre-press min-h-[42px] px-3.5 rounded-full flex items-center gap-1.5 shrink-0"
        >
          <span className="font-rounded nutre-tabular text-[13.5px] font-bold text-[var(--text)]">
            {weightFormatted} kg
          </span>
          <span className="font-rounded nutre-tabular text-[11px] font-medium text-[var(--muted)]">
            → {store.profile.goalWeightKg}
          </span>
          <ChevronRight className="w-3.5 h-3.5 text-[var(--muted)] -mr-0.5 shrink-0" />
        </button>
      </header>

      {/* 2. Interactive 7-Day Consistency Week Strip */}
      <WeekStrip
        store={store}
        selectedDateKey={selectedDateKey}
        onSelectDateKey={setSelectedDateKey}
      />

      {/* 3. Unified 2-Column Bento Hero (Protein Ring + Living GPU Hydration) */}
      <div>
        <div className="grid grid-cols-2 gap-3">
          <MacroRingsCard
            store={store}
            isExpanded={macroExpanded}
            onToggleExpand={() => setMacroExpanded((v) => !v)}
          />
          <HydrationCard store={store} now={now} />
        </div>

        {/* Progressive Disclosure: Macro Breakdown, Coaching Tip & Quick Meal Entry */}
        <MacroDetailDrawer
          open={macroExpanded}
          store={store}
          nowMinutes={nowMinutes}
          onOpenQuickMeal={() => setQuickMealOpen(true)}
        />

        {/* 4. Accessible Collapsible Hydration Checkpoints Bar */}
        <div className="mt-2">
          <HydrationMicroBar
            store={store}
            now={now}
            isExpanded={checkpointsExpanded}
            onToggleExpand={() => setCheckpointsExpanded((v) => !v)}
          />
        </div>
      </div>

      {/* 5. Contextual Hero Card: "Agora" */}
      <NowRoutineCard
        store={store}
        nowMinutes={nowMinutes}
        breakfastRecipe={breakfastPick.recipe}
        breakfastOptionsCount={breakfastPick.totalOptions}
        onCycleBreakfast={() => setBreakfastCycle((c) => c + 1)}
        afternoonRecipe={afternoonPick.recipe}
        afternoonOptionsCount={afternoonPick.totalOptions}
        onCycleAfternoon={() => setAfternoonCycle((c) => c + 1)}
        dinnerRecipe={dinnerPick.recipe}
        dinnerOptionsCount={dinnerPick.totalOptions}
        onCycleDinner={() => setDinnerCycle((c) => c + 1)}
        onOpenRecipe={handleOpenRecipe}
        onOpenMomsLunch={() => setMomsLunchOpen(true)}
        onOpenSosSnack={() => setSosSnackOpen(true)}
      />

      {/* 6. Visible 2-Row Supplements Chips + 1-Tap Batch Action */}
      <div className="pt-0.5">
        <SupplementsStrip
          store={store}
          nowMinutes={nowMinutes}
          onNavigateTab={onNavigateTab}
        />
      </div>

      {/* 7. Quiet Collapsible Routine Roadmap + Logged Meals Today */}
      <div className="pt-0.5">
        <RoutineTimeline
          store={store}
          nowMinutes={nowMinutes}
          breakfastRecipe={breakfastPick.recipe}
          afternoonRecipe={afternoonPick.recipe}
          dinnerRecipe={dinnerPick.recipe}
          onOpenRecipe={handleOpenRecipe}
          onOpenMomsLunch={() => setMomsLunchOpen(true)}
          onOpenSosSnack={() => setSosSnackOpen(true)}
          onOpenQuickMeal={() => setQuickMealOpen(true)}
        />
      </div>

      {/* Bottom Sheets (Shared drag-to-dismiss + AnimatePresence + iOS scroll-lock) */}
      <MomsLunchSheet
        open={momsLunchOpen}
        onClose={() => setMomsLunchOpen(false)}
        store={store}
      />

      <SosSnackSheet
        open={sosSnackOpen}
        onClose={() => setSosSnackOpen(false)}
        store={store}
        onOpenRecipe={handleOpenRecipe}
      />

      <QuickMealSheet
        open={quickMealOpen}
        onClose={() => setQuickMealOpen(false)}
        store={store}
      />
    </div>
  );
}
