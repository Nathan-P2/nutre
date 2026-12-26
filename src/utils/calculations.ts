import type { DailyLog, UserProfile } from '../types';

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
 * 6 checkpoints de hidratação distribuídos na rotina real do Nathan:
 * 09:30 Acordar | 11:00 Pré-treino | 13:30 Pós-treino | 16:00 Tarde | 18:30 Fim de tarde | 21:00 Noite
 */
export function getWaterCheckpoints(
  targetMl: number,
  isTrainingDay = true
): WaterCheckpoint[] {
  const safeTarget = Math.max(1000, Math.round(targetMl));
  const ratios: Array<{
    id: string;
    time: string;
    label: string;
    shortLabel: string;
    ratio: number;
  }> = [
    { id: 'wake', time: '09:30', label: 'Ao acordar', shortLabel: '09:30', ratio: 0.12 },
    { id: 'pre-workout', time: '11:00', label: 'Pré-treino', shortLabel: '11:00', ratio: 0.25 },
    {
      id: 'post-workout',
      time: '13:30',
      label: isTrainingDay ? 'Pós-treino' : 'Almoço',
      shortLabel: '13:30',
      ratio: isTrainingDay ? 0.54 : 0.46,
    },
    { id: 'afternoon', time: '16:00', label: 'Tarde', shortLabel: '16:00', ratio: 0.72 },
    { id: 'evening', time: '18:30', label: 'Fim de tarde', shortLabel: '18:30', ratio: 0.88 },
    { id: 'night', time: '21:00', label: 'Noite', shortLabel: '21:00', ratio: 1.0 },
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
  now: Date = new Date()
): HydrationPaceStatus {
  const checkpoints = getWaterCheckpoints(targetMl, isTrainingDay);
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

  const startMin = parseTimeToMinutes('09:25');
  const endMin = parseTimeToMinutes('21:00');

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

  if (nowMin < parseTimeToMinutes('09:30')) {
    return {
      status: 'on_track',
      label: 'Bom início',
      message: `Primeiro alvo às 09:30 (${checkpoints[0].targetMl} ml).`,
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
