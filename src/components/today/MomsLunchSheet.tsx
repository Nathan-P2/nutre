import { useEffect, useMemo, useState } from 'react';
import { Check, Pill, UtensilsCrossed, X } from 'lucide-react';
import {
  LUNCH_EXTRAS,
  LUNCH_PORTION_MULTIPLIERS,
  MOMS_LUNCH_OPTIONS,
} from '../../data/lunchPresets';
import type { NutreStore } from '../../store/useNutreStore';
import { BottomSheet, SegmentedControl, useNutreUI } from '../ui';
import { getShortSupplementName } from './todayHelpers';

interface MomsLunchSheetProps {
  open: boolean;
  onClose: () => void;
  store: NutreStore;
}

type PortionId = (typeof LUNCH_PORTION_MULTIPLIERS)[number]['id'];

const PORTION_OPTIONS: ReadonlyArray<{ value: PortionId; label: string }> = [
  { value: 'P', label: 'P · Menor' },
  { value: 'M', label: 'M · Padrão' },
  { value: 'G', label: 'G · Cheio' },
];

export function MomsLunchSheet({ open, onClose, store }: MomsLunchSheetProps) {
  const { showToast } = useNutreUI();
  const [selectedOptionId, setSelectedOptionId] = useState<string>(
    () => MOMS_LUNCH_OPTIONS[0]?.id ?? '',
  );
  const [portionId, setPortionId] = useState<PortionId>('M');
  const [selectedExtras, setSelectedExtras] = useState<string[]>([]);
  const [alsoMarkSupplements, setAlsoMarkSupplements] = useState(false);

  useEffect(() => {
    if (open) {
      setAlsoMarkSupplements(false);
    }
  }, [open]);

  const selectedOption = useMemo(
    () =>
      MOMS_LUNCH_OPTIONS.find((o) => o.id === selectedOptionId) ??
      MOMS_LUNCH_OPTIONS[0],
    [selectedOptionId],
  );

  const selectedPortion = useMemo(
    () =>
      LUNCH_PORTION_MULTIPLIERS.find((p) => p.id === portionId) ??
      LUNCH_PORTION_MULTIPLIERS[1] ??
      LUNCH_PORTION_MULTIPLIERS[0],
    [portionId],
  );

  const macros = useMemo(() => {
    if (!selectedOption || !selectedPortion) {
      return { proteinGrams: 0, calories: 0, carbsGrams: 0, fatGrams: 0 };
    }
    const factor = selectedPortion.factor;
    const extrasObjs = LUNCH_EXTRAS.filter((ex) =>
      selectedExtras.includes(ex.id),
    );
    const extrasProtein = extrasObjs.reduce((acc, ex) => acc + ex.proteinGrams, 0);
    const extrasCalories = extrasObjs.reduce((acc, ex) => acc + ex.calories, 0);

    return {
      proteinGrams: Math.round(
        selectedOption.baseProteinGrams * factor + extrasProtein,
      ),
      calories: Math.round(selectedOption.baseCalories * factor + extrasCalories),
      carbsGrams: Math.round(selectedOption.baseCarbsGrams * factor),
      fatGrams: Math.round(selectedOption.baseFatGrams * factor),
    };
  }, [selectedOption, selectedPortion, selectedExtras]);

  const untakenLunchSupplements = useMemo(
    () =>
      store.supplements.filter(
        (s) =>
          s.enabled &&
          (s.id === 'vitamina-d' ||
            s.id === 'omega-3' ||
            s.scheduledTime === '14:00' ||
            s.name.toLowerCase().includes('vitamina d') ||
            s.name.toLowerCase().includes('ômega') ||
            s.name.toLowerCase().includes('omega')) &&
          !store.todayLog.takenSupplementIds.includes(s.id),
      ),
    [store.supplements, store.todayLog.takenSupplementIds],
  );

  const lunchSuppLabel = useMemo(
    () =>
      untakenLunchSupplements
        .map((s) => getShortSupplementName(s.id, s.name))
        .join(' + '),
    [untakenLunchSupplements],
  );

  const toggleExtra = (id: string) => {
    setSelectedExtras((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSubmit = () => {
    if (!selectedOption || !selectedPortion) return;

    const extrasCount = selectedExtras.length;
    const portionTag = selectedPortion.id;
    const titleSuffix =
      extrasCount > 0 ? ` (${portionTag} +${extrasCount})` : ` (${portionTag})`;

    const logged = store.logMeal({
      slot: 'lunch',
      title: `Almoço da mãe: ${selectedOption.label}${titleSuffix}`,
      proteinGrams: macros.proteinGrams,
      calories: macros.calories,
      carbsGrams: macros.carbsGrams,
      fatGrams: macros.fatGrams,
      proteinSource: selectedOption.proteinSource,
      isMomsLunch: true,
    });

    const markedSuppIds =
      alsoMarkSupplements && untakenLunchSupplements.length > 0
        ? untakenLunchSupplements.map((s) => s.id)
        : [];

    if (markedSuppIds.length > 0) {
      store.markSupplementsTaken(markedSuppIds);
    }

    showToast({
      message: 'Almoço da mãe registrado · segue o dia leve',
      tone: 'success',
      actionLabel: 'Desfazer',
      onAction: () => {
        store.removeMeal(logged.id);
        markedSuppIds.forEach((id) => store.toggleSupplement(id));
      },
    });

    setSelectedExtras([]);
    setAlsoMarkSupplements(false);
    onClose();
  };

  const headerNode = (
    <div className="flex items-center justify-between gap-3 px-5 pb-3 border-b border-[var(--hairline)]">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-9 h-9 rounded-full bg-[var(--amber-soft)] text-[var(--amber)] flex items-center justify-center shrink-0">
          <UtensilsCrossed className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <h3
            id="moms-lunch-title"
            className="text-[17px] font-bold tracking-[-0.02em] text-[var(--text)] leading-tight"
          >
            Almoço da Mãe
          </h3>
          <p className="text-[12px] text-[var(--muted)] truncate">
            Arroz, feijão, salada + proteína do dia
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
    <div className="px-5 pt-3 pb-3 space-y-2.5">
      {untakenLunchSupplements.length > 0 && (
        <button
          type="button"
          onClick={() => setAlsoMarkSupplements((v) => !v)}
          aria-pressed={alsoMarkSupplements}
          className={`nutre-press w-full min-h-[42px] px-3.5 rounded-[14px] flex items-center justify-between gap-2 text-left transition-colors ${
            alsoMarkSupplements
              ? 'bg-[var(--accent-soft)] text-[var(--accent)] ring-1 ring-[var(--accent)]/40'
              : 'bg-[var(--amber-soft)] text-[var(--text)]'
          }`}
        >
          <span className="inline-flex items-center gap-2 text-[12.5px] font-semibold min-w-0">
            <Pill
              className={`w-4 h-4 shrink-0 ${
                alsoMarkSupplements ? 'text-[var(--accent)]' : 'text-[var(--amber)]'
              }`}
            />
            <span className="truncate">Também tomei {lunchSuppLabel}</span>
          </span>
          <span
            className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
              alsoMarkSupplements
                ? 'bg-[var(--accent-solid)] text-white check-bounce'
                : 'border-[1.8px] border-[var(--amber)] bg-transparent'
            }`}
          >
            {alsoMarkSupplements && <Check className="w-3 h-3 stroke-[3]" />}
          </span>
        </button>
      )}

      <button
        type="button"
        onClick={handleSubmit}
        className="nutre-press w-full min-h-[50px] rounded-[16px] bg-[var(--accent-solid)] text-white text-[14.5px] font-bold tracking-[-0.01em] shadow-md flex items-center justify-center gap-2 px-3 font-rounded nutre-tabular"
      >
        <Check className="w-4 h-4 stroke-[2.6] shrink-0" />
        <span className="truncate">
          Registrar Almoço · {macros.proteinGrams}g prot · {macros.calories} kcal
        </span>
      </button>
    </div>
  );

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      ariaLabelledBy="moms-lunch-title"
      header={headerNode}
      footer={footerNode}
      bodyClassName="px-5 py-3.5 space-y-4 no-scrollbar"
    >
      {/* Step 1: Compact Protein Grid (no repeated boilerplate descriptions!) */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="nutre-section-header !px-0 !mb-0">
            1. Proteína de hoje
          </span>
          <span className="text-[11px] text-[var(--muted)]">Base prato M</span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {MOMS_LUNCH_OPTIONS.map((option, idx) => {
            const isSelected = option.id === selectedOption?.id;
            const isOddLast =
              MOMS_LUNCH_OPTIONS.length % 2 === 1 &&
              idx === MOMS_LUNCH_OPTIONS.length - 1;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => setSelectedOptionId(option.id)}
                aria-pressed={isSelected}
                className={`nutre-press text-left rounded-[16px] min-h-[54px] px-3 py-2.5 flex items-center gap-2 transition-colors ${
                  isOddLast ? 'col-span-2' : ''
                } ${
                  isSelected
                    ? 'bg-[var(--accent-soft)] ring-2 ring-[var(--accent)]'
                    : 'nutre-card-tonal'
                }`}
              >
                <span className="text-[20px] leading-none shrink-0" aria-hidden="true">
                  {option.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] font-semibold text-[var(--text)] leading-tight line-clamp-1">
                    {option.label}
                  </p>
                  <span
                    className={`font-rounded nutre-tabular text-[11px] font-bold ${
                      isSelected ? 'text-[var(--accent)]' : 'text-[var(--muted)]'
                    }`}
                  >
                    ~{option.baseProteinGrams}g prot
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 2: Shared Spring SegmentedControl for Portion P / M / G */}
      <div>
        <span className="nutre-section-header !px-0 mb-2 block">
          2. Tamanho do prato
        </span>
        <SegmentedControl<PortionId>
          layoutId="moms-lunch-portion"
          ariaLabel="Tamanho do prato"
          value={portionId}
          onChange={setPortionId}
          options={PORTION_OPTIONS}
        />
      </div>

      {/* Step 3: Compact Optional Extras */}
      <div>
        <span className="nutre-section-header !px-0 mb-2 block">
          3. Extras (opcional)
        </span>
        <div className="grid grid-cols-2 gap-2">
          {LUNCH_EXTRAS.map((extra) => {
            const active = selectedExtras.includes(extra.id);
            return (
              <button
                key={extra.id}
                type="button"
                onClick={() => toggleExtra(extra.id)}
                aria-pressed={active}
                className={`nutre-press flex items-center gap-2 rounded-[15px] min-h-[48px] p-2.5 text-left transition-colors ${
                  active
                    ? 'bg-[var(--water-soft)] ring-1 ring-[var(--water)]'
                    : 'nutre-card-tonal'
                }`}
              >
                <span className="text-[16px] leading-none shrink-0" aria-hidden="true">
                  {extra.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] font-semibold text-[var(--text)] leading-tight truncate">
                    {extra.label}
                  </p>
                  <p className="font-rounded nutre-tabular text-[10.5px] text-[var(--muted)] mt-0.5">
                    {extra.proteinGrams > 0 ? `+${extra.proteinGrams}g · ` : ''}
                    +{extra.calories} kcal
                  </p>
                </div>
                {active && (
                  <Check className="w-4 h-4 text-[var(--water)] shrink-0 check-bounce" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </BottomSheet>
  );
}
