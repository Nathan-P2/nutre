import type {
  ShoppingItem,
  SupermarketAisle,
  SupplementItem,
  UserProfile,
} from '../types';
import {
  calculateWaterTargetMl,
  getLocalDateKey,
  getWaterCheckpoints,
} from './calculations';

const FALLBACK_AISLE_META: Record<
  SupermarketAisle,
  { label: string; emoji: string; order: number }
> = {
  acougue_frios: { label: 'Açougue & Frios', emoji: '🥩', order: 1 },
  laticinios_ovos: { label: 'Laticínios & Ovos', emoji: '🥛', order: 2 },
  hortifruti: { label: 'Hortifrúti', emoji: '🍌', order: 3 },
  padaria_wraps: { label: 'Padaria & Wraps', emoji: '🌯', order: 4 },
  mercearia_graos: { label: 'Mercearia & Grãos', emoji: '🥫', order: 5 },
  suplementos: { label: 'Suplementos', emoji: '💊', order: 6 },
};

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function formatIcsLocalDateTime(dateKey: string, hhmm: string): string {
  const compactDate = dateKey.replace(/-/g, '');
  const [h = '09', m = '00'] = hhmm.split(':');
  return `${compactDate}T${h.padStart(2, '0')}${m.padStart(2, '0')}00`;
}

function addMinutesToTime(hhmm: string, deltaMinutes: number): string {
  const [hStr = '09', mStr = '00'] = hhmm.split(':');
  const total = Number(hStr) * 60 + Number(mStr) + deltaMinutes;
  const wrapped = ((total % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function formatDtstampUtc(now: Date = new Date()): string {
  const iso = now.toISOString().replace(/[-:]/g, '');
  return `${iso.slice(0, 15)}Z`;
}

interface IcsEventSpec {
  uid: string;
  time: string;
  durationMinutes: number;
  summary: string;
  description: string;
}

function buildVEvent(spec: IcsEventSpec, dateKey: string, dtstamp: string): string[] {
  const dtstart = formatIcsLocalDateTime(dateKey, spec.time);
  const dtend = formatIcsLocalDateTime(
    dateKey,
    addMinutesToTime(spec.time, spec.durationMinutes)
  );

  return [
    'BEGIN:VEVENT',
    `UID:${spec.uid}@nutre.app`,
    `DTSTAMP:${dtstamp}`,
    `DTSTART:${dtstart}`,
    `DTEND:${dtend}`,
    'RRULE:FREQ=DAILY',
    `SUMMARY:${escapeIcsText(spec.summary)}`,
    `DESCRIPTION:${escapeIcsText(spec.description)}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(spec.summary)}`,
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
  ];
}

/**
 * Gera um arquivo .ics (RFC 5545) com lembretes recorrentes diários
 * de hidratação e suplementos ativos, pronto para importar no Calendário do iPhone.
 */
export function generateRoutineIcs(
  profile: UserProfile,
  supplements: SupplementItem[],
  isTrainingDay = true
): string {
  const todayKey = getLocalDateKey();
  const dtstamp = formatDtstampUtc();
  const targetMl = calculateWaterTargetMl(profile, isTrainingDay);
  const checkpoints = getWaterCheckpoints(targetMl, isTrainingDay);

  const events: IcsEventSpec[] = [];

  // Checkpoints de água
  checkpoints.forEach((cp) => {
    events.push({
      uid: `nutre-water-${cp.id}`,
      time: cp.time,
      durationMinutes: 10,
      summary: `💧 Água Nutre — ${cp.label} (${cp.targetMl} ml acum.)`,
      description: `Meta do checkpoint ${cp.time}: beber ~${cp.stepMl} ml agora para chegar a ${cp.targetMl} ml de ${targetMl} ml hoje.`,
    });
  });

  // Suplementos ativos agrupados ou individuais (1 por suplemento ativo para controle claro)
  const activeSupplements = supplements.filter((item) => item.enabled);
  activeSupplements.forEach((sup) => {
    const bonusText = sup.proteinBonusGrams
      ? ` (+${sup.proteinBonusGrams}g proteína)`
      : '';
    events.push({
      uid: `nutre-sup-${sup.id}`,
      time: sup.scheduledTime || '10:00',
      durationMinutes: 10,
      summary: `💊 ${sup.name} — ${sup.dose}${bonusText}`,
      description: `${sup.slotLabel}: ${sup.reason}`,
    });
  });

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Nutre//Rotina Diaria iOS//PT-BR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Nutre — Água & Suplementos',
    'X-WR-CALDESC:Lembretes diários de hidratação e suplementos gerados pelo app Nutre.',
  ];

  events.forEach((ev) => {
    lines.push(...buildVEvent(ev, todayKey, dtstamp));
  });

  lines.push('END:VCALENDAR', '');
  return lines.join('\r\n');
}

export function downloadRoutineIcs(
  profile: UserProfile,
  supplements: SupplementItem[],
  isTrainingDay = true
): void {
  const content = generateRoutineIcs(profile, supplements, isTrainingDay);
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'nutre-lembretes-iphone.ics';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function getIosShortcutsGuide(
  profile: UserProfile,
  supplements: SupplementItem[]
): string {
  const active = supplements.filter((s) => s.enabled);
  const byTime = active.reduce<Record<string, string[]>>((acc, s) => {
    acc[s.scheduledTime] = acc[s.scheduledTime] || [];
    acc[s.scheduledTime].push(`${s.name} (${s.dose})`);
    return acc;
  }, {});

  const supLines = Object.entries(byTime)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([time, list]) => `• ${time}: ${list.join(' + ')}`)
    .join('\n');

  return [
    'Automação no app Atalhos (iOS 18 / iPhone 17 Pro):',
    '1. Abra o app "Atalhos" → aba "Automação" → "+" → "Hora do Dia".',
    '2. Marque "Diariamente" e "Executar Imediatamente".',
    '3. Adicione a ação "Mostrar Notificação" com o texto do horário:',
    `• ${profile.wakeTime || '09:30'}: 💧 Primeiro copo de água (450ml) — abrir Nutre`,
    supLines || '• 10:00 / 14:00 / 17:00: 💊 Conferir suplementos no Nutre',
  ].join('\n');
}

/**
 * Formata a lista de compras agrupada por corredor para colar no WhatsApp ou Notas do iPhone.
 */
export function formatShoppingListForShare(
  items: ShoppingItem[],
  aisleMeta: Record<
    SupermarketAisle,
    { label: string; emoji: string; order: number }
  > = FALLBACK_AISLE_META
): string {
  const pending = items.filter((item) => !item.checked);
  const checkedCount = items.length - pending.length;

  if (items.length === 0) {
    return '🛒 Lista de Compras — Nutre\nNenhum item na lista ainda.';
  }

  if (pending.length === 0) {
    return `🛒 Lista de Compras — Nutre\n✅ Todos os ${items.length} itens já estão no carrinho!`;
  }

  const grouped = new Map<SupermarketAisle, ShoppingItem[]>();
  pending.forEach((item) => {
    const list = grouped.get(item.aisle) ?? [];
    list.push(item);
    grouped.set(item.aisle, list);
  });

  const orderedAisles = Array.from(grouped.keys()).sort(
    (a, b) => (aisleMeta[a]?.order ?? 99) - (aisleMeta[b]?.order ?? 99)
  );

  const sections = orderedAisles.map((aisle) => {
    const meta = aisleMeta[aisle] ?? FALLBACK_AISLE_META[aisle];
    const aisleItems = grouped.get(aisle) ?? [];
    const lines = aisleItems.map((item) => {
      const qty = item.quantityText?.trim() ? ` — ${item.quantityText.trim()}` : '';
      return `  ☐ ${item.name}${qty}`;
    });
    return `${meta.emoji} *${meta.label}*\n${lines.join('\n')}`;
  });

  const footer =
    checkedCount > 0
      ? `\n\n✅ ${checkedCount} ${checkedCount === 1 ? 'item já marcado' : 'itens já marcados'} no carrinho.`
      : '';

  return `🛒 *Lista de Compras — Nutre*\n\n${sections.join('\n\n')}${footer}`;
}
