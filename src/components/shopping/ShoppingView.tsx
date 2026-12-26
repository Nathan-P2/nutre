import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Plus,
  ShoppingCart,
  Sparkles,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import type { AppTab, Recipe, ShoppingItem, SupermarketAisle } from '../../types';
import type { NutreStore } from '../../store/useNutreStore';
import { RECIPES } from '../../data/recipes';
import { AISLE_META, QUICK_MARKET_STAPLES } from '../../data/shoppingCatalog';
import { formatShoppingListForShare } from '../../utils/icsExport';

interface ShoppingViewProps {
  store: NutreStore;
  onNavigateTab: (tab: AppTab) => void;
}

function buildStarterWeeklyCombo(recipes: Recipe[]): string[] {
  const picked: Recipe[] = [];
  const usedProteins = new Set<string>();

  const pickBySlot = (slot: Recipe['slot'], limit: number) => {
    const candidates = recipes.filter((r) => r.slot === slot);
    for (const recipe of candidates) {
      if (picked.filter((p) => p.slot === slot).length >= limit) break;
      if (!usedProteins.has(recipe.proteinSource)) {
        picked.push(recipe);
        usedProteins.add(recipe.proteinSource);
      }
    }
    for (const recipe of candidates) {
      if (picked.filter((p) => p.slot === slot).length >= limit) break;
      if (!picked.some((p) => p.id === recipe.id)) {
        picked.push(recipe);
      }
    }
  };

  pickBySlot('breakfast', 2);
  pickBySlot('afternoon', 1);
  pickBySlot('dinner', 3);

  if (picked.length === 0) {
    return recipes.slice(0, 6).map((r) => r.id);
  }
  return picked.map((r) => r.id);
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

export function ShoppingView({ store, onNavigateTab }: ShoppingViewProps) {
  const [name, setName] = useState('');
  const [quantityText, setQuantityText] = useState('');
  const [aisle, setAisle] = useState<SupermarketAisle>('acougue_frios');
  const [showAddForm, setShowAddForm] = useState(false);
  const [showEmptyPlanPrompt, setShowEmptyPlanPrompt] = useState(false);
  const [collapsedAisles, setCollapsedAisles] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  const orderedAisles = useMemo(() => {
    return (Object.keys(AISLE_META) as SupermarketAisle[]).sort(
      (a, b) => AISLE_META[a].order - AISLE_META[b].order,
    );
  }, []);

  const totalCount = store.shoppingList.length;
  const checkedCount = useMemo(
    () => store.shoppingList.filter((item) => item.checked).length,
    [store.shoppingList],
  );
  const progressPct = totalCount > 0 ? Math.round((checkedCount / totalCount) * 100) : 0;
  const allChecked = totalCount > 0 && checkedCount === totalCount;

  // Compact header progress ring geometry (38x38)
  const ringRadius = 15.5;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressPct / 100);

  const groupedItems = useMemo(() => {
    const map = new Map<SupermarketAisle, ShoppingItem[]>();
    for (const key of orderedAisles) {
      map.set(key, []);
    }
    for (const item of store.shoppingList) {
      const bucket = map.get(item.aisle) ?? [];
      bucket.push(item);
      map.set(item.aisle, bucket);
    }
    return orderedAisles
      .map((aisleKey) => {
        const items = (map.get(aisleKey) ?? []).slice().sort((a, b) => {
          if (a.checked === b.checked) return a.name.localeCompare(b.name, 'pt-BR');
          return a.checked ? 1 : -1;
        });
        return {
          aisle: aisleKey,
          meta: AISLE_META[aisleKey],
          items,
          checkedInAisle: items.filter((i) => i.checked).length,
        };
      })
      .filter((group) => group.items.length > 0);
  }, [store.shoppingList, orderedAisles]);

  const existingNamesLower = useMemo(() => {
    return new Set(store.shoppingList.map((i) => i.name.trim().toLowerCase()));
  }, [store.shoppingList]);

  const weeklyCount = store.antiBoredom.weeklyPlanRecipeIds.length;

  const handleGenerateFromWeek = () => {
    if (weeklyCount === 0) {
      setShowEmptyPlanPrompt(true);
      return;
    }
    setShowEmptyPlanPrompt(false);
    store.generateShoppingFromWeeklyPlan(RECIPES, true);
    showToast(`Lista atualizada com ${weeklyCount} receitas da semana!`);
  };

  const handleLoadStarterCombo = () => {
    const comboIds = buildStarterWeeklyCombo(RECIPES);
    setShowEmptyPlanPrompt(false);
    store.setWeeklyPlanRecipes(comboIds);
    store.generateShoppingFromWeeklyPlan(RECIPES, true);
    showToast(`Combo semanal (${comboIds.length} receitas) adicionado ao mercado!`);
  };

  const handleCopyWhatsApp = async () => {
    if (store.shoppingList.length === 0) {
      showToast('Adicione itens antes de copiar a lista.');
      return;
    }
    const text = formatShoppingListForShare(store.shoppingList, AISLE_META);
    const ok = await copyTextSafe(text);
    if (ok) {
      setCopied(true);
      showToast('Lista copiada! Pronta para colar no WhatsApp.');
      window.setTimeout(() => setCopied(false), 2200);
    } else {
      showToast('Não foi possível acessar a área de transferência.');
    }
  };

  const handleClearChecked = () => {
    if (checkedCount === 0) return;
    store.clearCheckedShoppingItems();
    showToast(
      `${checkedCount} ${checkedCount === 1 ? 'item removido' : 'itens removidos'} do carrinho.`,
    );
  };

  const handleAddManual = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    store.addManualShoppingItem(trimmed, quantityText.trim() || '1 un', aisle);
    setName('');
    setQuantityText('');
    showToast(`"${trimmed}" adicionado em ${AISLE_META[aisle].label}.`);
  };

  const handleAddStaple = (staple: (typeof QUICK_MARKET_STAPLES)[number]) => {
    store.addManualShoppingItem(staple.name, staple.quantityText, staple.aisle);
    showToast(`+ ${staple.name} (${staple.quantityText})`);
  };

  const toggleAisleCollapse = (key: SupermarketAisle) => {
    setCollapsedAisles((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="px-4 pt-safe pb-8 space-y-5">
      {/* Header with Integrated Progress Ring + Circular Add Button */}
      <header className="pt-2 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[28px] font-bold tracking-[-0.03em] leading-[1.12] text-[var(--text)]">
            Mercado
          </h1>
          <p className="text-[13px] text-[var(--text-secondary)] mt-0.5 font-rounded">
            {totalCount === 0
              ? 'Lista vazia'
              : allChecked
                ? `Tudo no carrinho (${totalCount})`
                : `${checkedCount} de ${totalCount} no carrinho`}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {/* Integrated Progress Ring (38x38) */}
          {totalCount > 0 && (
            <div
              className="relative w-[38px] h-[38px] flex items-center justify-center"
              aria-label={`${progressPct}% no carrinho`}
            >
              <svg viewBox="0 0 38 38" className="w-[38px] h-[38px] -rotate-90">
                <circle
                  cx="19"
                  cy="19"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--surface-2)"
                  strokeWidth="3.2"
                />
                <circle
                  cx="19"
                  cy="19"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-300 ease-out"
                />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center font-rounded text-[10px] font-bold text-[var(--text)]">
                {allChecked ? (
                  <Check className="w-3.5 h-3.5 text-[var(--accent)] stroke-[3]" />
                ) : (
                  `${progressPct}%`
                )}
              </span>
            </div>
          )}

          {/* Circular Add Button */}
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            aria-label={showAddForm ? 'Fechar adicionar item' : 'Adicionar item'}
            className={`w-9 h-9 rounded-full flex items-center justify-center nutre-press ${
              showAddForm
                ? 'bg-[var(--surface-2)] text-[var(--text)]'
                : 'bg-[var(--accent-solid)] text-white shadow-sm'
            }`}
          >
            {showAddForm ? (
              <X className="w-[18px] h-[18px]" />
            ) : (
              <Plus className="w-5 h-5 stroke-[2.5]" />
            )}
          </button>
        </div>
      </header>

      {/* Compact Single-Line Action Bar */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={handleGenerateFromWeek}
          className="shrink-0 h-9 px-3 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[12px] font-semibold flex items-center gap-1.5 whitespace-nowrap nutre-press"
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span>Gerar Semana</span>
        </button>

        <button
          type="button"
          onClick={handleCopyWhatsApp}
          disabled={totalCount === 0}
          className={`shrink-0 h-9 px-3 rounded-full text-[12px] font-semibold flex items-center gap-1.5 whitespace-nowrap nutre-press ${
            copied
              ? 'bg-[var(--accent-solid)] text-white'
              : totalCount === 0
                ? 'bg-[var(--surface-2)] text-[var(--muted)] opacity-45'
                : 'bg-[var(--surface-2)] text-[var(--text)]'
          }`}
        >
          {copied ? (
            <Check className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
          ) : (
            <Copy className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>{copied ? 'Copiado!' : 'Copiar Whats'}</span>
        </button>

        {checkedCount > 0 && (
          <button
            type="button"
            onClick={handleClearChecked}
            className="shrink-0 ml-auto h-9 px-2.5 rounded-full bg-[var(--danger-soft)] text-[var(--danger)] text-[12px] font-semibold flex items-center gap-1 font-rounded whitespace-nowrap nutre-press"
          >
            <Trash2 className="w-3.5 h-3.5 shrink-0" />
            <span>Limpar ({checkedCount})</span>
          </button>
        )}
      </div>

      {/* Subtle Floating Toast */}
      {toast && (
        <div className="rounded-2xl bg-[var(--accent-soft)] px-3.5 py-2.5 flex items-center gap-2.5 text-[13px] text-[var(--accent)] spring-pop">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span className="font-semibold leading-snug">{toast}</span>
        </div>
      )}

      {/* Prompt when Weekly Plan is Empty */}
      {showEmptyPlanPrompt && (
        <section className="nutre-card p-4 space-y-3 spring-pop">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-bold text-[var(--text)]">
                Plano semanal ainda vazio
              </h2>
              <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                Carregue um combo variado pronto (2 cafés sem fome + 1 whey + 3 jantares cara de
                lanche) ou escolha suas receitas.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowEmptyPlanPrompt(false)}
              className="w-7 h-7 rounded-full bg-[var(--surface-2)] flex items-center justify-center text-[var(--muted)] shrink-0"
              aria-label="Fechar aviso"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleLoadStarterCombo}
              className="h-10 px-3 rounded-[14px] bg-[var(--accent-solid)] text-white text-[13px] font-semibold flex items-center justify-center gap-1.5 nutre-press"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Combo Padrão</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('recipes')}
              className="h-10 px-3 rounded-[14px] bg-[var(--surface-2)] text-[var(--text)] text-[13px] font-semibold flex items-center justify-center gap-1.5 nutre-press"
            >
              <UtensilsCrossed className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Ir em Receitas</span>
            </button>
          </div>
        </section>
      )}

      {/* Quick Manual Add Panel (Clean Tonal, Zero Inner Borders) */}
      {showAddForm && (
        <form onSubmit={handleAddManual} className="nutre-card p-4 space-y-3 spring-pop">
          <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--muted)]">
            Adicionar item rápido
          </p>
          <div className="grid grid-cols-12 gap-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Peito de frango"
              className="col-span-8 h-11 rounded-[14px] bg-[var(--surface-2)] px-3.5 text-[14.5px] text-[var(--text)] placeholder:text-[var(--muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
            />
            <input
              type="text"
              value={quantityText}
              onChange={(e) => setQuantityText(e.target.value)}
              placeholder="1 kg"
              className="col-span-4 h-11 rounded-[14px] bg-[var(--surface-2)] px-3 text-[14.5px] text-[var(--text)] placeholder:text-[var(--muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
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
                  className={`shrink-0 px-3 py-1.5 rounded-full text-[12px] font-semibold nutre-press ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'bg-[var(--surface-2)] text-[var(--text-secondary)]'
                  }`}
                >
                  <span className="mr-1">{meta.emoji}</span>
                  {meta.label}
                </button>
              );
            })}
          </div>

          <button
            type="submit"
            disabled={!name.trim()}
            className="w-full h-11 rounded-[14px] bg-[var(--accent-solid)] disabled:opacity-40 text-white text-[14px] font-semibold flex items-center justify-center gap-1.5 nutre-press"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Adicionar à lista</span>
          </button>
        </form>
      )}

      {/* 1-Tap Brazilian Essentials (Borderless Clean Chips) */}
      <section>
        <div className="nutre-section-header flex items-center justify-between !px-1">
          <span>Essenciais de 1 toque</span>
          <span className="normal-case tracking-normal font-medium text-[11px] opacity-80">
            Toque para somar
          </span>
        </div>
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4">
          {QUICK_MARKET_STAPLES.map((staple) => {
            const alreadyInList = existingNamesLower.has(staple.name.trim().toLowerCase());
            return (
              <button
                key={`${staple.name}-${staple.aisle}`}
                type="button"
                onClick={() => handleAddStaple(staple)}
                className={`shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-full text-[12.5px] font-medium nutre-press ${
                  alreadyInList
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'bg-[var(--surface)] text-[var(--text)] shadow-[var(--shadow-card)]'
                }`}
              >
                {alreadyInList ? (
                  <Check className="w-3.5 h-3.5 text-[var(--accent)] stroke-[2.5]" />
                ) : (
                  <Plus className="w-3.5 h-3.5 text-[var(--accent)]" />
                )}
                <span>{staple.name}</span>
                <span className="text-[11.5px] text-[var(--muted)]">{staple.quantityText}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Shopping Items Grouped by Aisle — Apple Reminders insetGrouped */}
      {groupedItems.length === 0 ? (
        <section className="nutre-card p-6 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-full bg-[var(--accent-soft)] flex items-center justify-center text-[var(--accent)]">
            <ShoppingCart className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--text)]">
              Lista pronta para o supermercado
            </h3>
            <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
              Gere automaticamente pelas receitas da semana ou toque nos essenciais acima.
            </p>
          </div>
          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={weeklyCount > 0 ? handleGenerateFromWeek : handleLoadStarterCombo}
              className="w-full h-12 rounded-[16px] bg-[var(--accent-solid)] text-white font-semibold text-[14.5px] flex items-center justify-center gap-2 nutre-press"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {weeklyCount > 0
                  ? `Gerar da Semana (${weeklyCount} receitas)`
                  : 'Carregar Combo Padrão da Semana'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('recipes')}
              className="w-full h-11 rounded-[16px] bg-[var(--surface-2)] text-[var(--text)] font-semibold text-[13.5px] flex items-center justify-center gap-1.5 nutre-press"
            >
              <span>Escolher receitas primeiro</span>
              <ArrowRight className="w-4 h-4 text-[var(--muted)]" />
            </button>
          </div>
        </section>
      ) : (
        <div className="space-y-5">
          {groupedItems.map(({ aisle: aisleKey, meta, items, checkedInAisle }) => {
            const isCollapsed = Boolean(collapsedAisles[aisleKey]);
            const aisleComplete = checkedInAisle === items.length;

            return (
              <section key={aisleKey}>
                {/* External Aisle Header (Apple Reminders style) */}
                <button
                  type="button"
                  onClick={() => toggleAisleCollapse(aisleKey)}
                  className="w-full flex items-center justify-between px-4 mb-1.5 text-left"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-[14px] leading-none">{meta.emoji}</span>
                    <h2 className="text-[12.5px] font-bold uppercase tracking-[0.04em] text-[var(--text-secondary)] truncate">
                      {meta.label}
                    </h2>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`font-rounded text-[12px] font-semibold ${
                        aisleComplete ? 'text-[var(--accent)]' : 'text-[var(--muted)]'
                      }`}
                    >
                      {checkedInAisle}/{items.length}
                    </span>
                    {isCollapsed ? (
                      <ChevronDown className="w-3.5 h-3.5 text-[var(--muted)]" />
                    ) : (
                      <ChevronUp className="w-3.5 h-3.5 text-[var(--muted)]" />
                    )}
                  </div>
                </button>

                {/* insetGrouped Card */}
                {!isCollapsed && (
                  <ul className="nutre-inset-group">
                    {items.map((item) => {
                      const recipeTags = item.fromRecipes ?? [];
                      return (
                        <li
                          key={item.id}
                          className="nutre-inset-row nutre-inset-row-icon flex items-center min-w-0 pr-2"
                        >
                          <button
                            type="button"
                            onClick={() => store.toggleShoppingItem(item.id)}
                            className="flex-1 min-w-0 min-h-[54px] pl-4 pr-2 py-2.5 flex items-center gap-3 text-left active:bg-[var(--surface-2)]/50 transition-colors"
                          >
                            {/* Circular Apple Reminders Checkbox */}
                            <span
                              className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                                item.checked
                                  ? 'bg-[var(--accent-solid)] text-white check-bounce'
                                  : 'border-[1.8px] border-[var(--border-strong)] bg-transparent'
                              }`}
                            >
                              {item.checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                            </span>

                            {/* Clean Name + Discreet Source Caption */}
                            <div className="flex-1 min-w-0">
                              <p
                                className={`text-[15px] font-medium leading-snug transition-opacity ${
                                  item.checked
                                    ? 'line-through opacity-45 text-[var(--muted)]'
                                    : 'text-[var(--text)]'
                                }`}
                              >
                                {item.name}
                              </p>
                              {recipeTags.length > 0 && (
                                <p className="text-[11.5px] text-[var(--muted)] truncate mt-0.5">
                                  {recipeTags.join(' · ')}
                                </p>
                              )}
                            </div>

                            {/* Clean Tabular Quantity (No Solid Pill Box) */}
                            <span
                              className={`font-rounded text-[13px] font-semibold shrink-0 pl-2 ${
                                item.checked
                                  ? 'text-[var(--muted)] opacity-45'
                                  : 'text-[var(--accent)]'
                              }`}
                            >
                              {item.quantityText}
                            </span>
                          </button>

                          {/* Discreet Remove Button */}
                          <button
                            type="button"
                            onClick={() => store.removeShoppingItem(item.id)}
                            aria-label={`Remover ${item.name}`}
                            className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--muted)]/45 hover:text-[var(--danger)] active:scale-90 transition-all shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            );
          })}

          {/* Discreet Clear Entire List Footer */}
          <div className="pt-1 flex justify-center">
            {!confirmClearAll ? (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="text-[12.5px] font-medium text-[var(--muted)] hover:text-[var(--danger)] px-3 py-1.5 rounded-full transition-colors"
              >
                Esvaziar lista inteira
              </button>
            ) : (
              <div className="flex items-center gap-2 bg-[var(--danger-soft)] rounded-full px-3.5 py-1.5 spring-pop">
                <span className="text-[12px] text-[var(--danger)] font-semibold">
                  Apagar todos os {totalCount} itens?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    store.clearAllShoppingItems();
                    setConfirmClearAll(false);
                    showToast('Lista de compras zerada.');
                  }}
                  className="text-[12px] font-bold text-white px-2.5 py-0.5 rounded-full bg-[var(--danger)] nutre-press"
                >
                  Sim
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(false)}
                  className="text-[12px] font-semibold text-[var(--text-secondary)] px-1.5"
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
