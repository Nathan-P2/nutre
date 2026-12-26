import { useEffect, useState, type FormEvent } from 'react';
import { Check, Plus, X } from 'lucide-react';
import type { NutreStore } from '../../store/useNutreStore';
import { BottomSheet, useNutreUI } from '../ui';

interface QuickMealSheetProps {
  open: boolean;
  onClose: () => void;
  store: NutreStore;
}

const BRAZILIAN_QUICK_PRESETS = [
  {
    id: 'churrasco',
    emoji: '🥩',
    label: 'Churrasco / Carne',
    proteinG: 40,
    kcal: 420,
  },
  {
    id: 'ovos',
    emoji: '🍳',
    label: 'Ovos / Omelete',
    proteinG: 24,
    kcal: 310,
  },
  {
    id: 'pao-frango',
    emoji: '🥪',
    label: 'Pão c/ Frango',
    proteinG: 28,
    kcal: 360,
  },
  {
    id: 'lanche-leve',
    emoji: '🍌',
    label: 'Lanche leve',
    proteinG: 15,
    kcal: 220,
  },
] as const;

export function QuickMealSheet({ open, onClose, store }: QuickMealSheetProps) {
  const { showToast } = useNutreUI();
  const [name, setName] = useState('');
  const [proteinText, setProteinText] = useState('');
  const [kcalText, setKcalText] = useState('');

  useEffect(() => {
    if (!open) {
      setName('');
      setProteinText('');
      setKcalText('');
    }
  }, [open]);

  const parsedProtein = Number(proteinText.replace(',', '.'));
  const parsedKcal = kcalText.trim()
    ? Number(kcalText.replace(',', '.'))
    : undefined;

  const canSubmit =
    name.trim().length > 0 &&
    proteinText.trim().length > 0 &&
    Number.isFinite(parsedProtein) &&
    parsedProtein >= 0 &&
    (parsedKcal === undefined || (Number.isFinite(parsedKcal) && parsedKcal >= 0));

  const commitQuickMeal = (label: string, proteinG: number, kcal?: number) => {
    const logged = store.logQuickMeal(label, proteinG, kcal);
    if (!logged) return;

    showToast({
      message: `${logged.title} registrado (+${logged.proteinGrams}g prot)`,
      tone: 'success',
      actionLabel: 'Desfazer',
      onAction: () => {
        store.removeMeal(logged.id);
      },
    });
    onClose();
  };

  const handleCustomSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    commitQuickMeal(name.trim(), parsedProtein, parsedKcal);
  };

  const headerNode = (
    <div className="flex items-center justify-between gap-3 px-5 pb-3 border-b border-[var(--hairline)]">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-9 h-9 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
          <Plus className="w-4 h-4 stroke-[2.6]" />
        </div>
        <div className="min-w-0">
          <h3
            id="quick-meal-title"
            className="text-[17px] font-bold tracking-[-0.02em] text-[var(--text)] leading-tight"
          >
            Registro rápido
          </h3>
          <p className="text-[12px] text-[var(--muted)] truncate">
            Comeu fora do plano? Anota em segundos e segue leve.
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onClose}
        aria-label="Fechar"
        className="nutre-press min-w-[42px] min-h-[42px] -mr-1.5 rounded-full bg-[var(--surface-2)] text-[var(--muted)] flex items-center justify-center shrink-0"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );

  const footerNode = (
    <div className="px-5 pt-3 pb-3">
      <button
        type="submit"
        form="quick-meal-custom-form"
        disabled={!canSubmit}
        className="nutre-press w-full min-h-[50px] rounded-[16px] bg-[var(--accent-solid)] disabled:opacity-40 text-white text-[14.5px] font-bold tracking-[-0.01em] shadow-md flex items-center justify-center gap-2 font-rounded nutre-tabular"
      >
        <Check className="w-4 h-4 stroke-[2.6]" />
        {canSubmit
          ? `Registrar · ${Math.round(parsedProtein)}g prot${
              parsedKcal && parsedKcal > 0 ? ` · ${Math.round(parsedKcal)} kcal` : ''
            }`
          : 'Registrar refeição'}
      </button>
    </div>
  );

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      ariaLabelledBy="quick-meal-title"
      header={headerNode}
      footer={footerNode}
      bodyClassName="px-5 py-4 space-y-5 no-scrollbar"
    >
      {/* 1-Tap Brazilian Quick Presets */}
      <div>
        <span className="nutre-section-header !px-0 mb-2 block">
          1 toque · estimativa rápida
        </span>
        <div className="grid grid-cols-2 gap-2">
          {BRAZILIAN_QUICK_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() =>
                commitQuickMeal(preset.label, preset.proteinG, preset.kcal)
              }
              className="nutre-card-tonal nutre-press min-h-[60px] px-3 py-2.5 flex items-center gap-2.5 text-left"
            >
              <span className="text-[22px] leading-none shrink-0" aria-hidden="true">
                {preset.emoji}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] font-semibold text-[var(--text)] leading-tight truncate">
                  {preset.label}
                </p>
                <p className="font-rounded nutre-tabular text-[11.5px] font-bold text-[var(--accent)] mt-0.5">
                  ~{preset.proteinG}g prot
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Custom Entry Form (>=16px inputs prevent iOS Safari focus zoom) */}
      <form
        id="quick-meal-custom-form"
        onSubmit={handleCustomSubmit}
        className="space-y-3"
      >
        <span className="nutre-section-header !px-0 mb-1 block">
          Ou digite do seu jeito
        </span>

        <div>
          <label
            htmlFor="quick-meal-name"
            className="block text-[12px] font-semibold text-[var(--text-secondary)] mb-1"
          >
            O que você comeu?
          </label>
          <input
            id="quick-meal-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex: Marmita, sanduíche da padaria..."
            autoComplete="off"
            className="w-full min-h-[46px] px-3.5 rounded-[14px] bg-[var(--surface-2)] text-[16px] text-[var(--text)] placeholder:text-[var(--muted)] outline-none focus:ring-2 focus:ring-[var(--accent)]"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label
              htmlFor="quick-meal-protein"
              className="block text-[12px] font-semibold text-[var(--text-secondary)] mb-1"
            >
              Proteína (g)
            </label>
            <input
              id="quick-meal-protein"
              type="text"
              inputMode="decimal"
              value={proteinText}
              onChange={(e) => setProteinText(e.target.value)}
              placeholder="Ex: 35"
              className="w-full min-h-[46px] px-3.5 rounded-[14px] bg-[var(--surface-2)] text-[16px] font-rounded nutre-tabular text-[var(--text)] placeholder:text-[var(--muted)] outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
          </div>

          <div>
            <label
              htmlFor="quick-meal-kcal"
              className="block text-[12px] font-semibold text-[var(--text-secondary)] mb-1"
            >
              Calorias (opcional)
            </label>
            <input
              id="quick-meal-kcal"
              type="text"
              inputMode="numeric"
              value={kcalText}
              onChange={(e) => setKcalText(e.target.value)}
              placeholder="Ex: 480"
              className="w-full min-h-[46px] px-3.5 rounded-[14px] bg-[var(--surface-2)] text-[16px] font-rounded nutre-tabular text-[var(--text)] placeholder:text-[var(--muted)] outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
          </div>
        </div>
      </form>
    </BottomSheet>
  );
}
