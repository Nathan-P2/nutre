import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Pencil,
  Plus,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { AppTab, ShoppingItem, SupermarketAisle } from '../../types';
import type { NutreStore } from '../../store/useNutreStore';
import { RECIPES } from '../../data/recipes';
import { AISLE_META, QUICK_MARKET_STAPLES } from '../../data/shoppingCatalog';
import { formatShoppingListForShare } from '../../utils/icsExport';
import {
  buildStarterWeeklyCombo,
  formatQuantity,
} from '../../utils/calculations';
import {
  AnimatedNumber,
  Collapsible,
  EASE,
  SPRINGS,
  useNutreUI,
} from '../ui';

interface ShoppingViewProps {
  store: NutreStore;
  onNavigateTab?: (tab: AppTab) => void;
}

const CHECK_SETTLE_DELAY_MS = 320;

function normalizeShoppingKey(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

function formatDisplayQuantity(quantityText: string): string {
  const trimmed = quantityText.trim();
  if (!trimmed) return '';
  if (trimmed.includes('(')) return trimmed;

  const parts = trimmed.split(/\s+\+\s+/);
  return parts
    .map((part) => {
      const match = part.trim().match(/^(\d+(?:[.,]\d+)?)\s+(.+)$/);
      if (!match) return part.trim();
      const num = Number(match[1].replace(',', '.'));
      if (!Number.isFinite(num)) return part.trim();
      return formatQuantity(num, match[2].trim());
    })
    .join(' + ');
}

const TRAILING_PREPOSITIONS = new Set([
  'de',
  'da',
  'do',
  'das',
  'dos',
  'e',
  'com',
  'em',
  'na',
  'no',
  'ao',
  'para',
]);

function shortenRecipeTitle(rawTitle: string): string {
  const cleaned = rawTitle
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length <= 28) return cleaned;

  const words = cleaned.split(' ');
  const kept: string[] = [];
  let length = 0;

  for (const word of words) {
    const nextLength = length === 0 ? word.length : length + 1 + word.length;
    if (nextLength > 28 && kept.length >= 2) break;
    kept.push(word);
    length = nextLength;
  }

  while (
    kept.length > 1 &&
    TRAILING_PREPOSITIONS.has(kept[kept.length - 1].toLowerCase().replace(/[,:;-]+$/, ''))
  ) {
    kept.pop();
  }

  return kept.join(' ').replace(/[,:;-]+$/, '');
}

function formatRecipeOrigin(fromRecipes?: string[]): string | null {
  if (!fromRecipes || fromRecipes.length === 0) return null;
  if (fromRecipes.length >= 2) {
    return `${fromRecipes.length} receitas`;
  }
  return shortenRecipeTitle(fromRecipes[0]);
}

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

function CheckCircle({
  checked,
  reducedMotion,
}: {
  checked: boolean;
  reducedMotion: boolean;
}) {
  return (
    <span
      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-[background-color,border-color,transform] duration-200 ${
        checked
          ? 'bg-[var(--accent-solid)] border-[1.8px] border-[var(--accent-solid)] text-white scale-100'
          : 'border-[1.8px] border-[var(--border-strong)] bg-transparent'
      }`}
    >
      <AnimatePresence initial={false}>
        {checked && (
          <svg
            viewBox="0 0 16 16"
            className="w-3.5 h-3.5"
            fill="none"
            aria-hidden="true"
          >
            <m.path
              d="M3.2 8.4L6.4 11.6L12.8 4.8"
              stroke="currentColor"
              strokeWidth={2.4}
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

export function ShoppingView({ store }: ShoppingViewProps) {
  const { showToast, openWeeklyPlanner } = useNutreUI();
  const prefersReducedMotion = Boolean(useReducedMotion());

  const [name, setName] = useState('');
  const [quantityText, setQuantityText] = useState('');
  const [aisle, setAisle] = useState<SupermarketAisle>('acougue_frios');
  const [showAddForm, setShowAddForm] = useState(false);
  const [showEmptyPlanPrompt, setShowEmptyPlanPrompt] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [collapsedAisles, setCollapsedAisles] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  // Brief ~320ms visual confirmation pause before moving checked item to bottom drawer
  const [pendingCheckIds, setPendingCheckIds] = useState<Set<string>>(() => new Set());
  const pendingTimersRef = useRef<Map<string, number>>(new Map());

  const clearPendingTimer = useCallback((id: string) => {
    const timer = pendingTimersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      pendingTimersRef.current.delete(id);
    }
    setPendingCheckIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }, []);

  const clearAllPendingTimers = useCallback(() => {
    for (const timer of pendingTimersRef.current.values()) {
      window.clearTimeout(timer);
    }
    pendingTimersRef.current.clear();
    setPendingCheckIds((prev) => (prev.size === 0 ? prev : new Set()));
  }, []);

  useEffect(() => clearAllPendingTimers, [clearAllPendingTimers]);

  const orderedAisles = useMemo(() => {
    return (Object.keys(AISLE_META) as SupermarketAisle[]).sort(
      (a, b) => AISLE_META[a].order - AISLE_META[b].order,
    );
  }, []);

  const totalCount = store.shoppingList.length;

  useEffect(() => {
    if (totalCount === 0) {
      setEditMode(false);
      setConfirmClearAll(false);
      setCartDrawerOpen(false);
    }
  }, [totalCount]);

  const activeItems = useMemo(
    () => store.shoppingList.filter((item) => !item.checked),
    [store.shoppingList],
  );

  const checkedItems = useMemo(
    () =>
      store.shoppingList
        .filter((item) => item.checked)
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    [store.shoppingList],
  );

  const checkedCount = checkedItems.length;
  const remainingCount = activeItems.length;
  const visualCheckedCount = Math.min(totalCount, checkedCount + pendingCheckIds.size);
  const progressPct =
    totalCount > 0 ? Math.round((visualCheckedCount / totalCount) * 100) : 0;
  const allChecked = totalCount > 0 && remainingCount === 0;

  // Compact header progress ring geometry (40x40)
  const ringRadius = 16;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressPct / 100);

  const activeGroups = useMemo(() => {
    const map = new Map<SupermarketAisle, ShoppingItem[]>();
    for (const key of orderedAisles) {
      map.set(key, []);
    }
    for (const item of activeItems) {
      const bucket = map.get(item.aisle) ?? [];
      bucket.push(item);
      map.set(item.aisle, bucket);
    }
    return orderedAisles
      .map((aisleKey) => {
        const items = (map.get(aisleKey) ?? [])
          .slice()
          .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
        return {
          aisle: aisleKey,
          meta: AISLE_META[aisleKey],
          items,
        };
      })
      .filter((group) => group.items.length > 0);
  }, [activeItems, orderedAisles]);

  // Normalized lookup for accurate Essentials deduplication state
  const stapleStatusMap = useMemo(() => {
    const map = new Map<string, 'active' | 'checked'>();
    for (const item of store.shoppingList) {
      map.set(normalizeShoppingKey(item.name), item.checked ? 'checked' : 'active');
    }
    return map;
  }, [store.shoppingList]);

  const weeklyCount = store.antiBoredom.weeklyPlanRecipeIds.length;

  const handleGenerateFromWeek = () => {
    if (weeklyCount === 0) {
      setShowEmptyPlanPrompt(true);
      return;
    }
    clearAllPendingTimers();
    setShowEmptyPlanPrompt(false);
    store.generateShoppingFromWeeklyPlan(RECIPES, true);
    showToast({
      message: `Lista atualizada com ${weeklyCount} ${weeklyCount === 1 ? 'receita' : 'receitas'}`,
      tone: 'success',
    });
  };

  const handleLoadStarterCombo = () => {
    clearAllPendingTimers();
    const comboIds = buildStarterWeeklyCombo(store.antiBoredom.snoozedProteins, {
      recipes: RECIPES,
      todayKey: store.todayKey,
      pausedRecipeIds: store.antiBoredom.snoozedRecipeIds,
    });
    setShowEmptyPlanPrompt(false);
    store.setWeeklyPlanRecipes(comboIds);
    store.generateShoppingFromWeeklyPlan(RECIPES, true);
    showToast({
      message: `Semana sugerida (${comboIds.length} receitas) no mercado`,
      tone: 'success',
    });
  };

  const handleCopyWhatsApp = async () => {
    if (store.shoppingList.length === 0) return;
    const text = formatShoppingListForShare(store.shoppingList, AISLE_META);
    const ok = await copyTextSafe(text);
    if (ok) {
      setCopied(true);
      showToast({
        message: 'Lista copiada para colar no WhatsApp',
        tone: 'success',
      });
      window.setTimeout(() => setCopied(false), 2200);
    } else {
      showToast({
        message: 'Não foi possível acessar a área de transferência',
        tone: 'warning',
      });
    }
  };

  const handleClearChecked = () => {
    if (checkedCount === 0) return;
    const clearedSnapshot = checkedItems;
    const count = clearedSnapshot.length;
    store.clearCheckedShoppingItems();
    setCartDrawerOpen(false);
    showToast({
      message: `${count} ${count === 1 ? 'item removido' : 'itens removidos'} do carrinho`,
      tone: 'neutral',
      actionLabel: 'Desfazer',
      onAction: () => {
        for (const item of clearedSnapshot) {
          store.restoreShoppingItem(item);
        }
      },
    });
  };

  const handleAddManual = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const formattedQty = formatDisplayQuantity(quantityText.trim() || '1 un');
    const result = store.addManualShoppingItem(trimmed, formattedQty, aisle);

    if (result === 'added') {
      showToast({
        message: `${trimmed} adicionado em ${AISLE_META[aisle].label}`,
        tone: 'success',
      });
      setName('');
      setQuantityText('');
    } else if (result === 'unchecked') {
      showToast({
        message: `${trimmed} voltou para a lista`,
        tone: 'info',
      });
      setName('');
      setQuantityText('');
    } else {
      showToast({
        message: `${trimmed} já está na sua lista`,
        tone: 'neutral',
      });
    }
  };

  const handleAddStaple = (staple: (typeof QUICK_MARKET_STAPLES)[number]) => {
    const result = store.addManualShoppingItem(
      staple.name,
      formatDisplayQuantity(staple.quantityText),
      staple.aisle,
    );
    if (result === 'added') {
      showToast({
        message: `${staple.name} adicionado à lista`,
        tone: 'success',
      });
    } else if (result === 'unchecked') {
      showToast({
        message: `${staple.name} voltou para a lista`,
        tone: 'info',
      });
    } else {
      showToast({
        message: `${staple.name} já está na lista`,
        tone: 'neutral',
      });
    }
  };

  const handleTapActiveItem = (item: ShoppingItem) => {
    // Tapping again during the ~320ms confirmation pause cancels cleanly
    if (pendingCheckIds.has(item.id)) {
      clearPendingTimer(item.id);
      return;
    }

    setPendingCheckIds((prev) => {
      const next = new Set(prev);
      next.add(item.id);
      return next;
    });

    const delay = prefersReducedMotion ? 80 : CHECK_SETTLE_DELAY_MS;
    const timer = window.setTimeout(() => {
      pendingTimersRef.current.delete(item.id);
      setPendingCheckIds((prev) => {
        if (!prev.has(item.id)) return prev;
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
      store.toggleShoppingItem(item.id);
    }, delay);

    pendingTimersRef.current.set(item.id, timer);
  };

  const handleDeleteItem = (item: ShoppingItem) => {
    clearPendingTimer(item.id);
    store.removeShoppingItem(item.id);
    showToast({
      message: 'Item removido',
      tone: 'neutral',
      actionLabel: 'Desfazer',
      onAction: () => store.restoreShoppingItem(item),
    });
  };

  const toggleAisleCollapse = (key: SupermarketAisle) => {
    setCollapsedAisles((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="px-4 pt-safe pb-8 space-y-5">
      {/* Header with Progress Ring, Edit Toggle & Add Button */}
      <header className="pt-2 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[28px] font-bold tracking-[-0.03em] leading-[1.12] text-[var(--text)]">
            Mercado
          </h1>
          <p className="text-[13px] text-[var(--text-secondary)] mt-0.5 font-rounded nutre-tabular">
            {totalCount === 0 ? (
              'Lista limpa'
            ) : allChecked ? (
              `Tudo no carrinho (${totalCount})`
            ) : (
              <>
                <AnimatedNumber value={visualCheckedCount} /> de {totalCount} no carrinho
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {totalCount > 0 && (
            <>
              <button
                type="button"
                onClick={() => {
                  setEditMode((prev) => !prev);
                  setConfirmClearAll(false);
                }}
                aria-pressed={editMode}
                className={`min-h-[44px] px-3.5 rounded-full text-[13px] font-semibold flex items-center gap-1.5 nutre-press transition-colors duration-150 ${
                  editMode
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'bg-[var(--surface-2)] text-[var(--text-secondary)]'
                }`}
              >
                {!editMode && <Pencil className="w-3.5 h-3.5" aria-hidden="true" />}
                <span>{editMode ? 'Pronto' : 'Editar'}</span>
              </button>

              {/* Progress Ring (40x40, GPU-only stroke-dashoffset transition) */}
              <div
                className="relative w-10 h-10 flex items-center justify-center"
                aria-label={`${progressPct}% no carrinho`}
              >
                <svg viewBox="0 0 40 40" className="w-10 h-10 -rotate-90" aria-hidden="true">
                  <circle
                    cx="20"
                    cy="20"
                    r={ringRadius}
                    fill="none"
                    stroke="var(--surface-2)"
                    strokeWidth="3.2"
                  />
                  <circle
                    cx="20"
                    cy="20"
                    r={ringRadius}
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    className="transition-[stroke-dashoffset] duration-300 ease-out"
                  />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center font-rounded nutre-tabular text-[10px] font-bold text-[var(--text)]">
                  {allChecked ? (
                    <Check className="w-3.5 h-3.5 text-[var(--accent)] stroke-[3]" />
                  ) : (
                    <AnimatedNumber
                      value={progressPct}
                      format={(v) => `${Math.round(v)}%`}
                    />
                  )}
                </span>
              </div>
            </>
          )}

          {/* Circular Add Button (44x44) */}
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            aria-expanded={showAddForm}
            aria-label={showAddForm ? 'Fechar formulário de item' : 'Adicionar item'}
            className={`w-11 h-11 rounded-full flex items-center justify-center nutre-press transition-colors duration-150 ${
              showAddForm
                ? 'bg-[var(--surface-2)] text-[var(--text)]'
                : 'bg-[var(--accent-solid)] text-white shadow-sm'
            }`}
          >
            <Plus
              className={`w-5 h-5 stroke-[2.5] transition-transform duration-200 ${
                showAddForm ? 'rotate-45' : 'rotate-0'
              }`}
              aria-hidden="true"
            />
          </button>
        </div>
      </header>

      {/* Action Bar — Hidden when list is empty to avoid duplicate CTA above Empty State */}
      {totalCount > 0 && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleGenerateFromWeek}
            className="shrink-0 min-h-[44px] px-4 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[13px] font-semibold flex items-center gap-1.5 whitespace-nowrap nutre-press"
          >
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Gerar Semana</span>
          </button>

          <button
            type="button"
            onClick={handleCopyWhatsApp}
            className={`shrink-0 min-h-[44px] px-4 rounded-full text-[13px] font-semibold flex items-center gap-1.5 whitespace-nowrap nutre-press transition-colors duration-150 ${
              copied
                ? 'bg-[var(--accent-solid)] text-white'
                : 'bg-[var(--surface-2)] text-[var(--text)]'
            }`}
          >
            {copied ? (
              <Check className="w-4 h-4 stroke-[2.5] shrink-0" aria-hidden="true" />
            ) : (
              <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>{copied ? 'Copiado!' : 'Copiar Whats'}</span>
          </button>
        </div>
      )}

      {/* Smooth Collapsible Panels (zero ghost spacing when closed) */}
      <div className="!mt-0">
        <Collapsible open={showEmptyPlanPrompt && totalCount > 0}>
          <div className="pt-4">
            <section className="nutre-card p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-[15px] font-bold text-[var(--text)]">
                    Semana ainda sem receitas
                  </h2>
                  <p className="text-[13px] text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                    Carregue uma semana sugerida variada ou escolha suas receitas agora.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowEmptyPlanPrompt(false)}
                  className="w-11 h-11 -mt-1.5 -mr-1.5 rounded-full flex items-center justify-center text-[var(--muted)] shrink-0 nutre-press"
                  aria-label="Fechar aviso"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleLoadStarterCombo}
                  className="min-h-[44px] px-3 rounded-[14px] bg-[var(--accent-solid)] text-white text-[13px] font-semibold flex items-center justify-center gap-1.5 nutre-press"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Semana sugerida</span>
                </button>
                <button
                  type="button"
                  onClick={openWeeklyPlanner}
                  className="min-h-[44px] px-3 rounded-[14px] bg-[var(--surface-2)] text-[var(--text)] text-[13px] font-semibold flex items-center justify-center gap-1.5 nutre-press"
                >
                  <span>Escolher receitas</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[var(--muted)]" aria-hidden="true" />
                </button>
              </div>
            </section>
          </div>
        </Collapsible>

        {/* Inline Manual Add Form wrapped in Collapsible (>=16px inputs for iOS Safari) */}
        <Collapsible open={showAddForm}>
          <div className="pt-4">
            <form onSubmit={handleAddManual} className="nutre-card p-4 space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--muted)]">
                Adicionar item rápido
              </p>
              <div className="grid grid-cols-12 gap-2">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Peito de frango"
                  aria-label="Nome do item"
                  className="col-span-8 h-11 rounded-[14px] bg-[var(--surface-2)] px-3.5 text-[16px] text-[var(--text)] placeholder:text-[var(--muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
                />
                <input
                  type="text"
                  value={quantityText}
                  onChange={(e) => setQuantityText(e.target.value)}
                  placeholder="1 kg"
                  aria-label="Quantidade"
                  className="col-span-4 h-11 rounded-[14px] bg-[var(--surface-2)] px-3 text-[16px] text-[var(--text)] placeholder:text-[var(--muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
                />
              </div>

              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {orderedAisles.map((key) => {
                  const meta = AISLE_META[key];
                  const active = aisle === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setAisle(key)}
                      className={`shrink-0 min-h-[40px] px-3.5 rounded-full text-[12.5px] font-semibold flex items-center nutre-press transition-colors duration-150 ${
                        active
                          ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'bg-[var(--surface-2)] text-[var(--text-secondary)]'
                      }`}
                    >
                      <span className="mr-1.5">{meta.emoji}</span>
                      {meta.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="submit"
                disabled={!name.trim()}
                className="w-full h-12 rounded-[14px] bg-[var(--accent-solid)] disabled:opacity-40 text-white text-[15px] font-semibold flex items-center justify-center gap-1.5 nutre-press"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                <span>Adicionar à lista</span>
              </button>
            </form>
          </div>
        </Collapsible>
      </div>

      {/* 1-Tap Brazilian Essentials (Clean header, >=40px chips, zero duplicates) */}
      <section>
        <div className="nutre-section-header !px-1">
          <span>Essenciais de 1 toque</span>
        </div>
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4">
          {QUICK_MARKET_STAPLES.map((staple) => {
            const status = stapleStatusMap.get(normalizeShoppingKey(staple.name));
            const isActiveInList = status === 'active';
            const isCheckedInCart = status === 'checked';

            return (
              <button
                key={`${staple.name}-${staple.aisle}`}
                type="button"
                onClick={() => handleAddStaple(staple)}
                aria-pressed={Boolean(status)}
                className={`shrink-0 min-h-[40px] flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[13px] font-medium nutre-press transition-colors duration-150 ${
                  isActiveInList
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : isCheckedInCart
                      ? 'bg-[var(--surface-2)] text-[var(--text-secondary)]'
                      : 'bg-[var(--surface)] text-[var(--text)] shadow-[var(--shadow-card)]'
                }`}
              >
                {isActiveInList ? (
                  <Check
                    className="w-3.5 h-3.5 text-[var(--accent)] stroke-[2.5] shrink-0"
                    aria-hidden="true"
                  />
                ) : isCheckedInCart ? (
                  <CheckCircle2
                    className="w-3.5 h-3.5 text-[var(--muted)] shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <Plus
                    className="w-3.5 h-3.5 text-[var(--accent)] shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span>{staple.name}</span>
                <span className="text-[11.5px] text-[var(--muted)] font-rounded">
                  {formatDisplayQuantity(staple.quantityText)}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Content: Empty State OR Active Aisles + Completed Cart Drawer */}
      {totalCount === 0 ? (
        <section className="nutre-card p-6 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-full bg-[var(--accent-soft)] flex items-center justify-center text-[var(--accent)]">
            <ShoppingCart className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-[18px] font-bold tracking-[-0.02em] text-[var(--text)]">
              Lista limpa por aqui
            </h2>
            <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed max-w-[280px] mx-auto">
              Carregue uma semana sugerida variada ou escolha suas receitas para montar a lista por
              corredor.
            </p>
          </div>
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={weeklyCount > 0 ? handleGenerateFromWeek : handleLoadStarterCombo}
              className="w-full h-12 rounded-[16px] bg-[var(--accent-solid)] text-white font-semibold text-[15px] flex items-center justify-center gap-2 nutre-press"
            >
              <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {weeklyCount > 0
                  ? `Gerar da semana (${weeklyCount} receitas)`
                  : 'Carregar semana sugerida'}
              </span>
            </button>
            <button
              type="button"
              onClick={openWeeklyPlanner}
              className="w-full h-12 rounded-[16px] bg-[var(--surface-2)] text-[var(--text)] font-semibold text-[14.5px] flex items-center justify-center gap-1.5 nutre-press"
            >
              <span>Escolher receitas</span>
              <ArrowRight className="w-4 h-4 text-[var(--muted)]" aria-hidden="true" />
            </button>
          </div>
        </section>
      ) : (
        <div className="relative flex flex-col gap-5">
          {/* Serene 100% Completion State */}
          {allChecked && (
            <m.section
              layout="position"
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
              animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
              transition={SPRINGS.smooth}
              className="nutre-card p-6 text-center space-y-4"
            >
              <div className="w-14 h-14 mx-auto rounded-full bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center">
                <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h2 className="text-[18px] font-bold tracking-[-0.02em] text-[var(--text)]">
                  Compras concluídas!
                </h2>
                <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed">
                  {totalCount === 1
                    ? '1 item pronto no carrinho. Limpar carrinho?'
                    : `Todos os ${totalCount} itens estão no carrinho. Limpar carrinho?`}
                </p>
              </div>
              <button
                type="button"
                onClick={handleClearChecked}
                className="w-full h-12 rounded-[16px] bg-[var(--accent-solid)] text-white font-semibold text-[15px] flex items-center justify-center gap-2 nutre-press"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                <span>Limpar carrinho</span>
              </button>
            </m.section>
          )}

          {/* Unchecked Items Grouped by Brazilian Supermarket Aisle */}
          <AnimatePresence initial={false}>
            {activeGroups.map(({ aisle: aisleKey, meta, items }) => {
              const isCollapsed = Boolean(collapsedAisles[aisleKey]);

              return (
                <m.section
                  key={aisleKey}
                  layout="position"
                  exit={
                    prefersReducedMotion
                      ? { opacity: 0, transition: { duration: 0.1 } }
                      : { opacity: 0, scale: 0.98, transition: { duration: 0.18, ease: EASE.outQuint } }
                  }
                  transition={SPRINGS.smooth}
                >
                  {/* External Aisle Header (>=44px tap target) */}
                  <button
                    type="button"
                    onClick={() => toggleAisleCollapse(aisleKey)}
                    aria-expanded={!isCollapsed}
                    className="w-full min-h-[44px] flex items-center justify-between px-4 -mb-0.5 text-left"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[15px] leading-none" aria-hidden="true">
                        {meta.emoji}
                      </span>
                      <h2 className="text-[12.5px] font-bold uppercase tracking-[0.04em] text-[var(--text-secondary)] truncate">
                        {meta.label}
                      </h2>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="font-rounded nutre-tabular text-[12px] font-semibold text-[var(--muted)]">
                        {items.length}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[var(--muted)] transition-transform duration-200 ${
                          isCollapsed ? '-rotate-90' : 'rotate-0'
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                  </button>

                  {/* insetGrouped Aisle Card with Smooth Collapsible & Layout Motion */}
                  <Collapsible open={!isCollapsed}>
                    <ul className="nutre-inset-group relative">
                      <AnimatePresence mode="popLayout" initial={false}>
                        {items.map((item) => {
                          const isSettling = pendingCheckIds.has(item.id);
                          const originLabel = formatRecipeOrigin(item.fromRecipes);
                          const qtyLabel = formatDisplayQuantity(item.quantityText);

                          return (
                            <m.li
                              key={item.id}
                              layout="position"
                              initial={
                                prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }
                              }
                              animate={{ opacity: 1, y: 0 }}
                              exit={
                                prefersReducedMotion
                                  ? { opacity: 0, transition: { duration: 0.1 } }
                                  : {
                                      opacity: 0,
                                      scale: 0.97,
                                      transition: { duration: 0.2, ease: EASE.outQuint },
                                    }
                              }
                              transition={SPRINGS.smooth}
                              className="nutre-inset-row nutre-inset-row-icon flex items-center min-w-0"
                            >
                              <button
                                type="button"
                                onClick={() => handleTapActiveItem(item)}
                                aria-pressed={isSettling}
                                className={`flex-1 min-w-0 min-h-[54px] pl-4 ${
                                  editMode ? 'pr-2' : 'pr-4'
                                } py-2.5 flex items-center gap-3 text-left active:bg-[var(--surface-2)]/50 transition-colors duration-150`}
                              >
                                <CheckCircle
                                  checked={isSettling}
                                  reducedMotion={prefersReducedMotion}
                                />

                                <div className="flex-1 min-w-0">
                                  <p
                                    className={`text-[15.5px] font-medium leading-snug transition-opacity duration-200 ${
                                      isSettling
                                        ? 'line-through opacity-50 text-[var(--muted)]'
                                        : 'text-[var(--text)]'
                                    }`}
                                  >
                                    {item.name}
                                  </p>
                                  {originLabel && (
                                    <p className="text-[12px] text-[var(--muted)] truncate mt-0.5">
                                      {originLabel}
                                    </p>
                                  )}
                                </div>

                                <span
                                  className={`font-rounded nutre-tabular text-[13px] font-semibold shrink-0 pl-2 transition-opacity duration-200 ${
                                    isSettling
                                      ? 'text-[var(--muted)] opacity-50'
                                      : 'text-[var(--accent)]'
                                  }`}
                                >
                                  {qtyLabel}
                                </span>
                              </button>

                              {/* Delete button ONLY visible in Edit mode (44x44 target) */}
                              <AnimatePresence initial={false}>
                                {editMode && (
                                  <m.button
                                    type="button"
                                    initial={
                                      prefersReducedMotion
                                        ? { opacity: 0 }
                                        : { opacity: 0, scale: 0.85 }
                                    }
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={
                                      prefersReducedMotion
                                        ? { opacity: 0 }
                                        : { opacity: 0, scale: 0.85 }
                                    }
                                    transition={{ duration: 0.16, ease: EASE.outQuint }}
                                    onClick={() => handleDeleteItem(item)}
                                    aria-label={`Remover ${item.name}`}
                                    className="w-11 h-11 mr-1 rounded-full flex items-center justify-center text-[var(--danger)] active:scale-90 transition-transform shrink-0"
                                  >
                                    <X className="w-4 h-4 stroke-[2.2]" />
                                  </m.button>
                                )}
                              </AnimatePresence>
                            </m.li>
                          );
                        })}
                      </AnimatePresence>
                    </ul>
                  </Collapsible>
                </m.section>
              );
            })}
          </AnimatePresence>

          {/* Quiet Collapsible Bottom Drawer: "No carrinho (N)" */}
          {checkedItems.length > 0 && (
            <m.section
              layout="position"
              transition={SPRINGS.smooth}
              className="nutre-inset-group"
            >
              <button
                type="button"
                onClick={() => setCartDrawerOpen((prev) => !prev)}
                aria-expanded={cartDrawerOpen}
                className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-3 text-left active:bg-[var(--surface-2)]/50 transition-colors duration-150"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
                    <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <span className="text-[14.5px] font-semibold text-[var(--text-secondary)] font-rounded nutre-tabular">
                    No carrinho (<AnimatedNumber value={checkedItems.length} />)
                  </span>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-[var(--muted)] shrink-0 transition-transform duration-200 ${
                    cartDrawerOpen ? 'rotate-180' : 'rotate-0'
                  }`}
                  aria-hidden="true"
                />
              </button>

              <Collapsible open={cartDrawerOpen}>
                <div className="border-t border-[var(--hairline)]">
                  <ul className="relative">
                    <AnimatePresence mode="popLayout" initial={false}>
                      {checkedItems.map((item) => {
                        const qtyLabel = formatDisplayQuantity(item.quantityText);

                        return (
                          <m.li
                            key={item.id}
                            layout="position"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={SPRINGS.smooth}
                            className="nutre-inset-row nutre-inset-row-icon flex items-center min-w-0"
                          >
                            <button
                              type="button"
                              onClick={() => store.toggleShoppingItem(item.id)}
                              aria-label={`Devolver ${item.name} para a lista`}
                              className={`flex-1 min-w-0 min-h-[52px] pl-4 ${
                                editMode ? 'pr-2' : 'pr-4'
                              } py-2.5 flex items-center gap-3 text-left active:bg-[var(--surface-2)]/50 transition-colors duration-150`}
                            >
                              <CheckCircle
                                checked
                                reducedMotion={prefersReducedMotion}
                              />
                              <p className="flex-1 min-w-0 text-[15px] font-medium leading-snug line-through text-[var(--muted)] opacity-60 truncate">
                                {item.name}
                              </p>
                              <span className="font-rounded nutre-tabular text-[12.5px] font-semibold text-[var(--muted)] opacity-55 shrink-0 pl-2">
                                {qtyLabel}
                              </span>
                            </button>

                            <AnimatePresence initial={false}>
                              {editMode && (
                                <m.button
                                  type="button"
                                  initial={
                                    prefersReducedMotion
                                      ? { opacity: 0 }
                                      : { opacity: 0, scale: 0.85 }
                                  }
                                  animate={{ opacity: 1, scale: 1 }}
                                  exit={
                                    prefersReducedMotion
                                      ? { opacity: 0 }
                                      : { opacity: 0, scale: 0.85 }
                                  }
                                  transition={{ duration: 0.16, ease: EASE.outQuint }}
                                  onClick={() => handleDeleteItem(item)}
                                  aria-label={`Remover ${item.name}`}
                                  className="w-11 h-11 mr-1 rounded-full flex items-center justify-center text-[var(--danger)] active:scale-90 transition-transform shrink-0"
                                >
                                  <X className="w-4 h-4 stroke-[2.2]" />
                                </m.button>
                              )}
                            </AnimatePresence>
                          </m.li>
                        );
                      })}
                    </AnimatePresence>
                  </ul>

                  {/* Clear Cart Button inside drawer */}
                  <div className="px-4 py-3 border-t border-[var(--hairline)]">
                    <button
                      type="button"
                      onClick={handleClearChecked}
                      className="w-full min-h-[44px] rounded-[14px] bg-[var(--surface-2)] text-[var(--text-secondary)] text-[13.5px] font-semibold flex items-center justify-center gap-1.5 nutre-press"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-[var(--danger)]" aria-hidden="true" />
                      <span>Limpar carrinho</span>
                    </button>
                  </div>
                </div>
              </Collapsible>
            </m.section>
          )}

          {/* Discreet Clear Entire List Footer (isolated from thumb-zone taps) */}
          <div className="pt-1 flex justify-center">
            {!confirmClearAll ? (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="min-h-[44px] px-4 rounded-full text-[13px] font-medium text-[var(--muted)] nutre-press"
              >
                Esvaziar lista inteira
              </button>
            ) : (
              <div className="flex items-center gap-2 bg-[var(--danger-soft)] rounded-full pl-4 pr-1.5 py-1">
                <span className="text-[12.5px] text-[var(--danger)] font-semibold">
                  Apagar os {totalCount} itens?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    clearAllPendingTimers();
                    store.clearAllShoppingItems();
                    setConfirmClearAll(false);
                    showToast({ message: 'Lista de compras zerada', tone: 'neutral' });
                  }}
                  className="min-h-[44px] px-4 rounded-full bg-[var(--danger)] text-white text-[13px] font-bold nutre-press"
                >
                  Sim
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(false)}
                  className="min-h-[44px] px-3.5 rounded-full text-[13px] font-semibold text-[var(--text-secondary)] nutre-press"
                >
                  Não
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
