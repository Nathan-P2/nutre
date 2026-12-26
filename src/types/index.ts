export type AppTab = 'today' | 'recipes' | 'shopping' | 'supplements' | 'profile';
export type TabId = AppTab;
export type MealSlot = 'breakfast' | 'lunch' | 'afternoon' | 'dinner' | 'sos';
export type Equipment =
  | 'sanduicheira'
  | 'frigideira'
  | 'liquidificador'
  | 'mixer'
  | 'fogao'
  | 'microondas'
  | 'sem-fogo';
export type TextureVibe =
  | 'bebivel'
  | 'cremoso'
  | 'crocante'
  | 'lanche'
  | 'doce'
  | 'salgado';
export type ProteinSource =
  | 'whey'
  | 'ovo'
  | 'frango'
  | 'carne'
  | 'atum'
  | 'laticinio'
  | 'misto';
export type SupermarketAisle =
  | 'acougue_frios'
  | 'laticinios_ovos'
  | 'hortifruti'
  | 'padaria_wraps'
  | 'mercearia_graos'
  | 'suplementos';

export interface RecipeIngredient {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  aisle: SupermarketAisle;
  note?: string;
}

export interface Recipe {
  id: string;
  title: string;
  subtitle: string;
  slot: MealSlot;
  secondarySlots?: MealSlot[];
  prepMinutes: number;
  proteinGrams: number;
  calories: number;
  carbsGrams: number;
  fatGrams: number;
  equipment: Equipment[];
  vibes: TextureVibe[];
  proteinSource: ProteinSource;
  zeroHungerFriendly: boolean;
  fastFoodCravingKiller: boolean;
  antiBoredomTip: string;
  emoji: string;
  accentColor: string;
  ingredients: RecipeIngredient[];
  steps: string[];
  substitutions?: string[];
}

export interface SupplementItem {
  id: string;
  name: string;
  dose: string;
  scheduledTime: string;
  slotLabel: string;
  reason: string;
  proteinBonusGrams?: number;
  caloriesBonus?: number;
  stockRemaining?: number;
  stockUnit?: string;
  lowStockThreshold?: number;
  enabled: boolean;
  color: string;
}

export interface MomsLunchOption {
  id: string;
  label: string;
  emoji: string;
  proteinSource: ProteinSource;
  baseProteinGrams: number;
  baseCalories: number;
  baseCarbsGrams: number;
  baseFatGrams: number;
  description: string;
}

export interface LoggedMeal {
  id: string;
  timestamp: string;
  slot: MealSlot;
  title: string;
  proteinGrams: number;
  calories: number;
  carbsGrams?: number;
  fatGrams?: number;
  recipeId?: string;
  proteinSource?: ProteinSource;
  isMomsLunch?: boolean;
  isQuickLog?: boolean;
  /** True when this meal already includes the afternoon scoop of whey protein */
  includesWheySupplement?: boolean;
  /** True when logging this meal automatically checked off the whey supplement */
  autoMarkedWhey?: boolean;
}

export interface WaterEntry {
  id: string;
  timestamp: string;
  amountMl: number;
  label?: string;
}

export interface WeightEntry {
  date: string;
  kg: number;
}

export interface ShoppingItem {
  id: string;
  ingredientId?: string;
  name: string;
  quantityText: string;
  aisle: SupermarketAisle;
  checked: boolean;
  fromRecipes?: string[];
  manual?: boolean;
}

export interface UserProfile {
  name: string;
  currentWeightKg: number;
  goalWeightKg: number;
  heightCm: number;
  waterMlPerKg: number;
  trainingDayWaterBonusMl: number;
  proteinGramsPerKg: number;
  caloriesTarget: number;
  wakeTime: string;
  breakfastTime: string;
  workoutStart: string;
  workoutEnd: string;
  lunchTime: string;
  afternoonTime: string;
  dinnerTime: string;
  theme: 'dark' | 'light';
}

export interface DailyLog {
  date: string;
  isTrainingDay: boolean;
  waterEntries: WaterEntry[];
  meals: LoggedMeal[];
  takenSupplementIds: string[];
}

export interface AntiBoredomState {
  snoozedRecipeIds: Record<string, string>;
  snoozedProteins: Partial<Record<ProteinSource, string>>;
  favoriteRecipeIds: string[];
  weeklyPlanRecipeIds: string[];
}
