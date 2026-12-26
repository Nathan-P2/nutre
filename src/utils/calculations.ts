import { RECIPES } from '../data/recipes';
import type {
  DailyLog,
  MealSlot,
  ProteinSource,
  Recipe,
  UserProfile,
} from '../types';

export interface WaterCheckpoint {
  id: string;
  time: string;
  label: string;
  shortLabel: string;
  targetMl: number;
  stepMl: number;
}

export interface HydrationPaceStatus {
  status: 'completed' | 'ahead' | 'on_track' | 'behind';
  label: string;
  message: string;
  expectedMlNow: number;
  deficitMl: number;
  surplusMl: number;
  nextCheckpoint: WaterCheckpoint | null;
  currentCheckpoint: WaterCheckpoint | null;
  checkpoints: WaterCheckpoint[];
}

export type WaterScheduleProfile = Partial<
  Pick<
    UserProfile,
    'wakeTime' | 'lunchTime' | 'workoutStart' | 'workoutEnd' | 'dinnerTime'
  >
>;

export interface WeeklyComboOptions {
  recipes?: Recipe[];
  todayKey?: string;
  pausedRecipeIds?: Record<string, string>;
  counts?: Partial<Record<MealSlot, number>>;
  randomize?: boolean;
}

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, (d || 1) + days);
  return getLocalDateKey(date);
}

export function parseTimeToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

function parseTimeWithFallback(hhmm: string | undefined, fallback: string): number {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm.trim())) {
    return parseTimeToMinutes(fallback);
  }
  const [hStr, mStr] = hhmm.trim().split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return parseTimeToMinutes(fallback);
  }
  return h * 60 + m;
}

function roundMinutesToNearest5(totalMinutes: number): number {
  return Math.round(totalMinutes / 5) * 5;
}

function formatMinutesToHHMM(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 55, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function calculateWaterTargetMl(
  profile: Pick<UserProfile, 'currentWeightKg' | 'waterMlPerKg' | 'trainingDayWaterBonusMl'>,
  isTrainingDay: boolean
): number {
  const base = profile.currentWeightKg * profile.waterMlPerKg;
  const bonus = isTrainingDay ? profile.trainingDayWaterBonusMl : 0;
  return Math.max(1000, Math.round(base + bonus));
}

export function calculateProteinTargetGrams(
  profile: Pick<UserProfile, 'currentWeightKg' | 'proteinGramsPerKg'>
): number {
  return Math.max(60, Math.round(profile.currentWeightKg * profile.proteinGramsPerKg));
}

function roundToNearest50(value: number): number {
  return Math.round(value / 50) * 50;
}

/**
 * 6 checkpoints de hidratação derivados dinamicamente dos horários do perfil
 * (wakeTime, workoutStart, workoutEnd, lunchTime, dinnerTime), com fallback
 * exato para a rotina padrão (09:30, 11:00, 13:30, 16:00, 18:30, 21:00).
 */
export function getWaterCheckpoints(
  targetMl: number,
  isTrainingDay = true,
  profile?: WaterScheduleProfile
): WaterCheckpoint[] {
  const safeTarget = Math.max(1000, Math.round(targetMl));

  const wakeMin = parseTimeWithFallback(profile?.wakeTime, '09:25');
  const workoutStartMin = parseTimeWithFallback(profile?.workoutStart, '11:30');
  const workoutEndMin = parseTimeWithFallback(profile?.workoutEnd, '13:30');
  const lunchMin = parseTimeWithFallback(profile?.lunchTime, '14:00');
  const dinnerMin = parseTimeWithFallback(profile?.dinnerTime, '20:30');

  const wakeCp = Math.min(20 * 60, wakeMin + 5);
  const preWorkoutRaw = isTrainingDay
    ? workoutStartMin - 30
    : Math.round((wakeCp + Math.max(wakeCp + 60, lunchMin - 30)) / 2);
  const preWorkoutCp = Math.min(
    21 * 60,
    Math.max(wakeCp + 30, roundMinutesToNearest5(preWorkoutRaw))
  );

  const postWorkoutRaw = isTrainingDay
    ? workoutEndMin
    : Math.min(lunchMin - 30, Math.max(workoutEndMin, preWorkoutCp + 60));
  const postWorkoutCp = Math.min(
    21 * 60 + 30,
    Math.max(preWorkoutCp + 30, roundMinutesToNearest5(postWorkoutRaw))
  );

  const nightCp = Math.min(
    23 * 60 + 30,
    Math.max(postWorkoutCp + 90, roundMinutesToNearest5(dinnerMin + 30))
  );

  const postToNightSpan = Math.max(90, nightCp - postWorkoutCp);
  const afternoonCp = Math.min(
    nightCp - 40,
    Math.max(postWorkoutCp + 25, roundMinutesToNearest5(postWorkoutCp + postToNightSpan / 3))
  );
  const eveningCp = Math.min(
    nightCp - 20,
    Math.max(afternoonCp + 25, roundMinutesToNearest5(postWorkoutCp + (postToNightSpan * 2) / 3))
  );

  const times = [
    formatMinutesToHHMM(wakeCp),
    formatMinutesToHHMM(preWorkoutCp),
    formatMinutesToHHMM(postWorkoutCp),
    formatMinutesToHHMM(afternoonCp),
    formatMinutesToHHMM(eveningCp),
    formatMinutesToHHMM(nightCp),
  ];

  const ratios: Array<{
    id: string;
    time: string;
    label: string;
    shortLabel: string;
    ratio: number;
  }> = [
    { id: 'wake', time: times[0], label: 'Ao acordar', shortLabel: times[0], ratio: 0.12 },
    {
      id: 'pre-workout',
      time: times[1],
      label: isTrainingDay ? 'Pré-treino' : 'Manhã',
      shortLabel: times[1],
      ratio: 0.25,
    },
    {
      id: 'post-workout',
      time: times[2],
      label: isTrainingDay ? 'Pós-treino' : 'Almoço',
      shortLabel: times[2],
      ratio: isTrainingDay ? 0.54 : 0.46,
    },
    { id: 'afternoon', time: times[3], label: 'Tarde', shortLabel: times[3], ratio: 0.72 },
    { id: 'evening', time: times[4], label: 'Fim de tarde', shortLabel: times[4], ratio: 0.88 },
    { id: 'night', time: times[5], label: 'Noite', shortLabel: times[5], ratio: 1.0 },
  ];

  let prevCumulative = 0;
  return ratios.map((cp, index) => {
    const isLast = index === ratios.length - 1;
    const rawCumulative = isLast ? safeTarget : roundToNearest50(safeTarget * cp.ratio);
    const cumulative = isLast
      ? safeTarget
      : Math.min(safeTarget - 100, Math.max(prevCumulative + 100, rawCumulative));
    const stepMl = Math.max(0, cumulative - prevCumulative);
    prevCumulative = cumulative;
    return {
      id: cp.id,
      time: cp.time,
      label: cp.label,
      shortLabel: cp.shortLabel,
      targetMl: cumulative,
      stepMl,
    };
  });
}

export function getHydrationPaceStatus(
  consumedMl: number,
  targetMl: number,
  isTrainingDay = true,
  now: Date = new Date(),
  profile?: WaterScheduleProfile
): HydrationPaceStatus {
  const checkpoints = getWaterCheckpoints(targetMl, isTrainingDay, profile);
  const nowMin = now.getHours() * 60 + now.getMinutes();

  const nextCheckpoint =
    checkpoints.find((cp) => parseTimeToMinutes(cp.time) > nowMin) ?? null;
  const passedCheckpoints = checkpoints.filter(
    (cp) => parseTimeToMinutes(cp.time) <= nowMin
  );
  const currentCheckpoint =
    passedCheckpoints.length > 0
      ? passedCheckpoints[passedCheckpoints.length - 1]
      : null;

  const firstCpMin = parseTimeToMinutes(checkpoints[0].time);
  const wakeMin = parseTimeWithFallback(profile?.wakeTime, '09:25');
  const startMin = Math.min(wakeMin, Math.max(0, firstCpMin - 5));
  const endMin = parseTimeToMinutes(checkpoints[checkpoints.length - 1].time);

  let expectedMlNow = 0;
  if (nowMin <= startMin) {
    expectedMlNow = 0;
  } else if (nowMin >= endMin) {
    expectedMlNow = targetMl;
  } else if (nextCheckpoint) {
    const prevTime = currentCheckpoint ? parseTimeToMinutes(currentCheckpoint.time) : startMin;
    const prevTarget = currentCheckpoint ? currentCheckpoint.targetMl : 0;
    const nextTime = parseTimeToMinutes(nextCheckpoint.time);
    const span = Math.max(1, nextTime - prevTime);
    const progress = Math.min(1, Math.max(0, (nowMin - prevTime) / span));
    expectedMlNow = roundToNearest50(
      prevTarget + (nextCheckpoint.targetMl - prevTarget) * progress
    );
  } else {
    expectedMlNow = targetMl;
  }

  const deficitMl = Math.max(0, expectedMlNow - consumedMl);
  const surplusMl = Math.max(0, consumedMl - expectedMlNow);

  if (consumedMl >= targetMl) {
    return {
      status: 'completed',
      label: 'Meta batida!',
      message: 'Hidratação completa por hoje. Ótimo trabalho!',
      expectedMlNow,
      deficitMl: 0,
      surplusMl: consumedMl - targetMl,
      nextCheckpoint,
      currentCheckpoint,
      checkpoints,
    };
  }

  if (nowMin < firstCpMin) {
    return {
      status: 'on_track',
      label: 'Bom início',
      message: `Primeiro alvo às ${checkpoints[0].time} (${checkpoints[0].targetMl} ml).`,
      expectedMlNow,
      deficitMl: 0,
      surplusMl: consumedMl,
      nextCheckpoint,
      currentCheckpoint,
      checkpoints,
    };
  }

  if (consumedMl >= expectedMlNow + 200) {
    const nextText = nextCheckpoint
      ? `Próximo marco: ${nextCheckpoint.time} (${nextCheckpoint.targetMl} ml).`
      : `Faltam ${targetMl - consumedMl} ml para fechar o dia.`;
    return {
      status: 'ahead',
      label: 'Adiantado no ritmo',
      message: `+${surplusMl} ml acima do ritmo. ${nextText}`,
      expectedMlNow,
      deficitMl: 0,
      surplusMl,
      nextCheckpoint,
      currentCheckpoint,
      checkpoints,
    };
  }

  if (deficitMl <= 150) {
    const remainingToNext = nextCheckpoint
      ? Math.max(0, nextCheckpoint.targetMl - consumedMl)
      : Math.max(0, targetMl - consumedMl);
    const message = nextCheckpoint
      ? remainingToNext > 0
        ? `Faltam ${remainingToNext} ml para o checkpoint das ${nextCheckpoint.time}.`
        : `Checkpoint das ${nextCheckpoint.time} já garantido!`
      : `Faltam ${Math.max(0, targetMl - consumedMl)} ml para fechar a meta.`;
    return {
      status: 'on_track',
      label: 'No ritmo certo',
      message,
      expectedMlNow,
      deficitMl,
      surplusMl,
      nextCheckpoint,
      currentCheckpoint,
      checkpoints,
    };
  }

  const remainingToClose = Math.max(0, targetMl - consumedMl);
  return {
    status: 'behind',
    label: 'Beba um copo agora',
    message: nextCheckpoint
      ? `Faltam ${deficitMl} ml para o ritmo atual (alvo ${nextCheckpoint.time}: ${nextCheckpoint.targetMl} ml).`
      : `Faltam ${remainingToClose} ml para bater sua meta de hoje.`,
    expectedMlNow,
    deficitMl,
    surplusMl: 0,
    nextCheckpoint,
    currentCheckpoint,
    checkpoints,
  };
}

// ============================================================================
// Formatação e Pluralização PT-BR de Quantidades
// ============================================================================

const PTBR_UNIT_FORMS: Array<{ singular: string; plural: string; aliases?: string[] }> = [
  { singular: 'fatia', plural: 'fatias' },
  { singular: 'lata', plural: 'latas' },
  { singular: 'scoop', plural: 'scoops' },
  { singular: 'colher', plural: 'colheres' },
  { singular: 'colher de sopa', plural: 'colheres de sopa' },
  { singular: 'colher de chá', plural: 'colheres de chá', aliases: ['colher de cha', 'colheres de cha'] },
  { singular: 'pote', plural: 'potes' },
  { singular: 'dose', plural: 'doses' },
  { singular: 'ovo', plural: 'ovos' },
  { singular: 'unidade', plural: 'unidades' },
  { singular: 'folha', plural: 'folhas' },
  { singular: 'pacote', plural: 'pacotes' },
  { singular: 'cacho', plural: 'cachos' },
  { singular: 'cápsula', plural: 'cápsulas', aliases: ['capsula', 'capsulas'] },
  { singular: 'copo', plural: 'copos' },
  { singular: 'xícara', plural: 'xícaras', aliases: ['xicara', 'xicaras'] },
  { singular: 'dente', plural: 'dentes' },
  { singular: 'rodela', plural: 'rodelas' },
  { singular: 'pedaço', plural: 'pedaços', aliases: ['pedaco', 'pedacos'] },
  { singular: 'garrafa', plural: 'garrafas' },
  { singular: 'caixa', plural: 'caixas' },
  { singular: 'sachê', plural: 'sachês', aliases: ['sache', 'saches'] },
  { singular: 'porção', plural: 'porções', aliases: ['porcao', 'porcoes'] },
  { singular: 'litro', plural: 'litros' },
];

const UNIT_LOOKUP = new Map<string, { singular: string; plural: string }>();
for (const entry of PTBR_UNIT_FORMS) {
  UNIT_LOOKUP.set(entry.singular.toLowerCase(), entry);
  UNIT_LOOKUP.set(entry.plural.toLowerCase(), entry);
  for (const alias of entry.aliases ?? []) {
    UNIT_LOOKUP.set(alias.toLowerCase(), entry);
  }
}

export function normalizeUnitKey(unit: string): string {
  const cleaned = unit.trim().toLowerCase();
  if (!cleaned) return '';
  const matched = UNIT_LOOKUP.get(cleaned);
  return matched ? matched.singular.toLowerCase() : cleaned;
}

export function pluralizeUnitPtBr(quantity: number, unit: string): string {
  const trimmed = unit.trim();
  if (!trimmed) return '';
  const matched = UNIT_LOOKUP.get(trimmed.toLowerCase());
  if (!matched) return trimmed;
  return Math.abs(quantity) > 1 ? matched.plural : matched.singular;
}

export function formatNumberPtBr(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(1).replace('.', ',');
}

export function formatQuantity(quantity: number, unit: string): string {
  const num = formatNumberPtBr(quantity);
  const resolvedUnit = pluralizeUnitPtBr(quantity, unit);
  return resolvedUnit ? `${num} ${resolvedUnit}` : num;
}

// ============================================================================
// Combo Semanal Unificado (respeita proteínas e receitas pausadas)
// ============================================================================

const DEFAULT_WEEKLY_SLOT_COUNTS: Record<Exclude<MealSlot, 'lunch'>, number> = {
  breakfast: 2,
  afternoon: 2,
  dinner: 3,
  sos: 1,
};

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function resolvePausedProteinSet(
  pausedProteins:
    | ProteinSource[]
    | Partial<Record<ProteinSource, string>>
    | undefined,
  todayKey: string
): Set<ProteinSource> {
  const set = new Set<ProteinSource>();
  if (!pausedProteins) return set;

  if (Array.isArray(pausedProteins)) {
    for (const protein of pausedProteins) {
      set.add(protein);
    }
    return set;
  }

  for (const [protein, until] of Object.entries(pausedProteins)) {
    if (typeof until === 'string' && until.slice(0, 10) > todayKey) {
      set.add(protein as ProteinSource);
    }
  }
  return set;
}

/**
 * Gera uma seleção semanal equilibrada de receitas respeitando proteínas
 * pausadas (array ou mapa snoozedProteins do store) e evitando repetição de proteína.
 * Usada tanto no WeeklyPlannerSheet quanto no ShoppingView.
 */
export function buildStarterWeeklyCombo(
  pausedProteins?: ProteinSource[] | Partial<Record<ProteinSource, string>>,
  options: WeeklyComboOptions = {}
): string[] {
  const recipes = options.recipes ?? RECIPES;
  const todayKey = options.todayKey ?? getLocalDateKey();
  const pausedProteinSet = resolvePausedProteinSet(pausedProteins, todayKey);
  const pausedRecipeIds = options.pausedRecipeIds ?? {};
  const randomize = Boolean(options.randomize);

  const isEligible = (recipe: Recipe): boolean => {
    if (pausedProteinSet.has(recipe.proteinSource)) return false;
    const snoozeUntil = pausedRecipeIds[recipe.id];
    if (typeof snoozeUntil === 'string' && snoozeUntil.slice(0, 10) > todayKey) {
      return false;
    }
    return true;
  };

  const eligibleRecipes = recipes.filter(isEligible);
  const pool = eligibleRecipes.length > 0 ? eligibleRecipes : recipes;

  const picked: Recipe[] = [];
  const pickedIds = new Set<string>();
  const globalUsedProteins = new Set<ProteinSource>();

  const slotOrder: Array<Exclude<MealSlot, 'lunch'>> = [
    'breakfast',
    'afternoon',
    'dinner',
    'sos',
  ];

  for (const slot of slotOrder) {
    const targetCount = options.counts?.[slot] ?? DEFAULT_WEEKLY_SLOT_COUNTS[slot];
    if (targetCount <= 0) continue;

    const primary = pool.filter((r) => r.slot === slot && !pickedIds.has(r.id));
    const secondary = pool.filter(
      (r) => r.slot !== slot && Boolean(r.secondarySlots?.includes(slot)) && !pickedIds.has(r.id)
    );
    const orderedCandidates = randomize
      ? [...shuffleArray(primary), ...shuffleArray(secondary)]
      : [...primary, ...secondary];

    const slotPicked: Recipe[] = [];
    const localProteins = new Set<ProteinSource>();

    // Pass 1: proteina nova global e local
    for (const recipe of orderedCandidates) {
      if (slotPicked.length >= targetCount) break;
      if (
        !localProteins.has(recipe.proteinSource) &&
        !globalUsedProteins.has(recipe.proteinSource)
      ) {
        slotPicked.push(recipe);
        pickedIds.add(recipe.id);
        localProteins.add(recipe.proteinSource);
        globalUsedProteins.add(recipe.proteinSource);
      }
    }

    // Pass 2: proteina nova dentro do slot
    for (const recipe of orderedCandidates) {
      if (slotPicked.length >= targetCount) break;
      if (!pickedIds.has(recipe.id) && !localProteins.has(recipe.proteinSource)) {
        slotPicked.push(recipe);
        pickedIds.add(recipe.id);
        localProteins.add(recipe.proteinSource);
        globalUsedProteins.add(recipe.proteinSource);
      }
    }

    // Pass 3: completa com restantes elegiveis
    for (const recipe of orderedCandidates) {
      if (slotPicked.length >= targetCount) break;
      if (!pickedIds.has(recipe.id)) {
        slotPicked.push(recipe);
        pickedIds.add(recipe.id);
        globalUsedProteins.add(recipe.proteinSource);
      }
    }

    picked.push(...slotPicked);
  }

  if (picked.length === 0) {
    return pool.slice(0, 6).map((r) => r.id);
  }

  return picked.map((r) => r.id);
}

export const buildRecommendedWeeklyPlan = buildStarterWeeklyCombo;

// ============================================================================
// Streaks & Formatação de Data/Saudação
// ============================================================================

export function calculateSupplementStreak(
  logsByDate: Record<string, DailyLog>,
  enabledSupplementIds: string[],
  todayKey: string
): number {
  if (enabledSupplementIds.length === 0) return 0;

  const isDayComplete = (dateKey: string): boolean => {
    const log = logsByDate[dateKey];
    if (!log) return false;
    return enabledSupplementIds.every((id) => log.takenSupplementIds.includes(id));
  };

  let streak = 0;
  let cursor = todayKey;

  if (isDayComplete(todayKey)) {
    streak = 1;
    cursor = addDaysToDateKey(todayKey, -1);
  } else {
    cursor = addDaysToDateKey(todayKey, -1);
  }

  for (let i = 0; i < 365; i++) {
    if (isDayComplete(cursor)) {
      streak += 1;
      cursor = addDaysToDateKey(cursor, -1);
    } else {
      break;
    }
  }

  return streak;
}

export function calculateWaterStreak(
  logsByDate: Record<string, DailyLog>,
  profile: UserProfile,
  todayKey: string
): number {
  const isDayComplete = (dateKey: string): boolean => {
    const log = logsByDate[dateKey];
    if (!log) return false;
    const consumed = log.waterEntries.reduce((sum, entry) => sum + entry.amountMl, 0);
    const target = calculateWaterTargetMl(profile, log.isTrainingDay);
    return consumed >= target;
  };

  let streak = 0;
  let cursor = todayKey;

  if (isDayComplete(todayKey)) {
    streak = 1;
    cursor = addDaysToDateKey(todayKey, -1);
  } else {
    cursor = addDaysToDateKey(todayKey, -1);
  }

  for (let i = 0; i < 365; i++) {
    if (isDayComplete(cursor)) {
      streak += 1;
      cursor = addDaysToDateKey(cursor, -1);
    } else {
      break;
    }
  }

  return streak;
}

export function getGreetingPtBr(now: Date = new Date()): string {
  const hour = now.getHours();
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

export function formatDatePtBr(dateKey?: string): string {
  const date = dateKey
    ? (() => {
        const [y, m, d] = dateKey.split('-').map(Number);
        return new Date(y, (m || 1) - 1, d || 1);
      })()
    : new Date();
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
    .format(date)
    .replace(/\.$/, '');
}
