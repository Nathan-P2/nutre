import type {
  AntiBoredomState,
  Equipment,
  MealSlot,
  ProteinSource,
  Recipe,
  UserProfile,
} from '../../types';

export function parseTimeToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function getCurrentMinutes(now: Date = new Date()): number {
  return now.getHours() * 60 + now.getMinutes();
}

export interface RoutineBoundaries {
  morningStartMin: number;
  breakfastMin: number;
  workoutStartMin: number;
  workoutEndMin: number;
  lunchMin: number;
  afternoonMin: number;
  dinnerMin: number;
  dinnerSwitchMin: number;
}

/**
 * Computes aligned routine transition boundaries from the user's profile so
 * greeting (Bom dia / Boa tarde / Boa noite) and active routine block never contradict.
 */
export function getRoutineBoundaries(profile: UserProfile): RoutineBoundaries {
  const wakeMin = parseTimeToMinutes(profile.wakeTime);
  const breakfastMin = parseTimeToMinutes(profile.breakfastTime);
  const workoutStartMin = parseTimeToMinutes(profile.workoutStart);
  const workoutEndMin = parseTimeToMinutes(profile.workoutEnd);
  const lunchMin = parseTimeToMinutes(profile.lunchTime);
  const afternoonMin = parseTimeToMinutes(profile.afternoonTime);
  const dinnerMin = parseTimeToMinutes(profile.dinnerTime);

  const morningStartMin = Math.min(5 * 60, Math.max(3 * 60, wakeMin - 30));
  // Default profile (17:00 afternoon, 20:30 dinner) switches cleanly at 18:00,
  // matching "Boa noite" with zero mismatch at 18:04.
  const preferredEveningMin = Math.min(18 * 60, dinnerMin - 60);
  const dinnerSwitchMin = Math.min(
    dinnerMin - 30,
    Math.max(afternoonMin + 45, preferredEveningMin),
  );

  return {
    morningStartMin,
    breakfastMin,
    workoutStartMin,
    workoutEndMin,
    lunchMin,
    afternoonMin,
    dinnerMin,
    dinnerSwitchMin,
  };
}

export function getGreeting(
  now: Date = new Date(),
  profile?: UserProfile,
): string {
  const nowMinutes = getCurrentMinutes(now);
  const morningStart = profile
    ? getRoutineBoundaries(profile).morningStartMin
    : 5 * 60;
  const eveningStart = profile
    ? Math.max(18 * 60, getRoutineBoundaries(profile).dinnerSwitchMin)
    : 18 * 60;

  if (nowMinutes >= morningStart && nowMinutes < 12 * 60) return 'Bom dia';
  if (nowMinutes >= 12 * 60 && nowMinutes < eveningStart) return 'Boa tarde';
  return 'Boa noite';
}

export function formatShortDatePtBr(now: Date = new Date()): string {
  const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' })
    .format(now)
    .split('-')[0];
  const day = now.getDate();
  const month = new Intl.DateTimeFormat('pt-BR', { month: 'short' })
    .format(now)
    .replace(/\.$/, '');
  const capWeekday = weekday.charAt(0).toUpperCase() + weekday.slice(1);
  return `${capWeekday}, ${day} ${month}`;
}

export function formatDateKeyLabelPtBr(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  return formatShortDatePtBr(date);
}

export function formatDateKeyShortDdMm(dateKey: string): string {
  const [, m, d] = dateKey.split('-');
  if (!m || !d) return dateKey;
  return `${d.padStart(2, '0')}/${m.padStart(2, '0')}`;
}

export function parseDateKeyParts(dateKey: string): {
  weekdayInitial: string;
  dayNumber: number;
} {
  const [y, m, d] = dateKey.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  const initials = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
  return {
    weekdayInitial: initials[date.getDay()] ?? 'D',
    dayNumber: date.getDate(),
  };
}

export function formatMl(ml: number): string {
  return `${Math.round(ml).toLocaleString('pt-BR')} ml`;
}

export function formatLiters(ml: number): string {
  const liters = ml / 1000;
  return `${liters.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} L`;
}

export function formatCompactLiters(ml: number): string {
  const liters = ml / 1000;
  return `${liters.toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}L`;
}

export function formatTimeFromIso(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

export function getShortSupplementName(id: string, name: string): string {
  const norm = `${id} ${name}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (norm.includes('creatina')) return 'Creatina';
  if (norm.includes('vitamina-c') || norm.includes('vitamina c')) return 'Vit C';
  if (norm.includes('vitamina-d') || norm.includes('vitamina d') || norm.includes('d3')) {
    return 'Vit D3';
  }
  if (norm.includes('omega')) return 'Ômega 3';
  if (norm.includes('whey')) return 'Whey';
  if (norm.includes('multivit') || norm.includes('polivit')) return 'Multi';
  const trimmed = name.trim();
  if (trimmed.length <= 12) return trimmed;
  return trimmed.split(/\s+/).slice(0, 2).join(' ');
}

export function isRecipeWheyBased(recipe: Recipe | null): boolean {
  if (!recipe) return false;
  return (
    recipe.proteinSource === 'whey' ||
    recipe.ingredients.some((ing) => ing.id === 'whey-protein')
  );
}

export function isDateStillActive(
  untilDateKey: string | undefined,
  todayKey: string,
): boolean {
  if (!untilDateKey) return false;
  return untilDateKey > todayKey;
}

export function isRecipeSnoozed(
  recipe: Recipe,
  antiBoredom: AntiBoredomState,
  todayKey: string,
): boolean {
  if (isDateStillActive(antiBoredom.snoozedRecipeIds[recipe.id], todayKey)) {
    return true;
  }
  const proteinSnooze = antiBoredom.snoozedProteins[recipe.proteinSource];
  if (isDateStillActive(proteinSnooze, todayKey)) {
    return true;
  }
  return false;
}

function getDaySeed(todayKey: string): number {
  let hash = 0;
  for (let i = 0; i < todayKey.length; i += 1) {
    hash = (hash * 31 + todayKey.charCodeAt(i)) % 100000;
  }
  return Math.abs(hash);
}

export function getEligibleRecipes(
  recipes: Recipe[],
  predicate: (r: Recipe) => boolean,
  antiBoredom: AntiBoredomState,
  recentlyEatenRecipeIds: string[],
  todayKey: string,
): Recipe[] {
  const base = recipes.filter(predicate);
  if (base.length === 0) return [];

  const notSnoozed = base.filter((r) => !isRecipeSnoozed(r, antiBoredom, todayKey));
  const pool = notSnoozed.length > 0 ? notSnoozed : base;

  const recentSet = new Set(recentlyEatenRecipeIds);
  const fresh = pool.filter((r) => !recentSet.has(r.id));
  const recent = pool.filter((r) => recentSet.has(r.id));

  const seed = getDaySeed(todayKey);
  const rotate = (list: Recipe[]) => {
    if (list.length <= 1) return list;
    const offset = seed % list.length;
    return [...list.slice(offset), ...list.slice(0, offset)];
  };

  return [...rotate(fresh), ...rotate(recent)];
}

export function pickDailyRecipe(
  recipes: Recipe[],
  predicate: (r: Recipe) => boolean,
  antiBoredom: AntiBoredomState,
  recentlyEatenRecipeIds: string[],
  todayKey: string,
  cycleIndex = 0,
): { recipe: Recipe | null; totalOptions: number } {
  const eligible = getEligibleRecipes(
    recipes,
    predicate,
    antiBoredom,
    recentlyEatenRecipeIds,
    todayKey,
  );
  if (eligible.length === 0) return { recipe: null, totalOptions: 0 };
  const idx = ((cycleIndex % eligible.length) + eligible.length) % eligible.length;
  return { recipe: eligible[idx], totalOptions: eligible.length };
}

export type RoutineBlockId =
  | 'wake'
  | 'breakfast'
  | 'workout'
  | 'lunch'
  | 'afternoon'
  | 'dinner';

export function getActiveRoutineBlock(
  profile: UserProfile,
  nowMinutes: number,
): RoutineBlockId {
  const {
    morningStartMin,
    breakfastMin,
    workoutStartMin,
    workoutEndMin,
    afternoonMin,
    dinnerSwitchMin,
  } = getRoutineBoundaries(profile);

  if (nowMinutes < morningStartMin) return 'dinner';
  if (nowMinutes < breakfastMin - 10) return 'wake';
  if (nowMinutes < workoutStartMin - 15) return 'breakfast';
  if (nowMinutes <= workoutEndMin + 15) return 'workout';
  if (nowMinutes < afternoonMin - 30) return 'lunch';
  if (nowMinutes < dinnerSwitchMin) return 'afternoon';
  return 'dinner';
}

export function getContextualProteinTip(params: {
  proteinConsumed: number;
  proteinTarget: number;
  nowMinutes: number;
  hasLunch: boolean;
  hasBreakfast: boolean;
  wheyTaken: boolean;
}): { title: string; message: string; tone: 'emerald' | 'sky' | 'amber' } {
  const {
    proteinConsumed,
    proteinTarget,
    nowMinutes,
    hasLunch,
    hasBreakfast,
    wheyTaken,
  } = params;
  const remaining = Math.max(0, Math.round(proteinTarget - proteinConsumed));
  const hour = Math.floor(nowMinutes / 60);

  if (remaining === 0) {
    return {
      title: 'Meta proteica fechada',
      message: 'Ótima constância hoje — agora é só manter a hidratação leve.',
      tone: 'emerald',
    };
  }

  if (hour >= 5 && hour < 12) {
    if (!hasBreakfast && proteinConsumed < 20) {
      return {
        title: 'Manhã sem fome? Vai no leve',
        message: `Faltam ${remaining}g hoje — um café líquido já garante ~35g sem pesar.`,
        tone: 'sky',
      };
    }
    return {
      title: 'Bom começo de dia',
      message: `Você já somou ${Math.round(proteinConsumed)}g. Capriche na água antes do treino.`,
      tone: 'emerald',
    };
  }

  if (hour >= 12 && hour < 16) {
    if (!hasLunch) {
      return {
        title: 'Hora de abastecer o pós-treino',
        message: `Faltam ${remaining}g — registre o almoço da mãe em 1 toque.`,
        tone: 'amber',
      };
    }
    return {
      title: 'Ritmo sólido pós-almoço',
      message: `Faltam ${remaining}g — o Whey da tarde e um jantar prático fecham fácil.`,
      tone: 'emerald',
    };
  }

  if (hour >= 16 && hour < 18) {
    if (!wheyTaken && remaining > 30) {
      return {
        title: 'Janela do Whey da tarde',
        message: `Faltam ${remaining}g — um Whey ou upgrade agora deixa a noite tranquila.`,
        tone: 'sky',
      };
    }
    return {
      title: 'Reta final para o jantar',
      message: `Faltam ${remaining}g — um jantar cara de lanche já fecha sua meta.`,
      tone: 'amber',
    };
  }

  if (remaining <= 32) {
    return {
      title: 'Falta bem pouco',
      message: `Só ${remaining}g para fechar — um lanche rápido de 5 min resolve agora.`,
      tone: 'emerald',
    };
  }

  return {
    title: 'Jantar prático fecha o dia',
    message: `Faltam ${remaining}g hoje — escolha uma receita cara de lanche ou lanche rápido.`,
    tone: 'amber',
  };
}

export const EQUIPMENT_LABELS: Record<Equipment, string> = {
  sanduicheira: 'Sanduicheira',
  frigideira: 'Frigideira',
  liquidificador: 'Liquidificador',
  mixer: 'Mixer',
  fogao: 'Fogão',
  microondas: 'Micro-ondas',
  'sem-fogo': 'Sem fogo',
};

export const SLOT_LABELS: Record<MealSlot, string> = {
  breakfast: 'Café',
  lunch: 'Almoço',
  afternoon: 'Lanche',
  dinner: 'Jantar',
  sos: 'SOS',
};

export const PROTEIN_SOURCE_LABELS: Record<ProteinSource, string> = {
  whey: 'Whey',
  ovo: 'Ovos',
  frango: 'Frango',
  carne: 'Carne',
  atum: 'Atum',
  laticinio: 'Laticínio',
  misto: 'Misto',
};
