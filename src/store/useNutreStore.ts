import { useCallback, useEffect, useMemo, useState } from 'react';
import { DEFAULT_SUPPLEMENTS } from '../data/supplements';
import type {
  AntiBoredomState,
  DailyLog,
  LoggedMeal,
  ProteinSource,
  Recipe,
  ShoppingItem,
  SupermarketAisle,
  SupplementItem,
  UserProfile,
  WeightEntry,
} from '../types';
import {
  addDaysToDateKey,
  calculateProteinTargetGrams,
  calculateSupplementStreak,
  calculateWaterStreak,
  calculateWaterTargetMl,
  getLocalDateKey,
} from '../utils/calculations';

const STORAGE_KEY = 'nutre:v1:state';

export const DEFAULT_PROFILE: UserProfile = {
  name: 'Nathan',
  currentWeightKg: 78,
  goalWeightKg: 83,
  heightCm: 182,
  waterMlPerKg: 40,
  trainingDayWaterBonusMl: 500,
  proteinGramsPerKg: 2.0,
  caloriesTarget: 2563,
  wakeTime: '09:25',
  breakfastTime: '10:00',
  workoutStart: '11:30',
  workoutEnd: '13:30',
  lunchTime: '14:00',
  afternoonTime: '17:00',
  dinnerTime: '20:30',
  theme: 'dark',
};

const DEFAULT_WEIGHT_HISTORY: WeightEntry[] = [{ date: '2026-09-29', kg: 78 }];

const DEFAULT_ANTI_BOREDOM: AntiBoredomState = {
  snoozedRecipeIds: {},
  snoozedProteins: {},
  favoriteRecipeIds: [],
  weeklyPlanRecipeIds: [],
};

interface PersistedState {
  profile: UserProfile;
  logsByDate: Record<string, DailyLog>;
  supplements: SupplementItem[];
  shoppingList: ShoppingItem[];
  weightHistory: WeightEntry[];
  antiBoredom: AntiBoredomState;
}

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function createEmptyDailyLog(date: string, isTrainingDay = true): DailyLog {
  return {
    date,
    isTrainingDay,
    waterEntries: [],
    meals: [],
    takenSupplementIds: [],
  };
}

function createInitialState(): PersistedState {
  const todayKey = getLocalDateKey();
  return {
    profile: { ...DEFAULT_PROFILE },
    logsByDate: {
      [todayKey]: createEmptyDailyLog(todayKey, true),
    },
    supplements: DEFAULT_SUPPLEMENTS.map((item) => ({ ...item })),
    shoppingList: [],
    weightHistory: DEFAULT_WEIGHT_HISTORY.map((entry) => ({ ...entry })),
    antiBoredom: {
      snoozedRecipeIds: {},
      snoozedProteins: {},
      favoriteRecipeIds: [],
      weeklyPlanRecipeIds: [],
    },
  };
}

function pruneExpiredSnoozes(
  antiBoredom: AntiBoredomState,
  todayKey: string
): AntiBoredomState {
  const snoozedRecipeIds: Record<string, string> = {};
  for (const [id, until] of Object.entries(antiBoredom.snoozedRecipeIds || {})) {
    if (typeof until === 'string' && until > todayKey) {
      snoozedRecipeIds[id] = until;
    }
  }

  const snoozedProteins: Partial<Record<ProteinSource, string>> = {};
  for (const [protein, until] of Object.entries(antiBoredom.snoozedProteins || {})) {
    if (typeof until === 'string' && until > todayKey) {
      snoozedProteins[protein as ProteinSource] = until;
    }
  }

  return {
    snoozedRecipeIds,
    snoozedProteins,
    favoriteRecipeIds: Array.isArray(antiBoredom.favoriteRecipeIds)
      ? antiBoredom.favoriteRecipeIds
      : [],
    weeklyPlanRecipeIds: Array.isArray(antiBoredom.weeklyPlanRecipeIds)
      ? antiBoredom.weeklyPlanRecipeIds
      : [],
  };
}

function hydrateState(raw: unknown): PersistedState {
  const fallback = createInitialState();
  if (!raw || typeof raw !== 'object') return fallback;

  const obj = raw as Partial<PersistedState>;
  const todayKey = getLocalDateKey();

  const profile: UserProfile = {
    ...DEFAULT_PROFILE,
    ...(obj.profile && typeof obj.profile === 'object' ? obj.profile : {}),
  };

  const logsByDate: Record<string, DailyLog> =
    obj.logsByDate && typeof obj.logsByDate === 'object' ? { ...obj.logsByDate } : {};
  if (!logsByDate[todayKey]) {
    logsByDate[todayKey] = createEmptyDailyLog(todayKey, true);
  }

  const supplements: SupplementItem[] =
    Array.isArray(obj.supplements) && obj.supplements.length > 0
      ? obj.supplements
      : DEFAULT_SUPPLEMENTS.map((item) => ({ ...item }));

  const shoppingList: ShoppingItem[] = Array.isArray(obj.shoppingList)
    ? obj.shoppingList
    : [];

  const weightHistory: WeightEntry[] =
    Array.isArray(obj.weightHistory) && obj.weightHistory.length > 0
      ? obj.weightHistory
      : DEFAULT_WEIGHT_HISTORY.map((entry) => ({ ...entry }));

  const antiBoredom = pruneExpiredSnoozes(
    {
      ...DEFAULT_ANTI_BOREDOM,
      ...(obj.antiBoredom && typeof obj.antiBoredom === 'object' ? obj.antiBoredom : {}),
    },
    todayKey
  );

  return {
    profile,
    logsByDate,
    supplements,
    shoppingList,
    weightHistory,
    antiBoredom,
  };
}

function loadPersistedState(): PersistedState {
  if (typeof window === 'undefined') return createInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    return hydrateState(JSON.parse(raw));
  } catch {
    return createInitialState();
  }
}

function formatNumberPtBr(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(1).replace('.', ',');
}

function formatQuantity(quantity: number, unit: string): string {
  const num = formatNumberPtBr(quantity);
  return unit.trim() ? `${num} ${unit.trim()}` : num;
}

function parseSimpleQuantity(text: string): { quantity: number; unit: string } | null {
  const match = text.trim().match(/^(\d+(?:[.,]\d+)?)\s*(.*)$/);
  if (!match) return null;
  const parsed = Number(match[1].replace(',', '.'));
  if (!Number.isFinite(parsed)) return null;
  return { quantity: parsed, unit: match[2].trim() };
}

function mergeQuantityText(
  existingText: string,
  addQuantity: number,
  addUnit: string
): string {
  const parsed = parseSimpleQuantity(existingText);
  const normalizedAddUnit = addUnit.trim().toLowerCase();
  if (parsed && parsed.unit.toLowerCase() === normalizedAddUnit) {
    return formatQuantity(parsed.quantity + addQuantity, parsed.unit || addUnit);
  }
  const addition = formatQuantity(addQuantity, addUnit);
  if (!existingText.trim()) return addition;
  return `${existingText.trim()} + ${addition}`;
}

export function useNutreStore() {
  const [todayKey, setTodayKey] = useState<string>(() => getLocalDateKey());
  const [state, setState] = useState<PersistedState>(() => loadPersistedState());

  // Atualiza a data caso o usuário deixe o PWA aberto ao virar a meia-noite
  useEffect(() => {
    const syncDate = () => {
      const nextKey = getLocalDateKey();
      setTodayKey((prev) => (prev === nextKey ? prev : nextKey));
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') syncDate();
    };
    const interval = window.setInterval(syncDate, 60_000);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // Aplica tema (dark/light) e atualiza status bar / theme-color do iPhone
  useEffect(() => {
    const theme = state.profile.theme;
    document.documentElement.dataset.theme = theme;
    const meta = document.getElementById('theme-color-meta');
    if (meta) {
      meta.setAttribute('content', theme === 'light' ? '#F5F4F0' : '#090B0E');
    }
  }, [state.profile.theme]);

  // Persiste 100% local no localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignora erro de quota em modo privado extremo
    }
  }, [state]);

  const todayLog = useMemo<DailyLog>(
    () => state.logsByDate[todayKey] ?? createEmptyDailyLog(todayKey, true),
    [state.logsByDate, todayKey]
  );

  const activeAntiBoredom = useMemo(
    () => pruneExpiredSnoozes(state.antiBoredom, todayKey),
    [state.antiBoredom, todayKey]
  );

  const waterTargetMl = useMemo(
    () => calculateWaterTargetMl(state.profile, todayLog.isTrainingDay),
    [state.profile, todayLog.isTrainingDay]
  );

  const waterConsumedMl = useMemo(
    () => todayLog.waterEntries.reduce((sum, entry) => sum + entry.amountMl, 0),
    [todayLog.waterEntries]
  );

  const proteinTargetGrams = useMemo(
    () => calculateProteinTargetGrams(state.profile),
    [state.profile]
  );

  const supplementMacroBonuses = useMemo(() => {
    let protein = 0;
    let calories = 0;
    for (const sup of state.supplements) {
      if (todayLog.takenSupplementIds.includes(sup.id)) {
        protein += sup.proteinBonusGrams ?? 0;
        calories += sup.caloriesBonus ?? 0;
      }
    }
    return { protein, calories };
  }, [state.supplements, todayLog.takenSupplementIds]);

  const proteinConsumedGrams = useMemo(() => {
    const mealsProtein = todayLog.meals.reduce(
      (sum, meal) => sum + (meal.proteinGrams || 0),
      0
    );
    return Math.round(mealsProtein + supplementMacroBonuses.protein);
  }, [todayLog.meals, supplementMacroBonuses.protein]);

  const caloriesConsumed = useMemo(() => {
    const mealsCalories = todayLog.meals.reduce(
      (sum, meal) => sum + (meal.calories || 0),
      0
    );
    return Math.round(mealsCalories + supplementMacroBonuses.calories);
  }, [todayLog.meals, supplementMacroBonuses.calories]);

  const supplementStreakDays = useMemo(() => {
    const enabledIds = state.supplements.filter((s) => s.enabled).map((s) => s.id);
    return calculateSupplementStreak(state.logsByDate, enabledIds, todayKey);
  }, [state.logsByDate, state.supplements, todayKey]);

  const waterStreakDays = useMemo(
    () => calculateWaterStreak(state.logsByDate, state.profile, todayKey),
    [state.logsByDate, state.profile, todayKey]
  );

  // Receitas consumidas nos últimos 3 dias para evitar repetição
  const recentlyEatenRecipeIds = useMemo(() => {
    const ids = new Set<string>();
    for (let offset = 0; offset < 3; offset++) {
      const key = offset === 0 ? todayKey : addDaysToDateKey(todayKey, -offset);
      const log = state.logsByDate[key];
      if (!log) continue;
      for (const meal of log.meals) {
        if (meal.recipeId) ids.add(meal.recipeId);
      }
    }
    return Array.from(ids);
  }, [state.logsByDate, todayKey]);

  // Helper interno para atualizar o log de hoje
  const updateTodayLog = useCallback(
    (updater: (current: DailyLog) => DailyLog) => {
      setState((prev) => {
        const current = prev.logsByDate[todayKey] ?? createEmptyDailyLog(todayKey, true);
        return {
          ...prev,
          logsByDate: {
            ...prev.logsByDate,
            [todayKey]: updater(current),
          },
        };
      });
    },
    [todayKey]
  );

  // --- Hidratação ---
  const addWater = useCallback(
    (amountMl: number, label?: string) => {
      if (!Number.isFinite(amountMl) || amountMl <= 0) return;
      updateTodayLog((log) => ({
        ...log,
        waterEntries: [
          ...log.waterEntries,
          {
            id: createId('w'),
            timestamp: new Date().toISOString(),
            amountMl: Math.round(amountMl),
            label,
          },
        ],
      }));
    },
    [updateTodayLog]
  );

  const undoLastWater = useCallback(() => {
    updateTodayLog((log) => {
      if (log.waterEntries.length === 0) return log;
      return {
        ...log,
        waterEntries: log.waterEntries.slice(0, -1),
      };
    });
  }, [updateTodayLog]);

  const toggleTrainingDay = useCallback(() => {
    updateTodayLog((log) => ({
      ...log,
      isTrainingDay: !log.isTrainingDay,
    }));
  }, [updateTodayLog]);

  // --- Refeições ---
  const logMeal = useCallback(
    (
      meal: Omit<LoggedMeal, 'id' | 'timestamp'> & {
        id?: string;
        timestamp?: string;
      }
    ) => {
      const entry: LoggedMeal = {
        ...meal,
        id: meal.id ?? createId('m'),
        timestamp: meal.timestamp ?? new Date().toISOString(),
        proteinGrams: Math.round(meal.proteinGrams),
        calories: Math.round(meal.calories),
      };
      updateTodayLog((log) => ({
        ...log,
        meals: [...log.meals, entry],
      }));
    },
    [updateTodayLog]
  );

  const removeMeal = useCallback(
    (mealId: string) => {
      updateTodayLog((log) => ({
        ...log,
        meals: log.meals.filter((m) => m.id !== mealId),
      }));
    },
    [updateTodayLog]
  );

  // --- Suplementos ---
  const toggleSupplement = useCallback(
    (supplementId: string) => {
      setState((prev) => {
        const currentLog =
          prev.logsByDate[todayKey] ?? createEmptyDailyLog(todayKey, true);
        const alreadyTaken = currentLog.takenSupplementIds.includes(supplementId);

        const nextTaken = alreadyTaken
          ? currentLog.takenSupplementIds.filter((id) => id !== supplementId)
          : [...currentLog.takenSupplementIds, supplementId];

        const nextSupplements = prev.supplements.map((sup) => {
          if (sup.id !== supplementId || sup.stockRemaining === undefined) return sup;
          const delta = alreadyTaken ? 1 : -1;
          return {
            ...sup,
            stockRemaining: Math.max(0, sup.stockRemaining + delta),
          };
        });

        return {
          ...prev,
          supplements: nextSupplements,
          logsByDate: {
            ...prev.logsByDate,
            [todayKey]: {
              ...currentLog,
              takenSupplementIds: nextTaken,
            },
          },
        };
      });
    },
    [todayKey]
  );

  const addSupplement = useCallback(
    (item: Omit<SupplementItem, 'id'> & { id?: string }) => {
      const nextItem: SupplementItem = {
        ...item,
        id: item.id ?? createId('sup'),
      };
      setState((prev) => ({
        ...prev,
        supplements: [...prev.supplements, nextItem],
      }));
    },
    []
  );

  const updateSupplement = useCallback(
    (id: string, patch: Partial<Omit<SupplementItem, 'id'>>) => {
      setState((prev) => ({
        ...prev,
        supplements: prev.supplements.map((sup) =>
          sup.id === id ? { ...sup, ...patch } : sup
        ),
      }));
    },
    []
  );

  const deleteSupplement = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      supplements: prev.supplements.filter((sup) => sup.id !== id),
    }));
  }, []);

  const restockSupplement = useCallback((id: string, addUnits: number) => {
    if (!Number.isFinite(addUnits) || addUnits <= 0) return;
    setState((prev) => ({
      ...prev,
      supplements: prev.supplements.map((sup) =>
        sup.id === id
          ? {
              ...sup,
              stockRemaining: (sup.stockRemaining ?? 0) + Math.round(addUnits),
            }
          : sup
      ),
    }));
  }, []);

  // --- Perfil & Peso ---
  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        ...patch,
      },
    }));
  }, []);

  const logWeight = useCallback(
    (kg: number) => {
      if (!Number.isFinite(kg) || kg < 30 || kg > 250) return;
      const roundedKg = Math.round(kg * 10) / 10;
      setState((prev) => {
        const filtered = prev.weightHistory.filter((entry) => entry.date !== todayKey);
        const nextHistory = [...filtered, { date: todayKey, kg: roundedKg }].sort(
          (a, b) => a.date.localeCompare(b.date)
        );
        return {
          ...prev,
          profile: {
            ...prev.profile,
            currentWeightKg: roundedKg,
          },
          weightHistory: nextHistory,
        };
      });
    },
    [todayKey]
  );

  // --- Anti-Enjoamento & Plano Semanal ---
  const toggleFavoriteRecipe = useCallback((recipeId: string) => {
    setState((prev) => {
      const exists = prev.antiBoredom.favoriteRecipeIds.includes(recipeId);
      return {
        ...prev,
        antiBoredom: {
          ...prev.antiBoredom,
          favoriteRecipeIds: exists
            ? prev.antiBoredom.favoriteRecipeIds.filter((id) => id !== recipeId)
            : [...prev.antiBoredom.favoriteRecipeIds, recipeId],
        },
      };
    });
  }, []);

  const snoozeRecipe = useCallback(
    (recipeId: string, days = 7) => {
      const until = addDaysToDateKey(todayKey, Math.max(1, days));
      setState((prev) => ({
        ...prev,
        antiBoredom: {
          ...prev.antiBoredom,
          snoozedRecipeIds: {
            ...prev.antiBoredom.snoozedRecipeIds,
            [recipeId]: until,
          },
        },
      }));
    },
    [todayKey]
  );

  const unsnoozeRecipe = useCallback((recipeId: string) => {
    setState((prev) => {
      const next = { ...prev.antiBoredom.snoozedRecipeIds };
      delete next[recipeId];
      return {
        ...prev,
        antiBoredom: {
          ...prev.antiBoredom,
          snoozedRecipeIds: next,
        },
      };
    });
  }, []);

  const toggleSnoozeProtein = useCallback(
    (protein: ProteinSource, days = 7) => {
      setState((prev) => {
        const currentUntil = prev.antiBoredom.snoozedProteins[protein];
        const isCurrentlySnoozed = Boolean(currentUntil && currentUntil > todayKey);
        const nextProteins = { ...prev.antiBoredom.snoozedProteins };
        if (isCurrentlySnoozed) {
          delete nextProteins[protein];
        } else {
          nextProteins[protein] = addDaysToDateKey(todayKey, Math.max(1, days));
        }
        return {
          ...prev,
          antiBoredom: {
            ...prev.antiBoredom,
            snoozedProteins: nextProteins,
          },
        };
      });
    },
    [todayKey]
  );

  const toggleWeeklyPlanRecipe = useCallback((recipeId: string) => {
    setState((prev) => {
      const exists = prev.antiBoredom.weeklyPlanRecipeIds.includes(recipeId);
      return {
        ...prev,
        antiBoredom: {
          ...prev.antiBoredom,
          weeklyPlanRecipeIds: exists
            ? prev.antiBoredom.weeklyPlanRecipeIds.filter((id) => id !== recipeId)
            : [...prev.antiBoredom.weeklyPlanRecipeIds, recipeId],
        },
      };
    });
  }, []);

  const setWeeklyPlanRecipes = useCallback((recipeIds: string[]) => {
    const unique = Array.from(new Set(recipeIds));
    setState((prev) => ({
      ...prev,
      antiBoredom: {
        ...prev.antiBoredom,
        weeklyPlanRecipeIds: unique,
      },
    }));
  }, []);

  // --- Lista de Compras (Supermercado Brasileiro) ---
  const addRecipeIngredientsToShopping = useCallback((recipe: Recipe) => {
    setState((prev) => {
      const nextList = prev.shoppingList.map((item) => ({
        ...item,
        fromRecipes: item.fromRecipes ? [...item.fromRecipes] : undefined,
      }));

      for (const ing of recipe.ingredients) {
        const existingIndex = nextList.findIndex(
          (item) =>
            !item.checked &&
            ((item.ingredientId && item.ingredientId === ing.id) ||
              item.name.trim().toLowerCase() === ing.name.trim().toLowerCase())
        );

        if (existingIndex >= 0) {
          const existing = nextList[existingIndex];
          const nextRecipes = Array.from(
            new Set([...(existing.fromRecipes ?? []), recipe.title])
          );
          nextList[existingIndex] = {
            ...existing,
            ingredientId: existing.ingredientId ?? ing.id,
            quantityText: mergeQuantityText(
              existing.quantityText,
              ing.quantity,
              ing.unit
            ),
            fromRecipes: nextRecipes,
          };
        } else {
          nextList.push({
            id: createId('shop'),
            ingredientId: ing.id,
            name: ing.name,
            quantityText: formatQuantity(ing.quantity, ing.unit),
            aisle: ing.aisle,
            checked: false,
            fromRecipes: [recipe.title],
            manual: false,
          });
        }
      }

      return {
        ...prev,
        shoppingList: nextList,
      };
    });
  }, []);

  const generateShoppingFromWeeklyPlan = useCallback(
    (recipes: Recipe[], includeLowStockSupplements = true) => {
      let generatedCount = 0;

      setState((prev) => {
        const selectedIds = new Set(prev.antiBoredom.weeklyPlanRecipeIds);
        const plannedRecipes = recipes.filter((r) => selectedIds.has(r.id));

        const manualItems = prev.shoppingList.filter((item) => item.manual);

        // Agrupa ingredientes por (ingredientId + unit) para soma exata
        const bucketMap = new Map<
          string,
          {
            ingredientId: string;
            name: string;
            quantity: number;
            unit: string;
            aisle: SupermarketAisle;
            fromRecipes: Set<string>;
          }
        >();

        for (const recipe of plannedRecipes) {
          for (const ing of recipe.ingredients) {
            const unitKey = ing.unit.trim().toLowerCase();
            const key = `${ing.id}::${unitKey}`;
            const current = bucketMap.get(key);
            if (current) {
              current.quantity += ing.quantity;
              current.fromRecipes.add(recipe.title);
            } else {
              bucketMap.set(key, {
                ingredientId: ing.id,
                name: ing.name,
                quantity: ing.quantity,
                unit: ing.unit,
                aisle: ing.aisle,
                fromRecipes: new Set([recipe.title]),
              });
            }
          }
        }

        const generatedItems: ShoppingItem[] = Array.from(bucketMap.values()).map(
          (entry) => ({
            id: createId('shop'),
            ingredientId: entry.ingredientId,
            name: entry.name,
            quantityText: formatQuantity(entry.quantity, entry.unit),
            aisle: entry.aisle,
            checked: false,
            fromRecipes: Array.from(entry.fromRecipes),
            manual: false,
          })
        );

        if (includeLowStockSupplements) {
          for (const sup of prev.supplements) {
            if (
              sup.enabled &&
              sup.stockRemaining !== undefined &&
              sup.lowStockThreshold !== undefined &&
              sup.stockRemaining <= sup.lowStockThreshold
            ) {
              const alreadyInManual = manualItems.some(
                (i) => i.name.trim().toLowerCase() === sup.name.trim().toLowerCase()
              );
              if (!alreadyInManual) {
                generatedItems.push({
                  id: createId('shop'),
                  ingredientId: `sup_${sup.id}`,
                  name: sup.name,
                  quantityText: `Repor (restam ${sup.stockRemaining} ${sup.stockUnit ?? 'un'})`,
                  aisle: 'suplementos',
                  checked: false,
                  fromRecipes: ['Estoque baixo'],
                  manual: false,
                });
              }
            }
          }
        }

        generatedCount = generatedItems.length;

        return {
          ...prev,
          shoppingList: [...manualItems, ...generatedItems],
        };
      });

      return generatedCount;
    },
    []
  );

  const toggleShoppingItem = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      shoppingList: prev.shoppingList.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item
      ),
    }));
  }, []);

  const addManualShoppingItem = useCallback(
    (name: string, quantityText: string, aisle: SupermarketAisle) => {
      const cleanName = name.trim();
      if (!cleanName) return;
      const newItem: ShoppingItem = {
        id: createId('shop'),
        name: cleanName,
        quantityText: quantityText.trim() || '1 un',
        aisle,
        checked: false,
        manual: true,
      };
      setState((prev) => ({
        ...prev,
        shoppingList: [newItem, ...prev.shoppingList],
      }));
    },
    []
  );

  const removeShoppingItem = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      shoppingList: prev.shoppingList.filter((item) => item.id !== id),
    }));
  }, []);

  const clearCheckedShoppingItems = useCallback(() => {
    setState((prev) => ({
      ...prev,
      shoppingList: prev.shoppingList.filter((item) => !item.checked),
    }));
  }, []);

  const clearAllShoppingItems = useCallback(() => {
    setState((prev) => ({
      ...prev,
      shoppingList: [],
    }));
  }, []);

  // --- Backup JSON & Reset ---
  const exportBackupJson = useCallback(() => {
    const payload = {
      app: 'Nutre',
      version: 1,
      exportedAt: new Date().toISOString(),
      data: state,
    };
    return JSON.stringify(payload, null, 2);
  }, [state]);

  const importBackupJson = useCallback(
    (raw: string): { ok: boolean; error?: string } => {
      try {
        const parsed = JSON.parse(raw);
        const candidate =
          parsed && typeof parsed === 'object' && 'data' in parsed
            ? (parsed as { data: unknown }).data
            : parsed;

        if (!candidate || typeof candidate !== 'object' || !('profile' in candidate)) {
          return {
            ok: false,
            error: 'Arquivo JSON inválido: estrutura do Nutre não encontrada.',
          };
        }

        const nextState = hydrateState(candidate);
        setState(nextState);
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: 'Não foi possível ler o JSON. Verifique se o arquivo não está corrompido.',
        };
      }
    },
    []
  );

  const resetAllData = useCallback(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    setState(createInitialState());
  }, []);

  return {
    // Estado
    todayKey,
    profile: state.profile,
    todayLog,
    logsByDate: state.logsByDate,
    supplements: state.supplements,
    shoppingList: state.shoppingList,
    weightHistory: state.weightHistory,
    antiBoredom: activeAntiBoredom,

    // Derivados
    waterTargetMl,
    waterConsumedMl,
    proteinTargetGrams,
    proteinConsumedGrams,
    caloriesConsumed,
    supplementStreakDays,
    waterStreakDays,
    recentlyEatenRecipeIds,

    // Actions
    addWater,
    undoLastWater,
    toggleTrainingDay,
    logMeal,
    removeMeal,
    toggleSupplement,
    addSupplement,
    updateSupplement,
    deleteSupplement,
    restockSupplement,
    updateProfile,
    logWeight,
    toggleFavoriteRecipe,
    snoozeRecipe,
    unsnoozeRecipe,
    toggleSnoozeProtein,
    toggleWeeklyPlanRecipe,
    setWeeklyPlanRecipes,
    addRecipeIngredientsToShopping,
    generateShoppingFromWeeklyPlan,
    toggleShoppingItem,
    addManualShoppingItem,
    removeShoppingItem,
    clearCheckedShoppingItems,
    clearAllShoppingItems,
    exportBackupJson,
    importBackupJson,
    resetAllData,
  };
}

export type NutreStore = ReturnType<typeof useNutreStore>;
