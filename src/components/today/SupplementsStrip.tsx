import { Check, CheckCheck, ChevronRight, Flame } from 'lucide-react';
import type { AppTab, SupplementItem } from '../../types';
import type { NutreStore } from '../../store/useNutreStore';
import { SupplementGlyph, getSupplementSoftBg, useNutreUI } from '../ui';
import { getShortSupplementName, parseTimeToMinutes } from './todayHelpers';

interface SupplementsStripProps {
  store: NutreStore;
  nowMinutes: number;
  onNavigateTab: (tab: AppTab) => void;
}

function isWheyItem(item: SupplementItem): boolean {
  return (
    item.id.toLowerCase() === 'whey' ||
    item.name.toLowerCase().includes('whey')
  );
}

export function SupplementsStrip({
  store,
  nowMinutes,
  onNavigateTab,
}: SupplementsStripProps) {
  const { showToast } = useNutreUI();

  const enabledSupplements = [...store.supplements]
    .filter((s) => s.enabled)
    .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));

  if (enabledSupplements.length === 0) return null;

  const takenSet = new Set(store.todayLog.takenSupplementIds);
  const takenCount = enabledSupplements.filter((s) => takenSet.has(s.id)).length;

  const allPending = enabledSupplements.filter((s) => !takenSet.has(s.id));
  const duePending = allPending.filter(
    (s) => nowMinutes >= parseTimeToMinutes(s.scheduledTime),
  );
  const batchTargets = duePending.length > 0 ? duePending : allPending;

  const handleToggle = (item: SupplementItem) => {
    const wasTaken = takenSet.has(item.id);
    store.toggleSupplement(item.id);

    const shortName = getShortSupplementName(item.id, item.name);
    if (!wasTaken) {
      const addsProtein =
        Boolean(item.proteinBonusGrams) &&
        !(isWheyItem(item) && store.wheyCoveredByMeal);
      showToast({
        message: addsProtein
          ? `${shortName} marcado (+${item.proteinBonusGrams}g prot)`
          : `${shortName} marcado como tomado`,
        tone: 'success',
        actionLabel: 'Desfazer',
        onAction: () => {
          store.toggleSupplement(item.id);
        },
      });
    } else {
      showToast({
        message: `${shortName} desmarcado`,
        tone: 'neutral',
      });
    }
  };

  const handleBatchTakePending = () => {
    if (batchTargets.length === 0) return;
    const ids = batchTargets.map((s) => s.id);
    store.markSupplementsTaken(ids);

    showToast({
      message:
        ids.length === 1
          ? `${getShortSupplementName(batchTargets[0].id, batchTargets[0].name)} marcado`
          : `${ids.length} suplementos marcados`,
      tone: 'success',
      actionLabel: 'Desfazer',
      onAction: () => {
        ids.forEach((id) => store.toggleSupplement(id));
      },
    });
  };

  return (
    <section aria-label="Suplementos de hoje">
      {/* External iOS Section Header */}
      <div className="flex items-center justify-between gap-2 px-1 mb-2">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="nutre-section-header !px-0 !mb-0">
            Suplementos ·{' '}
            <span className="font-rounded nutre-tabular text-[var(--text)]">
              {takenCount}/{enabledSupplements.length}
            </span>
          </h2>
          {store.supplementStreakDays > 0 && (
            <span className="inline-flex items-center gap-0.5 font-rounded nutre-tabular text-[11px] font-bold text-[var(--amber)]">
              <Flame className="w-3 h-3" />
              {store.supplementStreakDays}d
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onNavigateTab('supplements')}
          className="nutre-press inline-flex items-center gap-0.5 min-h-[40px] px-2 -mr-1 text-[12px] font-semibold text-[var(--water)] shrink-0"
        >
          Gerenciar
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* All 5 Supplements Visible at Once in Compact 2-Row Flex-Wrap Chips */}
      <div className="flex flex-wrap gap-2">
        {enabledSupplements.map((item) => {
          const isTaken = takenSet.has(item.id);
          const schedMin = parseTimeToMinutes(item.scheduledTime);
          const isDueNow = !isTaken && nowMinutes >= schedMin;
          const shortName = getShortSupplementName(item.id, item.name);
          const color = item.color || '#A78BFA';

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleToggle(item)}
              aria-pressed={isTaken}
              aria-label={`${item.name} às ${item.scheduledTime} — ${isTaken ? 'tomado' : 'pendente'}`}
              className={`nutre-card nutre-press !rounded-[16px] min-h-[44px] px-2.5 py-1.5 flex items-center gap-2 text-left transition-opacity ${
                isTaken
                  ? 'opacity-65'
                  : isDueNow
                    ? 'ring-1 ring-[var(--amber)]/40'
                    : ''
              }`}
            >
              {/* Canonical SupplementGlyph (morphs to emerald check when taken) */}
              <span
                className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                  isTaken ? 'bg-[var(--accent-solid)] text-white check-bounce' : ''
                }`}
                style={
                  isTaken
                    ? undefined
                    : { backgroundColor: getSupplementSoftBg(color), color }
                }
              >
                {isTaken ? (
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                ) : (
                  <SupplementGlyph item={item} size={15} />
                )}
              </span>

              <div className="min-w-0 pr-0.5">
                <p
                  className={`text-[12.5px] font-semibold leading-tight whitespace-nowrap ${
                    isTaken
                      ? 'text-[var(--muted)] line-through'
                      : 'text-[var(--text)]'
                  }`}
                >
                  {shortName}
                </p>
                <div className="flex items-center gap-1 mt-0.5">
                  {isDueNow && (
                    <span
                      aria-hidden="true"
                      className="w-1.5 h-1.5 rounded-full bg-[var(--amber)] shrink-0"
                    />
                  )}
                  <span className="font-rounded nutre-tabular text-[10.5px] font-medium text-[var(--muted)] leading-none">
                    {item.scheduledTime}
                  </span>
                </div>
              </div>
            </button>
          );
        })}

        {/* 1-Tap Batch Action Pill for Pending Supplements */}
        {batchTargets.length > 0 && (
          <button
            type="button"
            onClick={handleBatchTakePending}
            className="nutre-press min-h-[44px] px-3.5 rounded-[16px] bg-[var(--accent-soft)] text-[var(--accent)] text-[12.5px] font-bold inline-flex items-center gap-1.5"
          >
            <CheckCheck className="w-4 h-4 shrink-0" />
            <span className="nutre-tabular whitespace-nowrap">
              Tomar pendentes ({batchTargets.length})
            </span>
          </button>
        )}
      </div>
    </section>
  );
}
