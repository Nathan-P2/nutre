import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Droplets,
  Flame,
  Pencil,
  Pill,
  Plus,
  ShoppingBag,
  Sparkles,
  Sun,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type { SupplementItem } from '../../types';
import type { NutreStore } from '../../store/useNutreStore';
import { downloadRoutineIcs, getIosShortcutsGuide } from '../../utils/icsExport';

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

function SupplementGlyph({ item }: { item: SupplementItem }) {
  const normalized = `${item.id} ${item.name}`.toLowerCase();
  if (normalized.includes('vitamina d') || normalized.includes('vitamina-d')) {
    return <Sun className="w-[19px] h-[19px]" style={{ color: item.color }} />;
  }
  if (normalized.includes('omega') || normalized.includes('ômega')) {
    return <Droplets className="w-[19px] h-[19px]" style={{ color: item.color }} />;
  }
  if (normalized.includes('whey')) {
    return <Zap className="w-[19px] h-[19px]" style={{ color: item.color }} />;
  }
  if (normalized.includes('creatina')) {
    return <Sparkles className="w-[19px] h-[19px]" style={{ color: item.color }} />;
  }
  return <Pill className="w-[19px] h-[19px]" style={{ color: item.color }} />;
}

export function SupplementsView({ store }: SupplementsViewProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<SupplementFormState>(EMPTY_FORM);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [shortcutsExpanded, setShortcutsExpanded] = useState(false);
  const [copiedShortcuts, setCopiedShortcuts] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [notifStatus, setNotifStatus] = useState<string | null>(null);
  const [nowMinutes, setNowMinutes] = useState<number>(() => getCurrentMinutes());

  useEffect(() => {
    const interval = window.setInterval(() => setNowMinutes(getCurrentMinutes()), 60_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!feedback) return;
    const t = window.setTimeout(() => setFeedback(null), 3200);
    return () => window.clearTimeout(t);
  }, [feedback]);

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

  // Compact Adherence Ring (48x48)
  const ringRadius = 19.5;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressPct / 100);

  const lowStockItems = useMemo(
    () =>
      enabledSupplements.filter(
        (s) =>
          s.stockRemaining !== undefined &&
          s.stockRemaining <= (s.lowStockThreshold ?? 7),
      ),
    [enabledSupplements],
  );

  const shoppingNamesLower = useMemo(
    () => new Set(store.shoppingList.map((i) => i.name.trim().toLowerCase())),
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
      setFeedback(`${trimmedName} atualizado.`);
    } else {
      store.addSupplement(payload);
      setFeedback(`${trimmedName} adicionado à rotina!`);
    }
    setSheetOpen(false);
  };

  const handleBuySupplement = (item: SupplementItem) => {
    const qtyLabel = item.stockUnit ? `1 pote (${item.dose})` : '1 pote';
    store.addManualShoppingItem(item.name, qtyLabel, 'suplementos');
    setFeedback(`${item.name} adicionado na aba Mercado.`);
  };

  const handleRestock = (item: SupplementItem, addUnits: number) => {
    store.restockSupplement(item.id, addUnits);
    setFeedback(`+${addUnits} ${item.stockUnit ?? 'doses'} repostas em ${item.name}!`);
  };

  const handleDownloadIcs = () => {
    downloadRoutineIcs(store.profile, store.supplements, store.todayLog.isTrainingDay);
    setFeedback('Calendário .ics baixado! Abra no iPhone para importar os alarmes diários.');
  };

  const handleCopyShortcutsGuide = async () => {
    const text = getIosShortcutsGuide(store.profile, store.supplements);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedShortcuts(true);
      window.setTimeout(() => setCopiedShortcuts(false), 2000);
    } catch {
      setFeedback('Copie os horários acima diretamente no app Atalhos.');
    }
  };

  const handleTestNotification = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifStatus(
        'No iPhone (iOS), notificações web ficam disponíveis após instalar o Nutre na Tela de Início (Safari → Compartilhar → Adicionar à Tela de Início). Para alarmes garantidos hoje, use o Calendário .ics ou Atalhos!',
      );
      return;
    }

    if (Notification.permission === 'denied') {
      setNotifStatus(
        'Notificações bloqueadas. Ative em Ajustes → Notificações → Nutre (quando instalado na Tela de Início), ou importe o Calendário .ics.',
      );
      return;
    }

    let permission: NotificationPermission = Notification.permission;
    if (permission === 'default') {
      try {
        permission = await Notification.requestPermission();
      } catch {
        setNotifStatus(
          'Não foi possível pedir permissão neste navegador. Instale na Tela de Início pelo Safari ou use o Calendário .ics.',
        );
        return;
      }
    }

    if (permission === 'granted') {
      try {
        new Notification('Nutre · Hora dos Suplementos 💊', {
          body: 'Notificação ativa! Mantenha sua sequência em dia com água e suplementos.',
          icon: '/icon-192.png',
        });
        setNotifStatus(
          'Notificação de teste disparada! Se não apareceu no topo, verifique o modo Foco do iPhone.',
        );
      } catch {
        setNotifStatus(
          'Permissão concedida! No iOS PWA, alertas em segundo plano funcionam melhor combinando o Calendário (.ics) ou o app Atalhos.',
        );
      }
    } else {
      setNotifStatus(
        'Permissão não concedida. O Calendário (.ics) e a automação do app Atalhos funcionam sem depender do navegador.',
      );
    }
  };

  const streakDays = store.supplementStreakDays;

  return (
    <div className="px-4 pt-safe pb-8 space-y-5">
      {/* Header */}
      <header className="pt-2 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-bold tracking-[-0.03em] leading-[1.12] text-[var(--text)]">
            Suplementos
          </h1>
          <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">
            Toque no item para dica e estoque
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateSheet}
          className="h-9 px-3.5 rounded-full bg-[var(--accent-solid)] text-white text-[13px] font-semibold flex items-center gap-1 shadow-sm nutre-press"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Novo</span>
        </button>
      </header>

      {/* Feedback Banner */}
      {feedback && (
        <div className="rounded-2xl bg-[var(--accent-soft)] px-3.5 py-2.5 flex items-start gap-2.5 text-[13px] text-[var(--accent)] spring-pop">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span className="font-semibold leading-snug">{feedback}</span>
        </div>
      )}

      {/* Compact Adherence Hero Card (~84px) */}
      <section className="nutre-card p-4 flex items-center justify-between gap-3.5">
        <div className="flex items-center gap-3.5 min-w-0">
          {/* Compact SVG Adherence Ring (48x48) */}
          <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 48 48" className="w-12 h-12 -rotate-90">
              <circle
                cx="24"
                cy="24"
                r={ringRadius}
                fill="none"
                stroke="var(--surface-2)"
                strokeWidth="4.4"
              />
              <circle
                cx="24"
                cy="24"
                r={ringRadius}
                fill="none"
                stroke={allTakenToday ? 'var(--accent)' : 'var(--violet)'}
                strokeWidth="4.4"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="transition-all duration-300 ease-out"
              />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center font-rounded text-[12.5px] font-extrabold text-[var(--text)]">
              {takenTodayCount}/{totalEnabledCount}
            </span>
          </div>

          <div className="min-w-0">
            <p className="text-[16px] font-bold tracking-[-0.02em] text-[var(--text)] leading-snug">
              {allTakenToday
                ? 'Protocolo completo!'
                : `Faltam ${remainingToday} hoje`}
            </p>
            {lowStockItems.length > 0 ? (
              <p className="text-[12px] font-semibold text-[var(--amber)] flex items-center gap-1 mt-0.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {lowStockItems.length}{' '}
                  {lowStockItems.length === 1 ? 'com estoque baixo' : 'com estoque baixo'}
                </span>
              </p>
            ) : (
              <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5 truncate">
                {allTakenToday
                  ? 'Todos os horários de hoje feitos'
                  : `${takenTodayCount} de ${totalEnabledCount} tomados hoje`}
              </p>
            )}
          </div>
        </div>

        {/* Clean Streak Pill */}
        <div className="shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--amber-soft)] text-[var(--amber)] font-rounded text-[13px] font-bold">
          <Flame className="w-3.5 h-3.5" />
          <span>{streakDays}d</span>
        </div>
      </section>

      {/* Routine Timeline in Apple Health Medications insetGrouped Style */}
      {routineGroups.length === 0 ? (
        <section className="nutre-card p-6 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-[var(--violet-soft)] text-[var(--violet)] mx-auto flex items-center justify-center">
            <Pill className="w-6 h-6" />
          </div>
          <p className="text-[15px] font-semibold text-[var(--text)]">
            Nenhum suplemento ativo na rotina
          </p>
          <button
            type="button"
            onClick={openCreateSheet}
            className="h-10 px-4 rounded-full bg-[var(--accent-solid)] text-white font-semibold text-[13px] nutre-press"
          >
            + Adicionar suplemento
          </button>
        </section>
      ) : (
        <div className="space-y-4">
          {routineGroups.map((group) => (
            <section key={group.key}>
              {/* External Time Header */}
              <div className="px-4 mb-1.5 flex items-center gap-1.5">
                <span className="font-rounded text-[13px] font-bold text-[var(--text)]">
                  {group.time}
                </span>
                <span className="text-[var(--muted)] text-[12px]">·</span>
                <span className="text-[12.5px] font-medium text-[var(--muted)] truncate">
                  {group.slotLabel}
                </span>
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
                  const stockBarPct = Math.max(
                    4,
                    Math.min(100, Math.round((stockVal / stockMaxRef) * 100)),
                  );
                  const isPastDue = !isTaken && nowMinutes >= parseTimeMinutes(item.scheduledTime);
                  const alreadyInCart = shoppingNamesLower.has(item.name.trim().toLowerCase());
                  const isConfirmingDelete = confirmDeleteId === item.id;

                  return (
                    <article
                      key={item.id}
                      className="nutre-inset-row nutre-inset-row-icon"
                    >
                      {/* Compact Primary Row (~70px closed) */}
                      <div className="flex items-center gap-3 px-4 py-3">
                        {/* Left: Pharmaceutical Form Icon in Soft Colored Circle */}
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedId((prev) => (prev === item.id ? null : item.id))
                          }
                          aria-label={`Ver detalhes de ${item.name}`}
                          className="w-10 h-10 rounded-full shrink-0 flex items-center justify-center nutre-press"
                          style={{ backgroundColor: `${item.color}24` }}
                        >
                          <SupplementGlyph item={item} />
                        </button>

                        {/* Center: Tappable Info Area (Progressive Disclosure) */}
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedId((prev) => (prev === item.id ? null : item.id))
                          }
                          className="flex-1 min-w-0 text-left py-0.5"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <h3
                              className={`text-[15.5px] font-semibold leading-snug truncate transition-opacity ${
                                isTaken
                                  ? 'line-through opacity-50 text-[var(--muted)]'
                                  : 'text-[var(--text)]'
                              }`}
                            >
                              {item.name}
                            </h3>
                            {item.proteinBonusGrams ? (
                              <span className="shrink-0 px-1.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] font-rounded text-[10.5px] font-bold">
                                +{item.proteinBonusGrams}g
                              </span>
                            ) : null}
                          </div>

                          <div className="flex items-center gap-x-2 gap-y-0.5 mt-0.5 flex-wrap">
                            <span className="text-[12px] text-[var(--text-secondary)]">
                              {item.dose}
                            </span>

                            {hasStock && (
                              <span className="inline-flex items-center gap-1.5 shrink-0">
                                <span
                                  className={`font-rounded text-[11.5px] font-semibold ${
                                    isLowStock ? 'text-[var(--amber)]' : 'text-[var(--muted)]'
                                  }`}
                                >
                                  {stockVal} {item.stockUnit ?? 'doses'}
                                </span>
                                {/* Micro Stock Bar */}
                                <span className="w-10 h-[3px] rounded-full bg-[var(--surface-2)] overflow-hidden inline-block align-middle">
                                  <span
                                    className="block h-full rounded-full transition-all duration-300"
                                    style={{
                                      width: `${stockBarPct}%`,
                                      backgroundColor: isLowStock
                                        ? 'var(--amber)'
                                        : 'var(--accent)',
                                      opacity: isLowStock ? 1 : 0.65,
                                    }}
                                  />
                                </span>
                              </span>
                            )}
                          </div>
                        </button>

                        {/* Right: Apple Health 44x44 Circular Check Target */}
                        <button
                          type="button"
                          onClick={() => store.toggleSupplement(item.id)}
                          aria-label={
                            isTaken
                              ? `Desmarcar ${item.name}`
                              : `Marcar ${item.name} como tomado`
                          }
                          className="w-11 h-11 -mr-2 flex items-center justify-center shrink-0 nutre-press"
                        >
                          <span
                            className={`w-7 h-7 rounded-full flex items-center justify-center transition-all ${
                              isTaken
                                ? 'bg-[var(--accent-solid)] text-white check-bounce'
                                : isPastDue
                                  ? 'border-[2px] border-[var(--amber)]/75 bg-[var(--amber-soft)]/50'
                                  : 'border-[2px] border-[var(--border-strong)] bg-transparent'
                            }`}
                          >
                            {isTaken && <Check className="w-4 h-4 stroke-[3]" />}
                          </span>
                        </button>
                      </div>

                      {/* Inline Low-Stock Quick Buy Pill even when collapsed */}
                      {isLowStock && !isExpanded && (
                        <div className="pl-[68px] pr-4 pb-2.5 -mt-1 flex items-center justify-between gap-2">
                          <span className="text-[11.5px] font-semibold text-[var(--amber)]">
                            Estoque baixo — repor em breve
                          </span>
                          <button
                            type="button"
                            onClick={() => handleBuySupplement(item)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold nutre-press ${
                              alreadyInCart
                                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                                : 'bg-[var(--amber-soft)] text-[var(--amber)]'
                            }`}
                          >
                            <ShoppingBag className="w-3 h-3" />
                            <span>{alreadyInCart ? 'No Mercado ✓' : '+ Comprar'}</span>
                          </button>
                        </div>
                      )}

                      {/* Progressive Disclosure Details (Expands cleanly on tap) */}
                      {isExpanded && (
                        <div className="pl-[68px] pr-4 pb-3.5 pt-0.5 space-y-3 fade-in">
                          {/* Clean Absorption Tip (No Heavy Inner Box) */}
                          {item.reason && (
                            <p className="text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
                              {item.reason}
                            </p>
                          )}

                          {/* Quick Stock Restock + Buy Actions */}
                          {hasStock && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[11.5px] font-medium text-[var(--muted)] mr-0.5">
                                Repor:
                              </span>
                              {[15, 30, 60].map((qty) => (
                                <button
                                  key={qty}
                                  type="button"
                                  onClick={() => handleRestock(item, qty)}
                                  className="px-2.5 py-1 rounded-full bg-[var(--surface-2)] text-[var(--accent)] font-rounded text-[11.5px] font-bold nutre-press"
                                >
                                  +{qty}
                                </button>
                              ))}
                              {isLowStock && (
                                <button
                                  type="button"
                                  onClick={() => handleBuySupplement(item)}
                                  className={`ml-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11.5px] font-bold nutre-press ${
                                    alreadyInCart
                                      ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                                      : 'bg-[var(--amber-soft)] text-[var(--amber)]'
                                  }`}
                                >
                                  <ShoppingBag className="w-3 h-3" />
                                  <span>{alreadyInCart ? 'No Mercado ✓' : '+ Comprar'}</span>
                                </button>
                              )}
                            </div>
                          )}

                          {/* Edit / Delete Controls */}
                          {!isConfirmingDelete ? (
                            <div className="flex items-center gap-4 pt-0.5">
                              <button
                                type="button"
                                onClick={() => openEditSheet(item)}
                                className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text)]"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Editar</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(item.id)}
                                className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--danger)]"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Excluir</span>
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--danger-soft)] px-3 py-2">
                              <span className="text-[12px] font-semibold text-[var(--danger)]">
                                Remover da rotina?
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    store.deleteSupplement(item.id);
                                    setConfirmDeleteId(null);
                                    setExpandedId(null);
                                    setFeedback(`${item.name} removido.`);
                                  }}
                                  className="px-2.5 py-1 rounded-full bg-[var(--danger)] text-white text-[11.5px] font-bold nutre-press"
                                >
                                  Remover
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="text-[11.5px] font-semibold text-[var(--text-secondary)]"
                                >
                                  Cancelar
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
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
                  <p className="text-[12px] text-[var(--muted)] font-rounded">
                    {item.scheduledTime} · {item.dose}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => store.updateSupplement(item.id, { enabled: true })}
                  className="px-3 py-1.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[12px] font-bold shrink-0 nutre-press"
                >
                  Reativar
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Section: Lembretes no iPhone 17 Pro (Single insetGrouped Card with 3 Clean Rows) */}
      <section>
        <h2 className="nutre-section-header">Lembretes no iPhone 17 Pro</h2>
        <div className="nutre-inset-group">
          {/* Row 1: Import to iPhone Calendar (.ics) */}
          <button
            type="button"
            onClick={handleDownloadIcs}
            className="nutre-inset-row nutre-inset-row-icon w-full px-4 py-3.5 flex items-center gap-3 text-left active:bg-[var(--surface-2)]/50 transition-colors"
          >
            <span className="w-9 h-9 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
              <CalendarPlus className="w-[18px] h-[18px]" />
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-[15px] font-semibold text-[var(--text)] leading-snug">
                Calendário do iPhone (.ics)
              </p>
              <p className="text-[12px] text-[var(--muted)] mt-0.5">
                Alarmes diários de água e suplementos
              </p>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[10.5px] font-bold shrink-0">
              Recomendado
            </span>
            <ChevronRight className="w-4 h-4 text-[var(--muted)] shrink-0" />
          </button>

          {/* Row 2: iOS Shortcuts Automation (Expandable) */}
          <div className="nutre-inset-row nutre-inset-row-icon">
            <button
              type="button"
              onClick={() => setShortcutsExpanded((prev) => !prev)}
              className="w-full px-4 py-3.5 flex items-center gap-3 text-left active:bg-[var(--surface-2)]/50 transition-colors"
            >
              <span className="w-9 h-9 rounded-full bg-[var(--amber-soft)] text-[var(--amber)] flex items-center justify-center shrink-0">
                <Zap className="w-[18px] h-[18px]" />
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-[15px] font-semibold text-[var(--text)] leading-snug">
                  Automação no app Atalhos (iOS)
                </p>
                <p className="text-[12px] text-[var(--muted)] mt-0.5">
                  3 passos para tocar no iPhone e Apple Watch
                </p>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-[var(--muted)] shrink-0 transition-transform duration-200 ${
                  shortcutsExpanded ? 'rotate-180' : ''
                }`}
              />
            </button>

            {shortcutsExpanded && (
              <div className="pl-[64px] pr-4 pb-4 space-y-3 fade-in">
                <ol className="space-y-2 text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
                  <li className="flex gap-2">
                    <span className="font-rounded font-bold text-[var(--amber)] shrink-0">1.</span>
                    <span>
                      Abra <strong className="text-[var(--text)]">Atalhos</strong> →{' '}
                      <strong className="text-[var(--text)]">Automação</strong> →{' '}
                      <strong className="text-[var(--text)]">+</strong> →{' '}
                      <strong className="text-[var(--text)]">Horário do Dia</strong>.
                    </span>
                  </li>
                  <li className="flex gap-2">
                    <span className="font-rounded font-bold text-[var(--amber)] shrink-0">2.</span>
                    <span>
                      Crie 3 alarmes diários (<strong className="text-[var(--text)]">09:30</strong>{' '}
                      Água + Creatina/Vit C, <strong className="text-[var(--text)]">14:00</strong>{' '}
                      Vit D + Ômega 3, <strong className="text-[var(--text)]">17:00</strong> Whey)
                      em <strong className="text-[var(--text)]">Executar Imediatamente</strong>.
                    </span>
                  </li>
                  <li className="flex gap-2">
                    <span className="font-rounded font-bold text-[var(--amber)] shrink-0">3.</span>
                    <span>
                      Escolha a ação{' '}
                      <strong className="text-[var(--text)]">Mostrar Notificação</strong> — dispara
                      todo dia mesmo com o Nutre fechado.
                    </span>
                  </li>
                </ol>
                <button
                  type="button"
                  onClick={handleCopyShortcutsGuide}
                  className="h-9 px-3.5 rounded-full bg-[var(--surface-2)] text-[12px] font-semibold text-[var(--text)] inline-flex items-center gap-1.5 nutre-press"
                >
                  {copiedShortcuts ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[var(--accent)]" />
                      <span className="text-[var(--accent)]">Horários copiados!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-[var(--muted)]" />
                      <span>Copiar horários</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Row 3: Test Browser Notification */}
          <div className="nutre-inset-row nutre-inset-row-icon">
            <button
              type="button"
              onClick={handleTestNotification}
              className="w-full px-4 py-3.5 flex items-center gap-3 text-left active:bg-[var(--surface-2)]/50 transition-colors"
            >
              <span className="w-9 h-9 rounded-full bg-[var(--water-soft)] text-[var(--water)] flex items-center justify-center shrink-0">
                <Bell className="w-[18px] h-[18px]" />
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-[15px] font-semibold text-[var(--text)] leading-snug">
                  Testar notificação no navegador
                </p>
                <p className="text-[12px] text-[var(--muted)] mt-0.5">
                  Verifica permissão web / PWA instalado
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-[var(--muted)] shrink-0" />
            </button>
            {notifStatus && (
              <p className="pl-[64px] pr-4 pb-3.5 text-[12px] text-[var(--text-secondary)] leading-relaxed fade-in">
                {notifStatus}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Add / Edit Supplement Bottom Sheet (.nutre-sheet) */}
      {sheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-sm"
          onClick={() => setSheetOpen(false)}
        >
          <div
            className="nutre-sheet w-full max-w-[430px] max-h-[90dvh] overflow-y-auto px-5 pt-3 pb-safe sheet-up"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={editingId ? 'Editar suplemento' : 'Novo suplemento'}
          >
            <div className="w-10 h-1 rounded-full bg-[var(--muted)]/35 mx-auto mb-3.5" />

            <div className="flex items-center justify-between mb-4">
              <h2 className="text-[20px] font-bold tracking-[-0.02em] text-[var(--text)]">
                {editingId ? 'Editar Suplemento' : 'Novo Suplemento'}
              </h2>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                className="w-8 h-8 rounded-full bg-[var(--surface-2)] flex items-center justify-center text-[var(--muted)] nutre-press"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="space-y-4 pb-6">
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
                  className="w-full h-11 rounded-[14px] bg-[var(--surface-2)] px-3.5 text-[15px] text-[var(--text)] placeholder:text-[var(--muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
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
                    className="w-full h-11 rounded-[14px] bg-[var(--surface-2)] px-3.5 text-[14.5px] text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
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
                    className="w-full h-11 rounded-[14px] bg-[var(--surface-2)] px-3.5 text-[14.5px] text-[var(--text)] font-rounded focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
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
                      className={`px-3 py-1 rounded-full text-[11.5px] font-semibold nutre-press ${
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
                  className="w-full h-10 rounded-[14px] bg-[var(--surface-2)] px-3.5 text-[14px] text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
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
                  placeholder="Ex: Tomar junto com a gordura do almoço!"
                  className="w-full h-11 rounded-[14px] bg-[var(--surface-2)] px-3.5 text-[14px] text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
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
                    className="w-full h-10 rounded-[14px] bg-[var(--surface-2)] px-3 text-[14px] text-[var(--text)] font-rounded focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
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
                    className="w-full h-10 rounded-[14px] bg-[var(--surface-2)] px-3 text-[14px] text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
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
                    className="w-full h-10 rounded-[14px] bg-[var(--surface-2)] px-3 text-[14px] text-[var(--text)] font-rounded focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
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
                    className="w-full h-10 rounded-[14px] bg-[var(--surface-2)] px-3.5 text-[14px] text-[var(--text)] font-rounded focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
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
                    className="w-full h-10 rounded-[14px] bg-[var(--surface-2)] px-3.5 text-[14px] text-[var(--text)] font-rounded focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
                  />
                </div>
              </div>

              {/* Color Swatches & Active Toggle */}
              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-2.5">
                  {COLOR_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setForm({ ...form, color: hex })}
                      className={`w-7 h-7 rounded-full transition-transform ${
                        form.color === hex
                          ? 'scale-110 ring-2 ring-[var(--text)] ring-offset-2 ring-offset-[var(--surface)]'
                          : ''
                      }`}
                      style={{ backgroundColor: hex }}
                      aria-label={`Cor ${hex}`}
                    />
                  ))}
                </div>

                {editingId && (
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, enabled: !form.enabled })}
                    className={`px-3 py-1.5 rounded-full text-[12px] font-bold nutre-press ${
                      form.enabled
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'bg-[var(--surface-2)] text-[var(--muted)]'
                    }`}
                  >
                    {form.enabled ? 'Ativo' : 'Pausado'}
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={!form.name.trim()}
                className="w-full h-12 rounded-[16px] bg-[var(--accent-solid)] disabled:opacity-40 text-white font-semibold text-[15px] mt-1 nutre-press"
              >
                {editingId ? 'Salvar Alterações' : 'Adicionar Suplemento'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
