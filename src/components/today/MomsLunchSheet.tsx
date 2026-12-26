import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Pill,
  Sparkles,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  LUNCH_EXTRAS,
  LUNCH_PORTION_MULTIPLIERS,
  MOMS_LUNCH_OPTIONS,
} from '../../data/lunchPresets';
import type { NutreStore } from '../../store/useNutreStore';

interface MomsLunchSheetProps {
  open: boolean;
  onClose: () => void;
  store: NutreStore;
  onLogged?: (summary: string) => void;
}

type PortionId = (typeof LUNCH_PORTION_MULTIPLIERS)[number]['id'];

export function MomsLunchSheet({
  open,
  onClose,
  store,
  onLogged,
}: MomsLunchSheetProps) {
  const [selectedOptionId, setSelectedOptionId] = useState<string>(
    () => MOMS_LUNCH_OPTIONS[0]?.id ?? '',
  );
  const [portionId, setPortionId] = useState<PortionId>('M');
  const [selectedExtras, setSelectedExtras] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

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

  const lunchSupplements = useMemo(
    () =>
      store.supplements.filter(
        (s) =>
          s.enabled &&
          (s.id === 'vitamina-d' ||
            s.id === 'omega-3' ||
            s.scheduledTime === '14:00' ||
            s.name.toLowerCase().includes('vitamina d') ||
            s.name.toLowerCase().includes('ômega') ||
            s.name.toLowerCase().includes('omega')),
      ),
    [store.supplements],
  );

  const untakenLunchSupplements = lunchSupplements.filter(
    (s) => !store.todayLog.takenSupplementIds.includes(s.id),
  );

  if (!open || !selectedOption) return null;

  const toggleExtra = (id: string) => {
    setSelectedExtras((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleMarkLunchSupplements = () => {
    untakenLunchSupplements.forEach((s) => {
      store.toggleSupplement(s.id);
    });
  };

  const handleSubmit = () => {
    const extrasCount = selectedExtras.length;
    const portionTag = selectedPortion.id;
    const titleSuffix =
      extrasCount > 0 ? ` (${portionTag} +${extrasCount})` : ` (${portionTag})`;

    store.logMeal({
      slot: 'lunch',
      title: `Almoço da mãe: ${selectedOption.label}${titleSuffix}`,
      proteinGrams: macros.proteinGrams,
      calories: macros.calories,
      carbsGrams: macros.carbsGrams,
      fatGrams: macros.fatGrams,
      proteinSource: selectedOption.proteinSource,
      isMomsLunch: true,
    });

    onLogged?.(`Almoço registrado (+${macros.proteinGrams}g prot)`);
    setSelectedExtras([]);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="moms-lunch-title"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Fechar"
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-md fade-in"
      />

      {/* iOS Sheet */}
      <div className="nutre-sheet sheet-up relative z-10 w-full max-w-[430px] max-h-[89dvh] flex flex-col overflow-hidden">
        {/* Grabber */}
        <div className="pt-2.5 pb-1 flex justify-center shrink-0">
          <div className="w-9 h-1 rounded-full bg-[var(--muted)]/35" />
        </div>

        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 pb-3.5 border-b border-[var(--hairline)] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-full bg-[var(--amber-soft)] text-[var(--amber)] flex items-center justify-center shrink-0">
              <UtensilsCrossed className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3
                id="moms-lunch-title"
                className="text-[18px] font-bold tracking-[-0.02em] text-[var(--text)] leading-tight"
              >
                Almoço da Mãe
              </h3>
              <p className="text-[12.5px] text-[var(--muted)] mt-0.5">
                Arroz, feijão, salada + proteína do dia
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="nutre-press w-8 h-8 rounded-full bg-[var(--surface-2)] text-[var(--muted)] flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5 no-scrollbar">
          {/* Step 1: Protein Choice (Borderless Tonal Tiles) */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="nutre-section-header !px-0 !mb-0">
                1. Qual proteína hoje?
              </span>
              <span className="text-[11px] text-[var(--muted)]">
                Base prato M
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {MOMS_LUNCH_OPTIONS.map((option, idx) => {
                const isSelected = option.id === selectedOption.id;
                const isOddLast =
                  MOMS_LUNCH_OPTIONS.length % 2 === 1 &&
                  idx === MOMS_LUNCH_OPTIONS.length - 1;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setSelectedOptionId(option.id)}
                    className={`nutre-press text-left rounded-[18px] p-3 transition-all ${
                      isOddLast ? 'col-span-2' : ''
                    } ${
                      isSelected
                        ? 'bg-[var(--accent-soft)] ring-2 ring-[var(--accent)]'
                        : 'nutre-card-tonal'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className="text-[20px] leading-none"
                        aria-hidden="true"
                      >
                        {option.emoji}
                      </span>
                      <span
                        className={`font-rounded text-[11px] font-bold px-2 py-0.5 rounded-full ${
                          isSelected
                            ? 'bg-[var(--accent-solid)] text-white'
                            : 'bg-[var(--surface)] text-[var(--accent)]'
                        }`}
                      >
                        ~{option.baseProteinGrams}g
                      </span>
                    </div>
                    <p className="text-[13px] font-semibold text-[var(--text)] mt-2 leading-tight">
                      {option.label}
                    </p>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-snug line-clamp-2">
                      {option.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Native iOS Segmented Portion Control */}
          <div>
            <span className="nutre-section-header !px-0 mb-2 block">
              2. Tamanho do prato
            </span>
            <div className="nutre-segmented grid-cols-3">
              {LUNCH_PORTION_MULTIPLIERS.map((portion) => {
                const isSelected = portion.id === portionId;
                return (
                  <button
                    key={portion.id}
                    type="button"
                    data-active={isSelected ? 'true' : 'false'}
                    onClick={() => setPortionId(portion.id)}
                    className="nutre-segmented-btn nutre-press py-2 px-1.5 flex flex-col items-center justify-center"
                  >
                    <span className="font-rounded text-[14px] font-bold leading-none">
                      {portion.id}
                    </span>
                    <span className="text-[10.5px] font-medium opacity-75 mt-1 leading-none">
                      {portion.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 3: Optional Extras (Borderless Tonal) */}
          <div>
            <span className="nutre-section-header !px-0 mb-2 block">
              3. Extras opcionais
            </span>
            <div className="grid grid-cols-2 gap-2">
              {LUNCH_EXTRAS.map((extra) => {
                const active = selectedExtras.includes(extra.id);
                return (
                  <button
                    key={extra.id}
                    type="button"
                    onClick={() => toggleExtra(extra.id)}
                    className={`nutre-press flex items-start gap-2 rounded-[16px] p-2.5 text-left transition-all ${
                      active
                        ? 'bg-[var(--water-soft)] ring-1.5 ring-[var(--water)]'
                        : 'nutre-card-tonal'
                    }`}
                  >
                    <span
                      className="text-[16px] leading-none mt-0.5"
                      aria-hidden="true"
                    >
                      {extra.emoji}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[12px] font-semibold text-[var(--text)] leading-tight">
                        {extra.label}
                      </p>
                      <p className="font-rounded text-[11px] text-[var(--muted)] mt-0.5">
                        {extra.proteinGrams > 0
                          ? `+${extra.proteinGrams}g prot · `
                          : ''}
                        +{extra.calories} kcal
                      </p>
                    </div>
                    {active && (
                      <Check className="w-4 h-4 text-[var(--water)] shrink-0 mt-0.5 check-bounce" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Gentle Vitamina D + Ômega 3 Reminder (Borderless Soft Tint) */}
          {lunchSupplements.length > 0 && (
            <div
              className={`rounded-[18px] p-3.5 ${
                untakenLunchSupplements.length > 0
                  ? 'bg-[var(--amber-soft)]'
                  : 'bg-[var(--accent-soft)]'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {untakenLunchSupplements.length > 0 ? (
                  <Pill className="w-4 h-4 text-[var(--amber)] shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
                )}
                <div className="flex-1 min-w-0">
                  {untakenLunchSupplements.length > 0 ? (
                    <>
                      <p className="text-[13px] font-semibold text-[var(--text)] leading-snug">
                        Aproveite para tomar sua Vitamina D + Ômega 3 agora com o
                        almoço!
                      </p>
                      <p className="text-[11.5px] text-[var(--text-secondary)] mt-0.5 leading-snug">
                        A gordura da refeição melhora muito a absorção dos dois.
                      </p>
                      <button
                        type="button"
                        onClick={handleMarkLunchSupplements}
                        className="nutre-press mt-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--surface)] text-[var(--text)] text-[12px] font-semibold shadow-xs"
                      >
                        <Check className="w-3.5 h-3.5 text-[var(--accent)] stroke-[2.8]" />
                        Marcar{' '}
                        {untakenLunchSupplements
                          .map((s) =>
                            s.id === 'vitamina-d'
                              ? 'Vit D'
                              : s.id === 'omega-3'
                                ? 'Ômega 3'
                                : s.name,
                          )
                          .join(' + ')}{' '}
                        como tomado{untakenLunchSupplements.length > 1 ? 's' : ''}
                      </button>
                    </>
                  ) : (
                    <p className="text-[13px] font-semibold text-[var(--accent)] leading-snug">
                      Vitamina D e Ômega 3 já marcados hoje! Absorção garantida.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Macro Preview & Single Solid Primary CTA Footer */}
        <div className="px-5 pt-3 pb-4 pb-safe border-t border-[var(--hairline)] bg-[var(--surface)] shrink-0">
          <div className="nutre-card-tonal flex items-center justify-between gap-2 mb-3 px-3.5 py-2.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <Sparkles className="w-4 h-4 text-[var(--accent)] shrink-0" />
              <span className="text-[12px] font-medium text-[var(--text-secondary)] truncate">
                Estimativa do prato
              </span>
            </div>
            <div className="flex items-center gap-3 font-rounded shrink-0">
              <span className="text-[15px] font-extrabold text-[var(--accent)]">
                {macros.proteinGrams}g prot
              </span>
              <span className="text-[13px] font-semibold text-[var(--text)]">
                {macros.calories} kcal
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSubmit}
            className="nutre-press w-full min-h-[50px] rounded-[16px] bg-[var(--accent-solid)] text-white text-[15px] font-bold tracking-[-0.01em] shadow-md flex items-center justify-center gap-2"
          >
            <Check className="w-5 h-5 stroke-[2.5]" />
            Registrar Almoço ({macros.proteinGrams}g prot)
          </button>
        </div>
      </div>
    </div>
  );
}
