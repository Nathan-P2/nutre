import { useCallback, useMemo, useState } from 'react';
import { ChefHat, Home, Pill, ShoppingCart, User } from 'lucide-react';
import type { AppTab } from './types';
import { useNutreStore } from './store/useNutreStore';
import { TodayView } from './components/today/TodayView';
import { RecipesView } from './components/recipes/RecipesView';
import { ShoppingView } from './components/shopping/ShoppingView';
import { SupplementsView } from './components/supplements/SupplementsView';
import { ProfileView } from './components/profile/ProfileView';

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

export default function App() {
  const store = useNutreStore();
  const [activeTab, setActiveTab] = useState<AppTab>('today');
  const [selectedRecipeId, setSelectedRecipeId] = useState<string | null>(null);

  const handleNavigateTab = useCallback((tab: AppTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const handleOpenRecipe = useCallback((recipeId: string) => {
    setSelectedRecipeId(recipeId);
    setActiveTab('recipes');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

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
      <div className="relative mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col">
        <main className="flex-1 pb-tabbar">
          {activeTab === 'today' && (
            <TodayView
              store={store}
              onNavigateTab={handleNavigateTab}
              onOpenRecipe={handleOpenRecipe}
            />
          )}
          {activeTab === 'recipes' && (
            <RecipesView
              store={store}
              initialRecipeId={selectedRecipeId}
              onClearInitialRecipe={() => setSelectedRecipeId(null)}
            />
          )}
          {activeTab === 'shopping' && (
            <ShoppingView store={store} onNavigateTab={handleNavigateTab} />
          )}
          {activeTab === 'supplements' && <SupplementsView store={store} />}
          {activeTab === 'profile' && <ProfileView store={store} />}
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
          <div className="pointer-events-auto nutre-glass-bar grid grid-cols-5 items-center gap-0.5 p-1.5">
            {TABS.map(({ id, label, Icon }) => {
              const isActive = activeTab === id;

              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleNavigateTab(id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`nutre-press relative flex flex-col items-center justify-center gap-0.5 rounded-full py-1.5 transition-colors duration-200 ${
                    isActive
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'text-[var(--muted)]'
                  }`}
                >
                  <span className="relative flex h-5 w-5 items-center justify-center">
                    <Icon
                      className="h-[20px] w-[20px]"
                      strokeWidth={isActive ? 2.3 : 1.8}
                    />
                    {id === 'supplements' && pendingSupplementsCount > 0 && (
                      <span
                        aria-label={`${pendingSupplementsCount} suplementos pendentes hoje`}
                        className="absolute -top-0.5 -right-1 h-2 w-2 rounded-full bg-[var(--amber)] ring-2 ring-[var(--surface)]"
                      />
                    )}
                    {id === 'shopping' && pendingShoppingCount > 0 && (
                      <span
                        aria-label={`${pendingShoppingCount} itens pendentes no mercado`}
                        className="font-rounded absolute -top-1.5 -right-2.5 flex h-[16px] min-w-[16px] items-center justify-center rounded-full bg-[var(--surface-3)] px-1 text-[9.5px] font-bold leading-none text-[var(--text)] shadow-xs"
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
    </div>
  );
}
