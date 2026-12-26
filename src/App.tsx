import { Suspense, lazy, useCallback, useEffect, useMemo, useRef } from 'react';
import { ChefHat, Home, Pill, ShoppingCart, User } from 'lucide-react';
import {
  AnimatePresence,
  LazyMotion,
  MotionConfig,
  m,
  useReducedMotion,
} from 'motion/react';
import { RECIPES } from './data/recipes';
import type { AppTab, Recipe } from './types';
import { useNutreStore, type NutreStore } from './store/useNutreStore';
import { TodayView } from './components/today/TodayView';
import {
  EASE,
  FloatingToast,
  NutreUIProvider,
  SPRINGS,
  TIMINGS,
  useNutreUI,
} from './components/ui';

const loadMotionFeatures = () =>
  import('./components/ui/motionFeatures').then((mod) => mod.default);

const RecipesView = lazy(() =>
  import('./components/recipes/RecipesView').then((mod) => ({
    default: mod.RecipesView,
  }))
);
const RecipeDetailSheet = lazy(() =>
  import('./components/recipes/RecipeDetailSheet').then((mod) => ({
    default: mod.RecipeDetailSheet,
  }))
);
const ShoppingView = lazy(() =>
  import('./components/shopping/ShoppingView').then((mod) => ({
    default: mod.ShoppingView,
  }))
);
const SupplementsView = lazy(() =>
  import('./components/supplements/SupplementsView').then((mod) => ({
    default: mod.SupplementsView,
  }))
);
const ProfileView = lazy(() =>
  import('./components/profile/ProfileView').then((mod) => ({
    default: mod.ProfileView,
  }))
);

interface TabConfig {
  id: AppTab;
  label: string;
  Icon: typeof Home;
}

const TABS: TabConfig[] = [
  { id: 'today', label: 'Hoje', Icon: Home },
  { id: 'recipes', label: 'Receitas', Icon: ChefHat },
  { id: 'shopping', label: 'Mercado', Icon: ShoppingCart },
  { id: 'supplements', label: 'Suplem.', Icon: Pill },
  { id: 'profile', label: 'Perfil', Icon: User },
];

function GlobalRecipeOverlay({
  recipe,
  store,
  onClose,
}: {
  recipe: Recipe;
  store: NutreStore;
  onClose: () => void;
}) {
  const { registerSheetOpen } = useNutreUI();

  useEffect(() => {
    return registerSheetOpen();
  }, [registerSheetOpen]);

  return (
    <div className="relative z-[60]">
      <Suspense fallback={null}>
        <RecipeDetailSheet recipe={recipe} store={store} onClose={onClose} />
      </Suspense>
    </div>
  );
}

function NutreAppShell() {
  const store = useNutreStore();
  const {
    activeTab,
    toast,
    dismissToast,
    navigateTab,
    globalRecipeId,
    openRecipe,
    closeRecipe,
    activeSheetCount,
  } = useNutreUI();

  const prefersReducedMotion = useReducedMotion();
  const appShellRef = useRef<HTMLDivElement | null>(null);

  // Warm secondary tab chunks quietly after initial paint so tab switching is instant
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void import('./components/recipes/RecipesView');
      void import('./components/recipes/RecipeDetailSheet');
      void import('./components/shopping/ShoppingView');
      void import('./components/supplements/SupplementsView');
      void import('./components/profile/ProfileView');
    }, 500);
    return () => window.clearTimeout(timer);
  }, []);

  // Apply inert to #app-shell while any BottomSheet or global modal is open
  // so iOS Safari standalone PWA cannot bleed ghost taps through backdrops.
  useEffect(() => {
    const el = appShellRef.current;
    if (!el) return;
    if (activeSheetCount > 0) {
      el.setAttribute('inert', '');
    } else {
      el.removeAttribute('inert');
    }
  }, [activeSheetCount]);

  const handleClearInitialRecipe = useCallback(() => {
    // Kept for backward compatibility with RecipesView props
  }, []);

  const globalRecipe = useMemo(
    () =>
      globalRecipeId
        ? RECIPES.find((r) => r.id === globalRecipeId) ?? null
        : null,
    [globalRecipeId]
  );

  const pendingShoppingCount = useMemo(
    () => store.shoppingList.filter((item) => !item.checked).length,
    [store.shoppingList]
  );

  const pendingSupplementsCount = useMemo(
    () =>
      store.supplements.filter(
        (sup) => sup.enabled && !store.todayLog.takenSupplementIds.includes(sup.id)
      ).length,
    [store.supplements, store.todayLog.takenSupplementIds]
  );

  return (
    <div className="min-h-[100dvh] w-full bg-[var(--bg)] text-[var(--text)]">
      <div
        id="app-shell"
        ref={appShellRef}
        className="relative mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col"
      >
        <main className="flex-1 pb-tabbar">
          <AnimatePresence mode="wait" initial={false}>
            <m.div
              key={activeTab}
              initial={
                prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 5 }
              }
              animate={
                prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }
              }
              exit={
                prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -3 }
              }
              transition={{
                duration: prefersReducedMotion ? 0.12 : TIMINGS.tabSwitch,
                ease: EASE.outQuint,
              }}
            >
              {activeTab === 'today' && (
                <TodayView
                  store={store}
                  onNavigateTab={navigateTab}
                  onOpenRecipe={openRecipe}
                />
              )}
              {activeTab !== 'today' && (
                <Suspense fallback={<div className="min-h-[60dvh]" />}>
                  {activeTab === 'recipes' && (
                    <RecipesView
                      store={store}
                      initialRecipeId={null}
                      onClearInitialRecipe={handleClearInitialRecipe}
                    />
                  )}
                  {activeTab === 'shopping' && (
                    <ShoppingView store={store} onNavigateTab={navigateTab} />
                  )}
                  {activeTab === 'supplements' && (
                    <SupplementsView store={store} />
                  )}
                  {activeTab === 'profile' && <ProfileView store={store} />}
                </Suspense>
              )}
            </m.div>
          </AnimatePresence>
        </main>

        {/* Fade scrim inferior suave para o conteúdo deslizar sob a cápsula Liquid Glass */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed bottom-0 left-0 right-0 z-30 mx-auto h-24 w-full max-w-[430px]"
          style={{
            background:
              'linear-gradient(to top, var(--bg) 0%, color-mix(in srgb, var(--bg) 84%, transparent) 44%, transparent 100%)',
          }}
        />

        {/* Floating iOS 26 Liquid Glass Tab Bar */}
        <nav
          aria-label="Navegação principal"
          className="pointer-events-none fixed bottom-0 left-0 right-0 z-40 mx-auto w-full max-w-[430px] px-3.5 pb-[max(env(safe-area-inset-bottom),10px)]"
        >
          <div className="pointer-events-auto nutre-glass-nav grid grid-cols-5 items-center gap-0.5 p-1.5">
            {TABS.map(({ id, label, Icon }) => {
              const isActive = activeTab === id;

              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => navigateTab(id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`nutre-press relative z-10 flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-full py-1 transition-colors duration-150 ${
                    isActive ? 'text-[var(--accent)]' : 'text-[var(--muted)]'
                  }`}
                >
                  {isActive && (
                    <m.span
                      layoutId="active-tab-pill"
                      transition={SPRINGS.tabMorph}
                      aria-hidden="true"
                      className="absolute inset-0 -z-10 rounded-full bg-[var(--accent-soft)]"
                    />
                  )}

                  <span className="relative flex h-5 w-5 items-center justify-center">
                    <m.span
                      animate={
                        prefersReducedMotion
                          ? undefined
                          : { scale: isActive ? 1.05 : 1 }
                      }
                      transition={SPRINGS.snappy}
                      className="flex items-center justify-center"
                    >
                      <Icon
                        className="h-[20px] w-[20px]"
                        strokeWidth={isActive ? 2.3 : 1.8}
                      />
                    </m.span>

                    {id === 'supplements' && pendingSupplementsCount > 0 && (
                      <span
                        aria-label={`${pendingSupplementsCount} suplementos pendentes hoje`}
                        className="absolute -top-0.5 -right-1 h-2 w-2 rounded-full bg-[var(--amber)] ring-2 ring-[var(--surface)]"
                      />
                    )}
                    {id === 'shopping' && pendingShoppingCount > 0 && (
                      <span
                        aria-label={`${pendingShoppingCount} itens pendentes no mercado`}
                        className="font-rounded nutre-tabular absolute -top-1.5 -right-2.5 flex h-[16px] min-w-[16px] items-center justify-center rounded-full bg-[var(--surface-3)] px-1 text-[9.5px] font-bold leading-none text-[var(--text)] shadow-xs"
                      >
                        {pendingShoppingCount > 99 ? '99+' : pendingShoppingCount}
                      </span>
                    )}
                  </span>

                  <span
                    className={`text-[10px] leading-tight tracking-tight ${
                      isActive ? 'font-semibold' : 'font-medium'
                    }`}
                  >
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Global RecipeDetailSheet overlay above ANY active tab (fixes stranded-tab bug) */}
      {globalRecipe && (
        <GlobalRecipeOverlay
          recipe={globalRecipe}
          store={store}
          onClose={closeRecipe}
        />
      )}

      {/* Global Sonner-style Floating Liquid Glass Toast above Tab Bar & Sheets */}
      <FloatingToast toast={toast} onDismiss={dismissToast} />
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={loadMotionFeatures} strict>
        <NutreUIProvider>
          <NutreAppShell />
        </NutreUIProvider>
      </LazyMotion>
    </MotionConfig>
  );
}
