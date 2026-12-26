import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import {
  Bell,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  Flame,
  Pencil,
  Pill,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import type { SupplementItem } from '../../types';
import type { NutreStore } from '../../store/useNutreStore';
import {
  AnimatedNumber,
  BottomSheet,
  Collapsible,
  EASE,
  SupplementGlyph,
  getSupplementSoftBg,
  useNutreUI,
} from '../ui';
import { IphoneRemindersSheet } from './IphoneRemindersSheet';

interface SupplementsViewProps {
  store: NutreStore;
}

const COLOR_SWATCHES = [
  '#8B5CF6',
  '#F59E0B',
  '#EAB308',
  '#06B6D4',
  '#10B981',
  '#F43F5E',
  '#3B82F6',
];

const SLOT_PRESETS = [
  'Café da manhã',
  'Almoço da mãe',
  'Lanche da tarde',
  'Jantar',
  'Antes de dormir',
];

interface SupplementFormState {
  name: string;
  dose: string;
  scheduledTime: string;
  slotLabel: string;
  reason: string;
  proteinBonusGrams: string;
  caloriesBonus: string;
  stockRemaining: string;
  stockUnit: string;
  lowStockThreshold: string;
  color: string;
  enabled: boolean;
}

const EMPTY_FORM: SupplementFormState = {
  name: '',
  dose: '1 cápsula',
  scheduledTime: '10:00',
  slotLabel: 'Café da manhã',
  reason: '',
  proteinBonusGrams: '',
  caloriesBonus: '',
  stockRemaining: '30',
  stockUnit: 'doses',
  lowStockThreshold: '7',
  color: '#10B981',
  enabled: true,
};

function formFromItem(item: SupplementItem): SupplementFormState {
  return {
    name: item.name,
    dose: item.dose,
    scheduledTime: item.scheduledTime,
    slotLabel: item.slotLabel,
    reason: item.reason,
    proteinBonusGrams: item.proteinBonusGrams ? String(item.proteinBonusGrams) : '',
    caloriesBonus: item.caloriesBonus ? String(item.caloriesBonus) : '',
    stockRemaining: item.stockRemaining !== undefined ? String(item.stockRemaining) : '',
    stockUnit: item.stockUnit ?? 'doses',
    lowStockThreshold: item.lowStockThreshold !== undefined ? String(item.lowStockThreshold) : '7',
    color: item.color || '#10B981',
    enabled: item.enabled,
  };
}

function getCurrentMinutes(): number {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

function parseTimeMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

function formatCompactDose(dose: string): string {
  return dose.replace(/\s*\(([^)]+)\)\s*/g, ' · $1').replace(/\s+/g, ' ').trim();
}

function normalizeNameKey(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

function SupplementCheckCircle({
  checked,
  isPastDue,
  reducedMotion,
}: {
  checked: boolean;
  isPastDue: boolean;
  reducedMotion: boolean;
}) {
  return (
    <span
      className={`w-7 h-7 rounded-full flex items-center justify-center transition-[background-color,border-color,transform] duration-200 ${
        checked
          ? 'bg-[var(--accent-solid)] border-[2px] border-[var(--accent-solid)] text-white'
          : isPastDue
            ? 'border-[2px] border-[var(--amber)]/75 bg-[var(--amber-soft)]/50'
            : 'border-[2px] border-[var(--border-strong)] bg-transparent'
      }`}
    >
      <AnimatePresence initial={false}>
        {checked && (
          <svg
            viewBox="0 0 16 16"
            className="w-4 h-4"
            fill="none"
            aria-hidden="true"
          >
            <m.path
              d="M3.2 8.4L6.4 11.6L12.8 4.8"
              stroke="currentColor"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength={100}
              strokeDasharray={100}
              initial={{ strokeDashoffset: reducedMotion ? 0 : 100 }}
              animate={{ strokeDashoffset: 0 }}
              exit={{ strokeDashoffset: reducedMotion ? 0 : 100 }}
              transition={{
                duration: reducedMotion ? 0.08 : 0.2,
                ease: EASE.outQuint,
              }}
            />
          </svg>
        )}
      </AnimatePresence>
    </span>
  );
}

export function SupplementsView({ store }: SupplementsViewProps) {
  const { showToast, navigateTab } = useNutreUI();
  const prefersReducedMotion = Boolean(useReducedMotion());

  const [sheetOpen, setSheetOpen] = useState(false);
  const [remindersSheetOpen, setRemindersSheetOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<SupplementFormState>(EMPTY_FORM);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [nowMinutes, setNowMinutes] = useState<number>(() => getCurrentMinutes());

  useEffect(() => {
    const interval = window.setInterval(() => setNowMinutes(getCurrentMinutes()), 60_000);
    return () => window.clearInterval(interval);
  }, []);

  const takenSet = useMemo(
    () => new Set(store.todayLog.takenSupplementIds),
    [store.todayLog.takenSupplementIds],
  );

  const enabledSupplements = useMemo(
    () => store.supplements.filter((s) => s.enabled),
    [store.supplements],
  );

  const disabledSupplements = useMemo(
    () => store.supplements.filter((s) => !s.enabled),
    [store.supplements],
  );

  const takenTodayCount = useMemo(
    () => enabledSupplements.filter((s) => takenSet.has(s.id)).length,
    [enabledSupplements, takenSet],
  );

  const totalEnabledCount = enabledSupplements.length;
  const remainingToday = Math.max(0, totalEnabledCount - takenTodayCount);
  const allTakenToday = totalEnabledCount > 0 && takenTodayCount === totalEnabledCount;
  const progressPct =
    totalEnabledCount > 0 ? Math.round((takenTodayCount / totalEnabledCount) * 100) : 0;

  // Compact Adherence Ring (52x52)
  const ringRadius = 21;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressPct / 100);

  const shoppingNamesKeySet = useMemo(
    () => new Set(store.shoppingList.map((i) => normalizeNameKey(i.name))),
    [store.shoppingList],
  );

  const routineGroups = useMemo(() => {
    const groups = new Map<
      string,
      { key: string; time: string; slotLabel: string; items: SupplementItem[] }
    >();

    const sorted = enabledSupplements.slice().sort((a, b) => {
      const timeCmp = a.scheduledTime.localeCompare(b.scheduledTime);
      if (timeCmp !== 0) return timeCmp;
      return a.name.localeCompare(b.name, 'pt-BR');
    });

    for (const item of sorted) {
      const key = `${item.scheduledTime}::${item.slotLabel}`;
      const existing = groups.get(key);
      if (existing) {
        existing.items.push(item);
      } else {
        groups.set(key, {
          key,
          time: item.scheduledTime,
          slotLabel: item.slotLabel,
          items: [item],
        });
      }
    }

    return Array.from(groups.values());
  }, [enabledSupplements]);

  // Next scheduled pending slot for Hero subtitle
  const nextPendingGroup = useMemo(() => {
    const pendingGroups = routineGroups.filter((group) =>
      group.items.some((item) => !takenSet.has(item.id)),
    );
    if (pendingGroups.length === 0) return null;
    const upcoming = pendingGroups.find(
      (group) => parseTimeMinutes(group.time) >= nowMinutes,
    );
    return upcoming ?? pendingGroups[0];
  }, [routineGroups, takenSet, nowMinutes]);

  const openCreateSheet = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setSheetOpen(true);
  };

  const openEditSheet = (item: SupplementItem) => {
    setEditingId(item.id);
    setForm(formFromItem(item));
    setSheetOpen(true);
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = form.name.trim();
    if (!trimmedName) return;

    const proteinBonus = Number(form.proteinBonusGrams);
    const caloriesBonus = Number(form.caloriesBonus);
    const stockRemaining =
      form.stockRemaining.trim() !== ''
        ? Math.max(0, Math.round(Number(form.stockRemaining)))
        : undefined;
    const lowStockThreshold =
      form.lowStockThreshold.trim() !== ''
        ? Math.max(1, Math.round(Number(form.lowStockThreshold)))
        : 7;

    const payload = {
      name: trimmedName,
      dose: form.dose.trim() || '1 dose',
      scheduledTime: form.scheduledTime || '10:00',
      slotLabel: form.slotLabel.trim() || 'Rotina diária',
      reason: form.reason.trim() || 'Uso diário contínuo conforme sua rotina.',
      proteinBonusGrams:
        Number.isFinite(proteinBonus) && proteinBonus > 0 ? proteinBonus : undefined,
      caloriesBonus:
        Number.isFinite(caloriesBonus) && caloriesBonus > 0 ? caloriesBonus : undefined,
      stockRemaining:
        stockRemaining !== undefined && Number.isFinite(stockRemaining)
          ? stockRemaining
          : undefined,
      stockUnit: form.stockUnit.trim() || 'doses',
      lowStockThreshold,
      color: form.color,
      enabled: form.enabled,
    };

    if (editingId) {
      store.updateSupplement(editingId, payload);
      showToast({ message: `${trimmedName} atualizado`, tone: 'success' });
    } else {
      store.addSupplement(payload);
      showToast({ message: `${trimmedName} adicionado à rotina`, tone: 'success' });
    }
    setSheetOpen(false);
  };

  const handleBatchMarkGroup = (
    group: { time: string; slotLabel: string; items: SupplementItem[] },
    pendingIds: string[],
  ) => {
    if (pendingIds.length === 0) return;
    store.markSupplementsTaken(pendingIds);
    showToast({
      message: `${pendingIds.length} suplementos marcados (${group.time})`,
      tone: 'success',
      actionLabel: 'Desfazer',
      onAction: () => {
        for (const id of pendingIds) {
          store.toggleSupplement(id);
        }
      },
    });
  };

  const handleBuySupplement = (item: SupplementItem) => {
    const qtyLabel = item.stockUnit ? `1 pote (${item.dose})` : '1 pote';
    const result = store.addManualShoppingItem(item.name, qtyLabel, 'suplementos');
    showToast({
      message:
        result === 'exists'
          ? `${item.name} já está no Mercado`
          : `${item.name} adicionado ao Mercado`,
      tone: 'success',
      actionLabel: 'Ver Mercado →',
      onAction: () => navigateTab('shopping'),
    });
  };

  const handleRestock = (item: SupplementItem, addUnits: number) => {
    store.restockSupplement(item.id, addUnits);
    showToast({
      message: `+${addUnits} ${item.stockUnit ?? 'doses'} repostas em ${item.name}`,
      tone: 'success',
    });
  };

  const streakDays = store.supplementStreakDays;

  return (
    <div className="px-4 pt-safe pb-8 space-y-5">
      {/* Clean Header (Zero instructional filler subtitle) */}
      <header className="pt-2 flex items-center justify-between gap-3">
        <h1 className="text-[28px] font-bold tracking-[-0.03em] leading-[1.12] text-[var(--text)]">
          Suplementos
        </h1>
        <button
          type="button"
          onClick={openCreateSheet}
          className="min-h-[44px] px-4 rounded-full bg-[var(--accent-solid)] text-white text-[13.5px] font-semibold flex items-center gap-1.5 shadow-sm nutre-press"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
          <span>Novo</span>
        </button>
      </header>

      {/* Decluttered Adherence Hero Card */}
      <section className="nutre-card p-4 flex items-center justify-between gap-3.5">
        <div className="flex items-center gap-3.5 min-w-0">
          {/* Compact SVG Adherence Ring (52x52, GPU stroke-dashoffset only) */}
          <div
            className="relative w-[52px] h-[52px] shrink-0 flex items-center justify-center"
            aria-label={`${takenTodayCount} de ${totalEnabledCount} suplementos tomados hoje`}
          >
            <svg viewBox="0 0 52 52" className="w-[52px] h-[52px] -rotate-90" aria-hidden="true">
              <circle
                cx="26"
                cy="26"
                r={ringRadius}
                fill="none"
                stroke="var(--surface-2)"
                strokeWidth="4.4"
              />
              <circle
                cx="26"
                cy="26"
                r={ringRadius}
                fill="none"
                stroke={allTakenToday ? 'var(--accent)' : 'var(--violet)'}
                strokeWidth="4.4"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="transition-[stroke-dashoffset,stroke] duration-300 ease-out"
              />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center font-rounded nutre-tabular text-[13px] font-extrabold text-[var(--text)]">
              <AnimatedNumber value={takenTodayCount} />/{totalEnabledCount}
            </span>
          </div>

          <div className="min-w-0">
            <p className="text-[16.5px] font-bold tracking-[-0.02em] text-[var(--text)] leading-snug font-rounded nutre-tabular">
              {totalEnabledCount === 0 ? (
                'Rotina livre'
              ) : allTakenToday ? (
                'Dia fechado'
              ) : remainingToday === 1 ? (
                'Falta 1 hoje'
              ) : (
                <>
                  Faltam <AnimatedNumber value={remainingToday} /> hoje
                </>
              )}
            </p>
            <p className="text-[13px] text-[var(--text-secondary)] mt-0.5 truncate">
              {totalEnabledCount === 0
                ? 'Adicione seus suplementos abaixo'
                : allTakenToday
                  ? 'Todos tomados hoje ✓'
                  : nextPendingGroup
                    ? `Próximo: ${nextPendingGroup.time} · ${nextPendingGroup.slotLabel}`
                    : 'Todos tomados hoje ✓'}
            </p>
          </div>
        </div>

        {/* Empathic Streak Pill — Hidden when streakDays === 0 (zero guilt) */}
        {streakDays > 0 && (
          <div
            className="shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--amber-soft)] text-[var(--amber)] font-rounded nutre-tabular text-[13px] font-bold"
            aria-label={`Sequência de ${streakDays} dias`}
          >
            <Flame className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              <AnimatedNumber value={streakDays} />d
            </span>
          </div>
        )}
      </section>

      {/* Routine Timeline in Apple Health Medications insetGrouped Style */}
      {routineGroups.length === 0 ? (
        <section className="nutre-card p-6 text-center space-y-3.5">
          <div className="w-12 h-12 rounded-full bg-[var(--violet-soft)] text-[var(--violet)] mx-auto flex items-center justify-center">
            <Pill className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <p className="text-[16px] font-semibold text-[var(--text)]">
              Nenhum suplemento ativo
            </p>
            <p className="text-[13px] text-[var(--text-secondary)]">
              Cadastre seus suplementos por horário para marcar em 1 toque.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateSheet}
            className="min-h-[44px] px-5 rounded-full bg-[var(--accent-solid)] text-white font-semibold text-[13.5px] nutre-press"
          >
            + Adicionar suplemento
          </button>
        </section>
      ) : (
        <div className="space-y-5">
          {routineGroups.map((group) => {
            const pendingInGroup = group.items.filter((item) => !takenSet.has(item.id));
            const canBatchCheck = pendingInGroup.length >= 2;

            return (
              <section key={group.key}>
                {/* External Time Header + Optional 1-Tap Batch Check */}
                <div className="px-4 mb-1.5 flex items-center justify-between gap-2 min-h-[32px]">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-rounded nutre-tabular text-[13px] font-bold text-[var(--text)]">
                      {group.time}
                    </span>
                    <span className="text-[var(--muted)] text-[12px]" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-[12.5px] font-medium text-[var(--muted)] truncate">
                      {group.slotLabel}
                    </span>
                  </div>

                  {canBatchCheck && (
                    <button
                      type="button"
                      onClick={() =>
                        handleBatchMarkGroup(
                          group,
                          pendingInGroup.map((i) => i.id),
                        )
                      }
                      className="min-h-[44px] -my-2 -mr-2 px-3 rounded-full text-[12.5px] font-semibold text-[var(--accent)] inline-flex items-center gap-1 shrink-0 nutre-press"
                    >
                      <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Marcar todos</span>
                    </button>
                  )}
                </div>

                {/* insetGrouped Medication Rows */}
                <div className="nutre-inset-group">
                  {group.items.map((item) => {
                    const isTaken = takenSet.has(item.id);
                    const isExpanded = expandedId === item.id;
                    const hasStock = item.stockRemaining !== undefined;
                    const threshold = item.lowStockThreshold ?? 7;
                    const stockVal = item.stockRemaining ?? 0;
                    const isLowStock = hasStock && stockVal <= threshold;
                    const stockMaxRef = Math.max(stockVal, threshold * 4, 30);
                    const stockRatio = Math.max(0.04, Math.min(1, stockVal / stockMaxRef));
                    const isPastDue = !isTaken && nowMinutes >= parseTimeMinutes(item.scheduledTime);
                    const alreadyInCart = shoppingNamesKeySet.has(normalizeNameKey(item.name));
                    const isConfirmingDelete = confirmDeleteId === item.id;
                    const compactDose = formatCompactDose(item.dose);

                    const toggleExpand = () => {
                      setConfirmDeleteId(null);
                      setExpandedId((prev) => (prev === item.id ? null : item.id));
                    };

                    return (
                      <article
                        key={item.id}
                        className="nutre-inset-row nutre-inset-row-icon"
                      >
                        {/* Clean 2-Line Collapsed Row (Zero Stock-Bar Clutter) */}
                        <div className="flex items-center gap-2 pl-4 pr-3 py-1.5">
                          {/* Combined Left Icon + Center Info Disclosure Button (>=56px target) */}
                          <button
                            type="button"
                            onClick={toggleExpand}
                            aria-expanded={isExpanded}
                            className="flex-1 min-w-0 min-h-[56px] flex items-center gap-3 text-left py-1.5"
                          >
                            <span
                              className="w-10 h-10 rounded-full shrink-0 flex items-center justify-center"
                              style={{ backgroundColor: getSupplementSoftBg(item.color, 0.16) }}
                              aria-hidden="true"
                            >
                              <SupplementGlyph item={item} size={19} />
                            </span>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <h3
                                  className={`text-[15.5px] font-semibold leading-snug truncate transition-opacity duration-200 ${
                                    isTaken
                                      ? 'line-through opacity-50 text-[var(--muted)]'
                                      : 'text-[var(--text)]'
                                  }`}
                                >
                                  {item.name}
                                </h3>
                                {item.proteinBonusGrams ? (
                                  <span className="shrink-0 px-1.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] font-rounded nutre-tabular text-[10.5px] font-bold">
                                    +{item.proteinBonusGrams}g
                                  </span>
                                ) : null}
                              </div>

                              <div className="flex items-center gap-2 mt-0.5 min-w-0">
                                <span className="text-[12.5px] text-[var(--text-secondary)] truncate">
                                  {compactDose}
                                </span>
                                {isLowStock && (
                                  <span className="shrink-0 px-2 py-0.5 rounded-full bg-[var(--amber-soft)] text-[var(--amber)] font-rounded nutre-tabular text-[11px] font-bold">
                                    Restam {stockVal}
                                  </span>
                                )}
                              </div>
                            </div>

                            <ChevronDown
                              className={`w-4 h-4 text-[var(--muted)] shrink-0 transition-transform duration-200 ${
                                isExpanded ? 'rotate-180' : 'rotate-0'
                              }`}
                              aria-hidden="true"
                            />
                          </button>

                          {/* Right: Apple Health 44x44 Circular Check Target */}
                          <button
                            type="button"
                            onClick={() => store.toggleSupplement(item.id)}
                            aria-pressed={isTaken}
                            aria-label={
                              isTaken
                                ? `Desmarcar ${item.name}`
                                : `Marcar ${item.name} como tomado`
                            }
                            className="w-11 h-11 -mr-1 flex items-center justify-center shrink-0 nutre-press"
                          >
                            <SupplementCheckCircle
                              checked={isTaken}
                              isPastDue={isPastDue}
                              reducedMotion={prefersReducedMotion}
                            />
                          </button>
                        </div>

                        {/* Low-Stock Quick Buy Row when collapsed */}
                        {isLowStock && !isExpanded && (
                          <div className="pl-[68px] pr-4 pb-2.5 -mt-1 flex items-center justify-between gap-2">
                            <span className="text-[12px] font-medium text-[var(--amber)]">
                              Estoque acabando
                            </span>
                            <button
                              type="button"
                              onClick={() => handleBuySupplement(item)}
                              className={`min-h-[44px] inline-flex items-center gap-1.5 px-3.5 rounded-full text-[12.5px] font-bold nutre-press ${
                                alreadyInCart
                                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                                  : 'bg-[var(--amber-soft)] text-[var(--amber)]'
                              }`}
                            >
                              <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{alreadyInCart ? 'No Mercado ✓' : '+ Comprar'}</span>
                            </button>
                          </div>
                        )}

                        {/* Progressive Disclosure Details inside Shared <Collapsible> */}
                        <Collapsible open={isExpanded}>
                          <div className="pl-[68px] pr-4 pb-4 pt-0.5 space-y-3.5">
                            {item.reason && (
                              <p className="text-[13px] leading-relaxed text-[var(--text-secondary)]">
                                {item.reason}
                              </p>
                            )}

                            {item.id === 'whey' && store.wheyCoveredByMeal && (
                              <p className="text-[12px] text-[var(--accent)] font-medium">
                                Já contado no seu Upgrade de Whey de hoje (sem soma dupla).
                              </p>
                            )}

                            {/* Stock Info + GPU scaleX Progress Bar + Quick Restock */}
                            {hasStock && (
                              <div className="space-y-2.5">
                                <div className="space-y-1.5">
                                  <div className="flex items-center justify-between gap-2 text-[12px]">
                                    <span className="text-[var(--muted)] font-medium">
                                      Estoque atual
                                    </span>
                                    <span
                                      className={`font-rounded nutre-tabular font-semibold ${
                                        isLowStock
                                          ? 'text-[var(--amber)]'
                                          : 'text-[var(--text-secondary)]'
                                      }`}
                                    >
                                      {stockVal} {item.stockUnit ?? 'doses'}
                                    </span>
                                  </div>
                                  <div className="h-1.5 w-full rounded-full bg-[var(--surface-2)] overflow-hidden">
                                    <div
                                      className="h-full w-full rounded-full origin-left transition-transform duration-300 ease-out"
                                      style={{
                                        transform: `scaleX(${stockRatio})`,
                                        backgroundColor: isLowStock
                                          ? 'var(--amber)'
                                          : 'var(--accent)',
                                      }}
                                    />
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-[12px] font-medium text-[var(--muted)] mr-0.5">
                                    Repor:
                                  </span>
                                  {[15, 30, 60].map((qty) => (
                                    <button
                                      key={qty}
                                      type="button"
                                      onClick={() => handleRestock(item, qty)}
                                      className="min-h-[44px] px-3.5 rounded-full bg-[var(--surface-2)] text-[var(--accent)] font-rounded nutre-tabular text-[12.5px] font-bold nutre-press"
                                    >
                                      +{qty}
                                    </button>
                                  ))}
                                  <button
                                    type="button"
                                    onClick={() => handleBuySupplement(item)}
                                    className={`ml-auto min-h-[44px] inline-flex items-center gap-1.5 px-3.5 rounded-full text-[12.5px] font-bold nutre-press ${
                                      alreadyInCart
                                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                                        : isLowStock
                                          ? 'bg-[var(--amber-soft)] text-[var(--amber)]'
                                          : 'bg-[var(--surface-2)] text-[var(--text-secondary)]'
                                    }`}
                                  >
                                    <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>{alreadyInCart ? 'No Mercado ✓' : '+ Comprar'}</span>
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Edit / Delete Controls (>=44px tap height) */}
                            {!isConfirmingDelete ? (
                              <div className="flex items-center gap-2 pt-0.5">
                                <button
                                  type="button"
                                  onClick={() => openEditSheet(item)}
                                  className="min-h-[44px] px-3 -ml-3 rounded-full inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--text-secondary)] nutre-press"
                                >
                                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Editar</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(item.id)}
                                  className="min-h-[44px] px-3 rounded-full inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--danger)] nutre-press"
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Excluir</span>
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--danger-soft)] px-3.5 py-2">
                                <span className="text-[12.5px] font-semibold text-[var(--danger)]">
                                  Remover da rotina?
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      store.deleteSupplement(item.id);
                                      setConfirmDeleteId(null);
                                      setExpandedId(null);
                                      showToast({
                                        message: `${item.name} removido`,
                                        tone: 'neutral',
                                      });
                                    }}
                                    className="min-h-[44px] px-3.5 rounded-full bg-[var(--danger)] text-white text-[12.5px] font-bold nutre-press"
                                  >
                                    Remover
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="min-h-[44px] px-3 rounded-full text-[12.5px] font-semibold text-[var(--text-secondary)] nutre-press"
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        </Collapsible>
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Paused Supplements (if any) */}
      {disabledSupplements.length > 0 && (
        <section>
          <h2 className="nutre-section-header">Pausados ({disabledSupplements.length})</h2>
          <div className="nutre-inset-group">
            {disabledSupplements.map((item) => (
              <div
                key={item.id}
                className="nutre-inset-row px-4 py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 opacity-75">
                  <p className="text-[14.5px] font-semibold text-[var(--text)] truncate">
                    {item.name}
                  </p>
                  <p className="text-[12px] text-[var(--muted)] font-rounded nutre-tabular">
                    {item.scheduledTime} · {formatCompactDose(item.dose)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    store.updateSupplement(item.id, { enabled: true });
                    showToast({ message: `${item.name} reativado`, tone: 'success' });
                  }}
                  className="min-h-[44px] px-4 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[12.5px] font-bold shrink-0 nutre-press"
                >
                  Reativar
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Single Clean Row for "Lembretes no iPhone" -> Opens Dedicated BottomSheet */}
      <section>
        <div className="nutre-inset-group">
          <button
            type="button"
            onClick={() => setRemindersSheetOpen(true)}
            className="w-full min-h-[60px] px-4 py-3.5 flex items-center gap-3 text-left active:bg-[var(--surface-2)]/50 transition-colors duration-150"
          >
            <span className="w-10 h-10 rounded-full bg-[var(--water-soft)] text-[var(--water)] flex items-center justify-center shrink-0">
              <Bell className="w-[18px] h-[18px]" aria-hidden="true" />
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-[15px] font-semibold text-[var(--text)] leading-snug">
                Lembretes no iPhone
              </p>
              <p className="text-[12.5px] text-[var(--muted)] mt-0.5">
                Calendário · Atalhos
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-[var(--muted)] shrink-0" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Dedicated iPhone Reminders BottomSheet */}
      <IphoneRemindersSheet
        open={remindersSheetOpen}
        onClose={() => setRemindersSheetOpen(false)}
        store={store}
      />

      {/* Add / Edit Supplement Shared BottomSheet (drag-to-dismiss, >=16px inputs, Escape, scroll-lock) */}
      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        ariaLabel={editingId ? 'Editar suplemento' : 'Novo suplemento'}
        header={
          <div className="px-5 pb-3 pt-1 flex items-center justify-between gap-3">
            <h2 className="text-[20px] font-bold tracking-[-0.02em] text-[var(--text)]">
              {editingId ? 'Editar suplemento' : 'Novo suplemento'}
            </h2>
            <button
              type="button"
              onClick={() => setSheetOpen(false)}
              aria-label="Fechar"
              className="w-11 h-11 -mr-1.5 rounded-full bg-[var(--surface-2)] flex items-center justify-center text-[var(--muted)] nutre-press"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        }
        footer={
          <div className="px-5 py-3">
            <button
              type="submit"
              form="supplement-form"
              disabled={!form.name.trim()}
              className="w-full h-12 rounded-[16px] bg-[var(--accent-solid)] disabled:opacity-40 text-white font-semibold text-[15px] nutre-press"
            >
              {editingId ? 'Salvar alterações' : 'Adicionar suplemento'}
            </button>
          </div>
        }
      >
        <form
          id="supplement-form"
          onSubmit={handleSaveForm}
          className="px-5 pb-6 space-y-4"
        >
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--muted)] mb-1.5">
              Nome do suplemento
            </label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Ex: Magnésio Dimalato"
              className="w-full h-11 rounded-[14px] bg-[var(--surface-2)] px-3.5 text-[16px] text-[var(--text)] placeholder:text-[var(--muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--muted)] mb-1.5">
                Dose
              </label>
              <input
                type="text"
                value={form.dose}
                onChange={(e) => setForm({ ...form, dose: e.target.value })}
                placeholder="Ex: 2 cápsulas"
                className="w-full h-11 rounded-[14px] bg-[var(--surface-2)] px-3.5 text-[16px] text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--muted)] mb-1.5">
                Horário
              </label>
              <input
                type="time"
                value={form.scheduledTime}
                onChange={(e) => setForm({ ...form, scheduledTime: e.target.value })}
                className="w-full h-11 rounded-[14px] bg-[var(--surface-2)] px-3.5 text-[16px] text-[var(--text)] font-rounded nutre-tabular focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--muted)] mb-1.5">
              Momento da rotina
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {SLOT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setForm({ ...form, slotLabel: preset })}
                  className={`min-h-[40px] px-3.5 rounded-full text-[12.5px] font-semibold nutre-press transition-colors duration-150 ${
                    form.slotLabel === preset
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'bg-[var(--surface-2)] text-[var(--text-secondary)]'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={form.slotLabel}
              onChange={(e) => setForm({ ...form, slotLabel: e.target.value })}
              placeholder="Ex: Almoço da mãe"
              className="w-full h-11 rounded-[14px] bg-[var(--surface-2)] px-3.5 text-[16px] text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--muted)] mb-1.5">
              Dica prática de absorção
            </label>
            <input
              type="text"
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              placeholder="Ex: Tomar junto com a gordura do almoço"
              className="w-full h-11 rounded-[14px] bg-[var(--surface-2)] px-3.5 text-[16px] text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--muted)] mb-1.5">
                Estoque
              </label>
              <input
                type="number"
                min={0}
                inputMode="numeric"
                value={form.stockRemaining}
                onChange={(e) => setForm({ ...form, stockRemaining: e.target.value })}
                placeholder="30"
                className="w-full h-11 rounded-[14px] bg-[var(--surface-2)] px-3 text-[16px] text-[var(--text)] font-rounded nutre-tabular focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--muted)] mb-1.5">
                Unidade
              </label>
              <input
                type="text"
                value={form.stockUnit}
                onChange={(e) => setForm({ ...form, stockUnit: e.target.value })}
                placeholder="doses"
                className="w-full h-11 rounded-[14px] bg-[var(--surface-2)] px-3 text-[16px] text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--muted)] mb-1.5">
                Avisar ≤
              </label>
              <input
                type="number"
                min={1}
                inputMode="numeric"
                value={form.lowStockThreshold}
                onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })}
                placeholder="7"
                className="w-full h-11 rounded-[14px] bg-[var(--surface-2)] px-3 text-[16px] text-[var(--text)] font-rounded nutre-tabular focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--muted)] mb-1.5">
                Bônus proteína (g)
              </label>
              <input
                type="number"
                min={0}
                inputMode="numeric"
                value={form.proteinBonusGrams}
                onChange={(e) => setForm({ ...form, proteinBonusGrams: e.target.value })}
                placeholder="Ex: 24"
                className="w-full h-11 rounded-[14px] bg-[var(--surface-2)] px-3.5 text-[16px] text-[var(--text)] font-rounded nutre-tabular focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--muted)] mb-1.5">
                Calorias (kcal)
              </label>
              <input
                type="number"
                min={0}
                inputMode="numeric"
                value={form.caloriesBonus}
                onChange={(e) => setForm({ ...form, caloriesBonus: e.target.value })}
                placeholder="Ex: 120"
                className="w-full h-11 rounded-[14px] bg-[var(--surface-2)] px-3.5 text-[16px] text-[var(--text)] font-rounded nutre-tabular focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
              />
            </div>
          </div>

          {/* Color Swatches & Active Toggle */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-0.5 flex-wrap">
              {COLOR_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setForm({ ...form, color: hex })}
                  aria-label={`Cor ${hex}`}
                  aria-pressed={form.color === hex}
                  className="w-11 h-11 rounded-full flex items-center justify-center nutre-press"
                >
                  <span
                    className={`w-7 h-7 rounded-full transition-transform duration-150 ${
                      form.color === hex
                        ? 'scale-110 ring-2 ring-[var(--text)] ring-offset-2 ring-offset-[var(--surface)]'
                        : ''
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                </button>
              ))}
            </div>

            {editingId && (
              <button
                type="button"
                onClick={() => setForm({ ...form, enabled: !form.enabled })}
                className={`min-h-[44px] px-4 rounded-full text-[13px] font-bold shrink-0 nutre-press ${
                  form.enabled
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'bg-[var(--surface-2)] text-[var(--muted)]'
                }`}
              >
                {form.enabled ? 'Ativo' : 'Pausado'}
              </button>
            )}
          </div>
        </form>
      </BottomSheet>
    </div>
  );
}
