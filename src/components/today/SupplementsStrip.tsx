import {
  Check,
  ChevronRight,
  Droplets,
  Flame,
  Pill,
  Sun,
  Zap,
} from 'lucide-react';
import type { AppTab, SupplementItem } from '../../types';
import type { NutreStore } from '../../store/useNutreStore';
import { getShortSupplementName, parseTimeToMinutes } from './todayHelpers';

interface SupplementsStripProps {
  store: NutreStore;
  nowMinutes: number;
  onNavigateTab: (tab: AppTab) => void;
  onFeedback?: (msg: string) => void;
}

function getSupplementIcon(item: SupplementItem) {
  const id = item.id.toLowerCase();
  const name = item.name.toLowerCase();
  if (id.includes('vitamina-d') || name.includes('vitamina d')) {
    return Sun;
  }
  if (id.includes('omega') || name.includes('ômega') || name.includes('omega')) {
    return Droplets;
  }
  if (
    id.includes('creatina') ||
    id.includes('whey') ||
    name.includes('creatina') ||
    name.includes('whey')
  ) {
    return Zap;
  }
  return Pill;
}

function hexToSoftBg(hex: string | undefined): string {
  if (!hex || !hex.startsWith('#') || (hex.length !== 7 && hex.length !== 4)) {
    return 'var(--violet-soft)';
  }
  let r = 139;
  let g = 92;
  let b = 246;
  if (hex.length === 7) {
    r = parseInt(hex.slice(1, 3), 16);
    g = parseInt(hex.slice(3, 5), 16);
    b = parseInt(hex.slice(5, 7), 16);
  } else {
    r = parseInt(hex[1] + hex[1], 16);
    g = parseInt(hex[2] + hex[2], 16);
    b = parseInt(hex[3] + hex[3], 16);
  }
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return 'var(--violet-soft)';
  }
  return `rgba(${r}, ${g}, ${b}, 0.16)`;
}

export function SupplementsStrip({
  store,
  nowMinutes,
  onNavigateTab,
  onFeedback,
}: SupplementsStripProps) {
  const enabledSupplements = [...store.supplements]
    .filter((s) => s.enabled)
    .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));

  if (enabledSupplements.length === 0) return null;

  const takenSet = new Set(store.todayLog.takenSupplementIds);
  const takenCount = enabledSupplements.filter((s) => takenSet.has(s.id)).length;

  const handleToggle = (item: SupplementItem) => {
    const wasTaken = takenSet.has(item.id);
    store.toggleSupplement(item.id);
    if (!wasTaken && onFeedback) {
      onFeedback(
        item.proteinBonusGrams
          ? `${getShortSupplementName(item.id, item.name)} marcado (+${item.proteinBonusGrams}g prot)`
          : `${getShortSupplementName(item.id, item.name)} marcado como tomado`,
      );
    }
  };

  return (
    <section aria-label="Checklist de Suplementos">
      {/* External iOS Section Header */}
      <div className="flex items-center justify-between gap-2 px-1 mb-2">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="nutre-section-header !px-0 !mb-0">
            Suplementos ·{' '}
            <span className="font-rounded text-[var(--text)]">
              {takenCount}/{enabledSupplements.length}
            </span>
          </h2>
          {store.supplementStreakDays > 0 && (
            <span className="inline-flex items-center gap-0.5 font-rounded text-[11px] font-bold text-[var(--amber)]">
              <Flame className="w-3 h-3" />
              {store.supplementStreakDays}d
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onNavigateTab('supplements')}
          className="nutre-press inline-flex items-center gap-0.5 text-[12px] font-semibold text-[var(--water)] shrink-0"
        >
          Gerenciar
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Apple Health Medications Horizontal 1-Tap Pill Strip */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 pb-1">
        {enabledSupplements.map((item) => {
          const isTaken = takenSet.has(item.id);
          const schedMin = parseTimeToMinutes(item.scheduledTime);
          const isDueNow = !isTaken && nowMinutes >= schedMin;
          const Icon = getSupplementIcon(item);
          const shortName = getShortSupplementName(item.id, item.name);
          const color = item.color || '#A78BFA';

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleToggle(item)}
              aria-pressed={isTaken}
              aria-label={`${item.name} às ${item.scheduledTime} — ${isTaken ? 'tomado' : 'pendente'}`}
              className={`nutre-card nutre-press !rounded-[18px] px-3 py-2.5 flex items-center gap-2.5 shrink-0 min-w-[144px] text-left transition-opacity ${
                isTaken ? 'opacity-60' : 'opacity-100'
              }`}
            >
              {/* Soft Colored Pharmaceutical Icon Circle */}
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
                style={{ backgroundColor: hexToSoftBg(color), color }}
              >
                <Icon className="w-4 h-4" />
              </div>

              {/* Short Name + Time */}
              <div className="min-w-0 flex-1">
                <p
                  className={`text-[13px] font-semibold leading-tight truncate ${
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
                  <span className="font-rounded text-[11px] font-medium text-[var(--muted)] leading-none">
                    {item.scheduledTime}
                    {item.proteinBonusGrams && !isTaken
                      ? ` · +${item.proteinBonusGrams}g`
                      : ''}
                  </span>
                </div>
              </div>

              {/* Circular iOS Health Check */}
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                  isTaken
                    ? 'bg-[var(--accent-solid)] text-white check-bounce'
                    : isDueNow
                      ? 'border-[1.8px] border-[var(--amber)] bg-transparent'
                      : 'border-[1.8px] border-[var(--border-strong)] bg-transparent'
                }`}
              >
                {isTaken && <Check className="w-3.5 h-3.5 stroke-[3]" />}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
