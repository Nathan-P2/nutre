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

export function getGreeting(now: Date = new Date()): string {
  const hour = now.getHours();
  if (hour >= 5 && hour < 12) return 'Bom dia';
  if (hour >= 12 && hour < 18) return 'Boa tarde';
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
  if (id === 'creatina') return 'Creatina';
  if (id === 'vitamina-c') return 'Vit C';
  if (id === 'vitamina-d') return 'Vit D3';
  if (id === 'omega-3') return 'Ômega 3';
  if (id === 'whey') return 'Whey';
  const trimmed = name.trim();
  if (trimmed.length <= 12) return trimmed;
  return trimmed.split(/\s+/).slice(0, 2).join(' ');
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
  const breakfastMin = parseTimeToMinutes(profile.breakfastTime);
  const workoutStartMin = parseTimeToMinutes(profile.workoutStart);
  const workoutEndMin = parseTimeToMinutes(profile.workoutEnd);
  const lunchMin = parseTimeToMinutes(profile.lunchTime);
  const afternoonMin = parseTimeToMinutes(profile.afternoonTime);
  const dinnerMin = parseTimeToMinutes(profile.dinnerTime);

  if (nowMinutes < breakfastMin - 10) return 'wake';
  if (nowMinutes < workoutStartMin - 15) return 'breakfast';
  if (nowMinutes <= workoutEndMin + 15) return 'workout';
  if (nowMinutes < afternoonMin - 30) return 'lunch';
  if (nowMinutes < dinnerMin - 60) return 'afternoon';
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
      title: 'Meta proteica batida',
      message:
        'Consistência excelente rumo aos 83 kg! Agora mantenha a hidratação fechada.',
      tone: 'emerald',
    };
  }

  if (hour < 12) {
    if (!hasBreakfast && proteinConsumed < 20) {
      return {
        title: 'Manhã sem fome? Vai no leve',
        message: `Faltam ${remaining}g hoje — uma vitamina ou iced coffee proteico às 10h já garante ~35g sem pesar.`,
        tone: 'sky',
      };
    }
    return {
      title: 'Bom começo de dia',
      message: `Você já garantiu ${Math.round(proteinConsumed)}g. Hidrate bem antes do treino das 11h30!`,
      tone: 'emerald',
    };
  }

  if (hour < 16) {
    if (!hasLunch) {
      return {
        title: 'Hora de abastecer o pós-treino',
        message: `Faltam ${remaining}g de proteína — registre o almoço da mãe em 1 toque e tome Vit D + Ômega 3.`,
        tone: 'amber',
      };
    }
    return {
      title: 'Ritmo sólido pós-almoço',
      message: `Faltam ${remaining}g — o Whey da tarde + um jantar "cara de lanche" fecham a conta fácil.`,
      tone: 'emerald',
    };
  }

  if (hour < 19) {
    if (!wheyTaken && remaining > 30) {
      return {
        title: 'Janela do Whey da tarde',
        message: `Faltam ${remaining}g de proteína hoje — um Whey turbinado agora deixa o jantar super leve.`,
        tone: 'sky',
      };
    }
    return {
      title: 'Reta final para o jantar',
      message: `Faltam ${remaining}g de proteína — um jantar "cara de lanche" já fecha sua meta sem iFood!`,
      tone: 'amber',
    };
  }

  if (remaining <= 32) {
    return {
      title: 'Falta bem pouco!',
      message: `Só ${remaining}g de proteína para fechar o dia — um lanche SOS de 5 min resolve agora.`,
      tone: 'emerald',
    };
  }

  return {
    title: 'Jantar anti-lanche decide o dia',
    message: `Faltam ${remaining}g de proteína hoje — um jantar "cara de lanche" já fecha sua meta!`,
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
