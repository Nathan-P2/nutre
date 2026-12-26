import type {
  Equipment,
  MealSlot,
  ProteinSource,
  Recipe,
  TextureVibe,
} from '../../types';
import { formatNumberPtBr, pluralizeUnitPtBr } from '../../utils/calculations';

export type MomentTab =
  | 'all'
  | 'week'
  | 'breakfast'
  | 'afternoon'
  | 'dinner'
  | 'sos'
  | 'favorites';

export const MOMENT_TABS: Array<{
  id: MomentTab;
  label: string;
  shortLabel: string;
  emoji: string;
}> = [
  { id: 'all', label: 'Todas', shortLabel: 'Todas', emoji: '✨' },
  { id: 'week', label: 'Minha Semana', shortLabel: 'Semana', emoji: '📅' },
  { id: 'breakfast', label: 'Café Sem Fome', shortLabel: 'Café Sem Fome', emoji: '☀️' },
  { id: 'afternoon', label: 'Upgrades Whey', shortLabel: 'Upgrades Whey', emoji: '⚡' },
  { id: 'dinner', label: 'Jantar Lanche', shortLabel: 'Jantar Lanche', emoji: '🍔' },
  { id: 'sos', label: 'SOS 5 min', shortLabel: 'SOS 5 min', emoji: '🚨' },
  { id: 'favorites', label: 'Favoritas', shortLabel: 'Favoritas', emoji: '❤️' },
];

export const EQUIPMENT_ORDER: Equipment[] = [
  'sanduicheira',
  'frigideira',
  'liquidificador',
  'mixer',
  'microondas',
  'fogao',
  'sem-fogo',
];

export const EQUIPMENT_META: Record<
  Equipment,
  { label: string; shortLabel: string; emoji: string }
> = {
  sanduicheira: { label: 'Sanduicheira', shortLabel: 'Sanduicheira', emoji: '🥪' },
  frigideira: { label: 'Frigideira', shortLabel: 'Frigideira', emoji: '🍳' },
  liquidificador: { label: 'Liquidificador', shortLabel: 'Liquidif.', emoji: '🥤' },
  mixer: { label: 'Mixer', shortLabel: 'Mixer', emoji: '🌀' },
  microondas: { label: 'Micro-ondas', shortLabel: 'Micro-ondas', emoji: '♨️' },
  fogao: { label: 'Fogão', shortLabel: 'Fogão', emoji: '🔥' },
  'sem-fogo': { label: 'Sem fogo', shortLabel: 'Sem fogo', emoji: '❄️' },
};

export const PAUSABLE_PROTEINS: ProteinSource[] = [
  'frango',
  'ovo',
  'carne',
  'atum',
  'whey',
  'laticinio',
];

export const PROTEIN_META: Record<
  ProteinSource,
  { label: string; emoji: string; accent: string }
> = {
  frango: { label: 'Frango', emoji: '🍗', accent: '#F59E0B' },
  ovo: { label: 'Ovo', emoji: '🥚', accent: '#EAB308' },
  carne: { label: 'Carne', emoji: '🥩', accent: '#EF4444' },
  atum: { label: 'Atum', emoji: '🐟', accent: '#06B6D4' },
  whey: { label: 'Whey', emoji: '🥛', accent: '#10B981' },
  laticinio: { label: 'Laticínio', emoji: '🧀', accent: '#8B5CF6' },
  misto: { label: 'Misto', emoji: '🍽️', accent: '#64748B' },
};

export const SLOT_META: Record<
  MealSlot,
  { label: string; shortLabel: string; emoji: string }
> = {
  breakfast: { label: 'Café Sem Fome', shortLabel: 'Café Sem Fome', emoji: '☀️' },
  lunch: { label: 'Almoço', shortLabel: 'Almoço', emoji: '🍽️' },
  afternoon: { label: 'Upgrade de Whey', shortLabel: 'Upgrade Whey', emoji: '⚡' },
  dinner: { label: 'Cara de Lanche', shortLabel: 'Cara de Lanche', emoji: '🍔' },
  sos: { label: 'SOS 5 min', shortLabel: 'SOS 5 min', emoji: '🚨' },
};

export const VIBE_LABELS: Record<TextureVibe, string> = {
  bebivel: 'Bebível',
  cremoso: 'Cremoso',
  crocante: 'Crocante',
  lanche: 'Cara de lanche',
  doce: 'Docinho',
  salgado: 'Salgado',
};

export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function isSnoozeActive(
  untilDate: string | undefined,
  todayKey: string,
): boolean {
  if (!untilDate) return false;
  const datePart = untilDate.slice(0, 10);
  return datePart > todayKey;
}

export function getSnoozeDaysRemaining(
  untilDate: string | undefined,
  todayKey: string,
): number {
  if (!untilDate) return 0;
  const target = new Date(`${untilDate.slice(0, 10)}T12:00:00`);
  const today = new Date(`${todayKey.slice(0, 10)}T12:00:00`);
  const diff = Math.round(
    (target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
  );
  return Math.max(0, diff);
}

export function formatSnoozeRemaining(
  untilDate: string | undefined,
  todayKey: string,
): string {
  const days = getSnoozeDaysRemaining(untilDate, todayKey);
  if (days <= 0) return 'até hoje';
  if (days === 1) return '1 dia';
  return `${days} dias`;
}

export function formatSnoozeCompact(
  untilDate: string | undefined,
  todayKey: string,
): string {
  const days = getSnoozeDaysRemaining(untilDate, todayKey);
  return days <= 1 ? '1d' : `${days}d`;
}

export function isRecipeSnoozed(
  recipe: Recipe,
  snoozedRecipeIds: Record<string, string>,
  snoozedProteins: Partial<Record<ProteinSource, string>>,
  todayKey: string,
): {
  paused: boolean;
  byRecipe: boolean;
  byProtein: boolean;
} {
  const byRecipe = isSnoozeActive(snoozedRecipeIds[recipe.id], todayKey);
  const byProtein = isSnoozeActive(
    snoozedProteins[recipe.proteinSource],
    todayKey,
  );
  return {
    paused: byRecipe || byProtein,
    byRecipe,
    byProtein,
  };
}

export function recipeMatchesMoment(
  recipe: Recipe,
  tab: MomentTab,
  favoriteRecipeIds: string[],
  weeklyPlanRecipeIds: string[] = [],
): boolean {
  if (tab === 'all') return true;
  if (tab === 'week') return weeklyPlanRecipeIds.includes(recipe.id);
  if (tab === 'favorites') return favoriteRecipeIds.includes(recipe.id);
  if (tab === 'sos') {
    return (
      recipe.slot === 'sos' ||
      Boolean(recipe.secondarySlots?.includes('sos')) ||
      recipe.prepMinutes <= 5
    );
  }
  return (
    recipe.slot === tab || Boolean(recipe.secondarySlots?.includes(tab))
  );
}

export function recipeMatchesSearch(recipe: Recipe, rawQuery: string): boolean {
  const query = normalizeText(rawQuery);
  if (!query) return true;

  const terms = query.split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;

  const haystack = normalizeText(
    [
      recipe.title,
      recipe.subtitle,
      SLOT_META[recipe.slot]?.label ?? '',
      PROTEIN_META[recipe.proteinSource]?.label ?? '',
      recipe.proteinSource,
      recipe.antiBoredomTip,
      recipe.zeroHungerFriendly ? 'zero fome sem fome leve manha' : '',
      recipe.fastFoodCravingKiller ? 'lanche fast food ifood vontade' : '',
      ...recipe.equipment.map((eq) => `${eq} ${EQUIPMENT_META[eq]?.label ?? ''}`),
      ...recipe.vibes.map((v) => `${v} ${VIBE_LABELS[v] ?? ''}`),
      ...recipe.ingredients.map((ing) => `${ing.name} ${ing.note ?? ''}`),
    ].join(' '),
  );

  return terms.every((term) => haystack.includes(term));
}

export function formatIngredientQuantity(quantity: number, unit: string): string {
  const formattedNumber = formatNumberPtBr(quantity);
  const trimmed = unit.trim();
  if (!trimmed) return formattedNumber;
  if (trimmed === 'g' || trimmed === 'ml') {
    return `${formattedNumber}${trimmed}`;
  }
  return `${formattedNumber} ${pluralizeUnitPtBr(quantity, trimmed)}`;
}
