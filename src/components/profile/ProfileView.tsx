import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  Flame,
  Minus,
  Moon,
  Plus,
  RotateCcw,
  Scale,
  Smartphone,
  Sun,
  Upload,
} from 'lucide-react';
import { m, useReducedMotion } from 'motion/react';
import type { NutreStore } from '../../store/useNutreStore';
import {
  AnimatedNumber,
  Collapsible,
  SPRINGS,
  SegmentedControl,
  useNutreUI,
} from '../ui';
import { IosInstallGuideSheet } from './IosInstallGuideSheet';

interface ProfileViewProps {
  store: NutreStore;
}

const WATER_RATE_OPTIONS = [
  { value: '35', label: '35 ml/kg' },
  { value: '40', label: '40 ml/kg' },
  { value: '45', label: '45 ml/kg' },
] as const;

const TRAINING_BONUS_OPTIONS = [
  { value: '0', label: '0 ml' },
  { value: '500', label: '+500 ml' },
  { value: '750', label: '+750 ml' },
] as const;

const PROTEIN_RATE_OPTIONS = [
  { value: '1.6', label: '1,6 g/kg' },
  { value: '1.8', label: '1,8 g/kg' },
  { value: '2.0', label: '2,0 g/kg' },
  { value: '2.2', label: '2,2 g/kg' },
] as const;

const ROUTINE_SLOTS = [
  { key: 'wakeTime', label: 'Acordar' },
  { key: 'breakfastTime', label: 'Café da manhã' },
  { key: 'workoutStart', label: 'Academia (início)' },
  { key: 'workoutEnd', label: 'Academia (fim)' },
  { key: 'lunchTime', label: 'Almoço da mãe' },
  { key: 'afternoonTime', label: 'Whey / Tarde' },
  { key: 'dinnerTime', label: 'Jantar' },
] as const;

function formatShortBrDate(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}`;
}

function formatKg(val: number): string {
  return val.toFixed(1).replace('.', ',');
}

function formatKgWithUnit(val: number): string {
  return `${formatKg(val)} kg`;
}

/**
 * Generates a smooth cubic Bezier (Catmull-Rom) SVG path through plotted weight points.
 */
function buildSmoothBezierPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  if (points.length === 2) {
    const [p0, p1] = points;
    const midX = ((p0.x + p1.x) / 2).toFixed(1);
    return `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} C ${midX} ${p0.y.toFixed(1)}, ${midX} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }

  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export function ProfileView({ store }: ProfileViewProps) {
  const { profile } = store;
  const { showToast } = useNutreUI();
  const prefersReducedMotion = useReducedMotion();

  const [weightInput, setWeightInput] = useState<string>(
    profile.currentWeightKg.toFixed(1),
  );
  const [routineOpen, setRoutineOpen] = useState(false);
  const [installSheetOpen, setInstallSheetOpen] = useState(false);
  const [resetStep, setResetStep] = useState<0 | 1 | 2>(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setWeightInput(profile.currentWeightKg.toFixed(1));
  }, [profile.currentWeightKg]);

  const parsedDraftKg = useMemo(() => {
    const normalized = weightInput.replace(',', '.').trim();
    const num = Number(normalized);
    if (!Number.isFinite(num) || num < 35 || num > 220) {
      return profile.currentWeightKg;
    }
    return Math.round(num * 10) / 10;
  }, [weightInput, profile.currentWeightKg]);

  const hasWeightChange = Math.abs(parsedDraftKg - profile.currentWeightKg) >= 0.05;

  // Real-time preview of dynamically recalculated targets
  const liveBaseWaterMl = Math.round(parsedDraftKg * profile.waterMlPerKg);
  const liveTrainingWaterMl = liveBaseWaterMl + profile.trainingDayWaterBonusMl;
  const currentBaseWaterMl = Math.round(profile.currentWeightKg * profile.waterMlPerKg);
  const currentTrainingWaterMl = currentBaseWaterMl + profile.trainingDayWaterBonusMl;
  const waterDeltaMl = liveBaseWaterMl - currentBaseWaterMl;

  const liveProteinG = Math.round(parsedDraftKg * profile.proteinGramsPerKg);
  const currentProteinG = Math.round(profile.currentWeightKg * profile.proteinGramsPerKg);
  const proteinDeltaG = liveProteinG - currentProteinG;

  const remainingToGoal = Math.max(0, profile.goalWeightKg - profile.currentWeightKg);

  // Smooth Cubic Bezier Chart directly on Hero Card (Zero Nested Box)
  const chartData = useMemo(() => {
    const history = store.weightHistory.slice(-10);
    if (history.length === 0) return null;

    const values = [...history.map((h) => h.kg), profile.goalWeightKg];
    const minVal = Math.min(...values) - 0.8;
    const maxVal = Math.max(...values) + 0.8;
    const span = Math.max(1, maxVal - minVal);

    const width = 320;
    const height = 96;
    const padX = 14;
    const padY = 14;
    const baselineY = height - padY;

    const toY = (kg: number) =>
      baselineY - ((kg - minVal) / span) * (height - padY * 2);

    const points = history.map((entry, idx) => {
      const x =
        history.length === 1
          ? width * 0.24
          : padX + (idx / (history.length - 1)) * (width - padX * 2);
      return { x, y: toY(entry.kg), entry };
    });

    const goalY = toY(profile.goalWeightKg);
    const curvePath = buildSmoothBezierPath(points);
    const areaPath =
      points.length >= 2
        ? `${curvePath} L ${points[points.length - 1].x.toFixed(1)} ${baselineY.toFixed(1)} L ${points[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z`
        : '';

    return { width, height, baselineY, points, goalY, curvePath, areaPath };
  }, [store.weightHistory, profile.goalWeightKg]);

  const themeOptions = useMemo(
    () => [
      { value: 'dark' as const, label: 'Escuro', icon: <Moon className="w-3.5 h-3.5" /> },
      { value: 'light' as const, label: 'Claro', icon: <Sun className="w-3.5 h-3.5" /> },
    ],
    [],
  );

  const handleStepWeight = (delta: number) => {
    const next = Math.max(35, Math.min(220, Math.round((parsedDraftKg + delta) * 10) / 10));
    setWeightInput(next.toFixed(1));
  };

  const handleSaveWeight = () => {
    store.logWeight(parsedDraftKg);
    showToast({
      message: `Peso atualizado para ${formatKg(parsedDraftKg)} kg · Metas recalculadas.`,
      tone: 'success',
    });
  };

  const handleExportBackup = () => {
    try {
      const json = store.exportBackupJson();
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `nutre-backup-${store.todayKey}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast({
        message: 'Backup JSON exportado.',
        tone: 'success',
      });
    } catch {
      showToast({
        message: 'Não foi possível exportar o backup.',
        tone: 'warning',
      });
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const raw = await file.text();
      const result = store.importBackupJson(raw);
      if (!result.ok) {
        showToast({
          message: result.error ?? 'Arquivo de backup inválido.',
          tone: 'warning',
        });
      } else {
        showToast({
          message: 'Backup restaurado com sucesso.',
          tone: 'success',
        });
      }
    } catch {
      showToast({
        message: 'Não foi possível ler o arquivo JSON.',
        tone: 'warning',
      });
    }
  };

  const handleConfirmReset = () => {
    store.resetAllData();
    setResetStep(0);
    showToast({
      message: 'Dados restaurados para o padrão inicial.',
      tone: 'info',
    });
  };

  const recentWeightEntries = useMemo(
    () => store.weightHistory.slice(-4).reverse(),
    [store.weightHistory],
  );

  const activeProteinValue = useMemo(() => {
    const match = PROTEIN_RATE_OPTIONS.find(
      (opt) => Math.abs(Number(opt.value) - profile.proteinGramsPerKg) < 0.01,
    );
    return match ? match.value : '2.0';
  }, [profile.proteinGramsPerKg]);

  return (
    <div className="px-4 pt-safe pb-8 space-y-6">
      {/* Clean Header */}
      <header className="pt-2 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-bold tracking-[-0.03em] leading-[1.12] text-[var(--text)]">
            Perfil
          </h1>
          <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">
            {profile.name} · Hipertrofia
          </p>
        </div>
        <div
          aria-hidden="true"
          className="w-[38px] h-[38px] rounded-full bg-gradient-to-br from-emerald-500 to-cyan-500 flex items-center justify-center text-white font-bold text-[16px] shadow-sm shrink-0"
        >
          {(profile.name || 'N').charAt(0).toUpperCase()}
        </div>
      </header>

      {/* Hero Card: Evolução de Peso (Apple Health Summary — ZERO Nested Boxes!) */}
      <section className="nutre-card p-4">
        <div>
          <div className="flex items-baseline gap-1.5">
            <AnimatedNumber
              value={profile.currentWeightKg}
              format={formatKg}
              className="font-rounded text-[36px] font-extrabold tracking-[-0.03em] leading-none text-[var(--text)]"
            />
            <span className="font-rounded text-[16px] font-semibold text-[var(--muted)]">
              kg
            </span>
          </div>
          <p className="text-[12.5px] text-[var(--text-secondary)] mt-1.5 font-rounded nutre-tabular">
            {remainingToGoal > 0
              ? `Faltam ${formatKg(remainingToGoal)} kg para ${formatKg(profile.goalWeightKg)} kg · ${profile.heightCm} cm`
              : `Meta de ${formatKg(profile.goalWeightKg)} kg atingida · ${profile.heightCm} cm`}
          </p>
        </div>

        {/* Smooth Cubic Bezier Chart directly on Hero Surface */}
        {chartData && (
          <div className="mt-3">
            <svg
              viewBox={`0 0 ${chartData.width} ${chartData.height}`}
              className="w-full h-[96px] overflow-visible"
              role="img"
              aria-label="Curva de evolução de peso"
            >
              <defs>
                <linearGradient id="nutreWeightAreaV2" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Dashed Goal Line */}
              <line
                x1={6}
                y1={chartData.goalY}
                x2={chartData.width - 6}
                y2={chartData.goalY}
                stroke="var(--accent)"
                strokeOpacity="0.38"
                strokeWidth="1.2"
                strokeDasharray="4 4"
              />
              <text
                x={chartData.width - 8}
                y={Math.max(10, chartData.goalY - 5)}
                textAnchor="end"
                fill="var(--accent)"
                fontSize="10"
                fontWeight="700"
              >
                Meta {formatKg(profile.goalWeightKg)} kg
              </text>

              {/* Projected gentle dotted line when only 1 entry exists */}
              {chartData.points.length === 1 && (
                <path
                  d={`M ${chartData.points[0].x.toFixed(1)} ${chartData.points[0].y.toFixed(1)} C ${(chartData.width * 0.52).toFixed(1)} ${chartData.points[0].y.toFixed(1)}, ${(chartData.width * 0.68).toFixed(1)} ${chartData.goalY.toFixed(1)}, ${(chartData.width - 14).toFixed(1)} ${chartData.goalY.toFixed(1)}`}
                  fill="none"
                  stroke="var(--accent)"
                  strokeOpacity="0.28"
                  strokeWidth="2"
                  strokeDasharray="3 5"
                  strokeLinecap="round"
                />
              )}

              {/* Smooth Area Fill */}
              {chartData.areaPath && (
                <path d={chartData.areaPath} fill="url(#nutreWeightAreaV2)" />
              )}

              {/* Smooth Cubic Bezier Curve */}
              {chartData.points.length >= 2 && (
                <path
                  d={chartData.curvePath}
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="2.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* Data Points */}
              {chartData.points.map((pt, idx) => {
                const isLatest = idx === chartData.points.length - 1;
                return (
                  <g key={`${pt.entry.date}-${idx}`}>
                    {isLatest && (
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={9}
                        fill="var(--accent)"
                        fillOpacity="0.18"
                      />
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isLatest ? 4.5 : 3}
                      fill="var(--accent)"
                      stroke="var(--surface)"
                      strokeWidth="2"
                    />
                  </g>
                );
              })}
            </svg>

            {/* Quiet Recent History Line (avoids repeating headline weight when only 1 entry) */}
            <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pt-0.5 text-[11.5px] font-rounded nutre-tabular text-[var(--muted)]">
              {recentWeightEntries.length === 1 ? (
                <span className="font-medium">
                  Última pesagem em {formatShortBrDate(recentWeightEntries[0].date)}
                </span>
              ) : (
                recentWeightEntries.map((entry, idx) => (
                  <span
                    key={`${entry.date}-${idx}`}
                    className={`shrink-0 ${
                      idx === 0 ? 'font-bold text-[var(--text)]' : 'font-medium'
                    }`}
                  >
                    {formatShortBrDate(entry.date)} · {formatKg(entry.kg)} kg
                  </span>
                ))
              )}
            </div>
          </div>
        )}

        {/* Inline Weight Stepper (-0.1 / +0.1) + Progressive Disclosure Save Panel */}
        <div className="pt-3.5 mt-3.5 border-t border-[var(--hairline)]">
          <div className="rounded-[16px] bg-[var(--surface-2)] p-1 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => handleStepWeight(-0.1)}
              aria-label="Diminuir 0,1 kg"
              className="min-w-[42px] min-h-[42px] rounded-[12px] bg-[var(--surface)]/75 nutre-hover-surface flex items-center justify-center text-[var(--text)] nutre-press shrink-0"
            >
              <Minus className="w-4 h-4" />
            </button>

            <div className="flex items-baseline justify-center gap-1 min-w-0 flex-1">
              <input
                type="number"
                step="0.1"
                min="35"
                max="220"
                inputMode="decimal"
                aria-label="Peso atual em kg"
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                onBlur={() => setWeightInput(parsedDraftKg.toFixed(1))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && hasWeightChange) {
                    handleSaveWeight();
                  }
                }}
                className="w-[74px] bg-transparent text-center font-rounded nutre-tabular text-[18px] font-bold text-[var(--text)] focus:outline-none"
              />
              <span className="text-[13px] font-semibold text-[var(--muted)]">kg</span>
            </div>

            <button
              type="button"
              onClick={() => handleStepWeight(0.1)}
              aria-label="Aumentar 0,1 kg"
              className="min-w-[42px] min-h-[42px] rounded-[12px] bg-[var(--surface)]/75 nutre-hover-surface flex items-center justify-center text-[var(--text)] nutre-press shrink-0"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <Collapsible open={hasWeightChange}>
            <div className="pt-3 space-y-2.5">
              <p className="text-[12.5px] text-[var(--text-secondary)] font-rounded nutre-tabular leading-relaxed flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <span className="text-[var(--muted)] font-sans">Recalcula →</span>
                <span>
                  <strong className="text-[var(--text)]">
                    {liveBaseWaterMl.toLocaleString('pt-BR')} ml
                  </strong>{' '}
                  <span className="text-[var(--muted)]">
                    (treino {liveTrainingWaterMl.toLocaleString('pt-BR')})
                  </span>
                  {waterDeltaMl !== 0 && (
                    <span className="ml-1 font-bold text-[var(--water)]">
                      {waterDeltaMl > 0 ? `+${waterDeltaMl}` : waterDeltaMl}
                    </span>
                  )}
                </span>
                <span className="text-[var(--muted)]">·</span>
                <span>
                  <strong className="text-[var(--text)]">{liveProteinG} g/dia</strong>
                  {proteinDeltaG !== 0 && (
                    <span className="ml-1 font-bold text-[var(--accent)]">
                      {proteinDeltaG > 0 ? `+${proteinDeltaG}` : proteinDeltaG}g
                    </span>
                  )}
                </span>
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setWeightInput(profile.currentWeightKg.toFixed(1))}
                  className="min-h-[44px] px-3.5 rounded-[14px] bg-[var(--surface-2)] text-[13.5px] font-semibold text-[var(--text-secondary)] nutre-press shrink-0"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSaveWeight}
                  className="flex-1 min-h-[44px] px-4 rounded-[14px] bg-[var(--accent-solid)] text-white font-semibold text-[14px] flex items-center justify-center gap-1.5 shadow-sm nutre-press"
                >
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  <span>Salvar novo peso</span>
                </button>
              </div>
            </div>
          </Collapsible>
        </div>
      </section>

      {/* Group 1: METAS DINÂMICAS */}
      <section>
        <h2 className="nutre-section-header">Metas dinâmicas</h2>
        <div className="nutre-inset-group">
          {/* Row 1: Água por kg */}
          <div className="nutre-inset-row px-4 py-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[15px] font-semibold text-[var(--text)]">
                Água por kg
              </span>
              <span className="font-rounded nutre-tabular text-[13px] font-bold text-[var(--water)]">
                <AnimatedNumber value={currentBaseWaterMl} /> ml base
              </span>
            </div>
            <SegmentedControl
              layoutId="profile-water-rate"
              ariaLabel="Água por quilo"
              options={WATER_RATE_OPTIONS}
              value={String(profile.waterMlPerKg) as '35' | '40' | '45'}
              onChange={(val) => store.updateProfile({ waterMlPerKg: Number(val) })}
            />
          </div>

          {/* Row 2: Bônus dia de treino */}
          <div className="nutre-inset-row px-4 py-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[15px] font-semibold text-[var(--text)]">
                Bônus dia de treino
              </span>
              <span className="font-rounded nutre-tabular text-[12.5px] text-[var(--muted)]">
                Treino: <AnimatedNumber value={currentTrainingWaterMl} /> ml
              </span>
            </div>
            <SegmentedControl
              layoutId="profile-training-bonus"
              ariaLabel="Bônus de água em dia de treino"
              options={TRAINING_BONUS_OPTIONS}
              value={String(profile.trainingDayWaterBonusMl) as '0' | '500' | '750'}
              onChange={(val) =>
                store.updateProfile({ trainingDayWaterBonusMl: Number(val) })
              }
            />
          </div>

          {/* Row 3: Meta de proteína */}
          <div className="nutre-inset-row px-4 py-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[15px] font-semibold text-[var(--text)]">
                Meta de proteína
              </span>
              <span className="font-rounded nutre-tabular text-[13px] font-bold text-[var(--accent)]">
                <AnimatedNumber value={currentProteinG} /> g/dia
              </span>
            </div>
            <SegmentedControl
              layoutId="profile-protein-rate"
              ariaLabel="Meta de proteína por quilo"
              options={PROTEIN_RATE_OPTIONS}
              value={activeProteinValue}
              onChange={(val) => store.updateProfile({ proteinGramsPerKg: Number(val) })}
              className="[&_button]:px-1.5 [&_button]:text-[12.5px]"
            />
            <p className="text-[11.5px] text-[var(--muted)] nutre-tabular">
              Piso mínimo: <strong className="text-[var(--text-secondary)]">124g</strong> · Ideal:
              1,8–2,0 g/kg
            </p>
          </div>

          {/* Row 4: Calorias/dia (Unified iOS Stepper) */}
          <div className="nutre-inset-row px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-[var(--amber-soft)] text-[var(--amber)] flex items-center justify-center shrink-0">
                <Flame className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[15px] font-medium text-[var(--text)] leading-tight">
                  Calorias/dia
                </p>
                {profile.caloriesTarget !== 2563 && (
                  <button
                    type="button"
                    onClick={() => store.updateProfile({ caloriesTarget: 2563 })}
                    className="min-h-[42px] -my-2 inline-flex items-center text-[11.5px] font-semibold text-[var(--accent)] nutre-press"
                  >
                    Voltar p/ 2.563
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center bg-[var(--surface-2)] rounded-[13px] p-0.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  store.updateProfile({
                    caloriesTarget: Math.max(1500, profile.caloriesTarget - 50),
                  })
                }
                aria-label="Diminuir 50 kcal"
                className="min-w-[42px] min-h-[42px] rounded-[11px] nutre-hover-surface flex items-center justify-center text-[var(--text)] nutre-press"
              >
                <Minus className="w-4 h-4" />
              </button>
              <AnimatedNumber
                value={profile.caloriesTarget}
                className="font-rounded text-[14.5px] font-bold text-[var(--text)] min-w-[54px] text-center"
              />
              <button
                type="button"
                onClick={() =>
                  store.updateProfile({
                    caloriesTarget: Math.min(4500, profile.caloriesTarget + 50),
                  })
                }
                aria-label="Aumentar 50 kcal"
                className="min-w-[42px] min-h-[42px] rounded-[11px] nutre-hover-surface flex items-center justify-center text-[var(--text)] nutre-press"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Row 5: Meta de peso (Unified iOS Stepper) */}
          <div className="nutre-inset-row px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
                <Scale className="w-4 h-4" />
              </span>
              <p className="text-[15px] font-medium text-[var(--text)]">Meta de peso</p>
            </div>

            <div className="flex items-center bg-[var(--surface-2)] rounded-[13px] p-0.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  store.updateProfile({
                    goalWeightKg: Math.max(
                      45,
                      Math.round((profile.goalWeightKg - 0.5) * 10) / 10,
                    ),
                  })
                }
                aria-label="Diminuir meta de peso"
                className="min-w-[42px] min-h-[42px] rounded-[11px] nutre-hover-surface flex items-center justify-center text-[var(--text)] nutre-press"
              >
                <Minus className="w-4 h-4" />
              </button>
              <AnimatedNumber
                value={profile.goalWeightKg}
                format={formatKgWithUnit}
                className="font-rounded text-[14.5px] font-bold text-[var(--text)] min-w-[66px] text-center"
              />
              <button
                type="button"
                onClick={() =>
                  store.updateProfile({
                    goalWeightKg: Math.min(
                      150,
                      Math.round((profile.goalWeightKg + 0.5) * 10) / 10,
                    ),
                  })
                }
                aria-label="Aumentar meta de peso"
                className="min-w-[42px] min-h-[42px] rounded-[11px] nutre-hover-surface flex items-center justify-center text-[var(--text)] nutre-press"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Group 2: HORÁRIOS DA ROTINA (Collapsed by default — ~340px scroll savings) */}
      <section>
        <h2 className="nutre-section-header">Rotina</h2>
        <div className="nutre-inset-group">
          <button
            type="button"
            onClick={() => setRoutineOpen((prev) => !prev)}
            aria-expanded={routineOpen}
            aria-controls="profile-routine-hours"
            className="w-full min-h-[56px] px-4 py-3.5 flex items-center gap-3 text-left active:bg-[var(--surface-2)]/50 transition-colors nutre-press"
          >
            <span className="w-9 h-9 rounded-full bg-[var(--water-soft)] text-[var(--water)] flex items-center justify-center shrink-0">
              <Clock className="w-[18px] h-[18px]" />
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-[15px] font-semibold text-[var(--text)] leading-snug">
                Horários da rotina
              </p>
              <p className="text-[12.5px] text-[var(--text-secondary)] font-rounded nutre-tabular mt-0.5">
                {profile.wakeTime} – {profile.dinnerTime}
              </p>
            </div>
            <m.span
              animate={{ rotate: routineOpen ? 180 : 0 }}
              transition={prefersReducedMotion ? { duration: 0 } : SPRINGS.snappy}
              aria-hidden="true"
              className="text-[var(--muted)] shrink-0 flex items-center justify-center"
            >
              <ChevronDown className="w-4 h-4" />
            </m.span>
          </button>

          <Collapsible id="profile-routine-hours" open={routineOpen}>
            <div className="border-t border-[var(--hairline)]">
              <p className="px-4 pt-3 pb-2 text-[12px] text-[var(--text-secondary)] leading-snug">
                Os horários ajustam automaticamente seus marcos diários de água.
              </p>
              <div>
                {ROUTINE_SLOTS.map(({ key, label }) => (
                  <label
                    key={key}
                    className="nutre-inset-row min-h-[48px] px-4 py-2 flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <span className="text-[14.5px] font-medium text-[var(--text)]">{label}</span>
                    <input
                      type="time"
                      value={profile[key]}
                      onChange={(e) => store.updateProfile({ [key]: e.target.value })}
                      className="min-h-[42px] bg-[var(--surface-2)] rounded-[12px] px-3 py-1.5 font-rounded nutre-tabular text-[16px] font-semibold text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
                    />
                  </label>
                ))}
              </div>
            </div>
          </Collapsible>
        </div>
      </section>

      {/* Group 3: APARÊNCIA & APP */}
      <section>
        <h2 className="nutre-section-header">Aparência &amp; app</h2>
        <div className="nutre-inset-group">
          <div className="nutre-inset-row px-4 py-3.5 space-y-2.5">
            <span className="block text-[15px] font-semibold text-[var(--text)]">Tema</span>
            <SegmentedControl
              layoutId="profile-theme"
              ariaLabel="Tema do aplicativo"
              options={themeOptions}
              value={profile.theme}
              onChange={(theme) => store.updateProfile({ theme })}
            />
          </div>

          <button
            type="button"
            onClick={() => setInstallSheetOpen(true)}
            className="nutre-inset-row nutre-inset-row-icon w-full min-h-[56px] px-4 py-3.5 flex items-center gap-3 text-left active:bg-[var(--surface-2)]/50 transition-colors nutre-press"
          >
            <span className="w-9 h-9 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
              <Smartphone className="w-[18px] h-[18px]" />
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-[15px] font-semibold text-[var(--text)] leading-snug">
                Instalar no iPhone
              </p>
              <p className="text-[12px] text-[var(--muted)] mt-0.5">
                Tela cheia no Safari · modo offline
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-[var(--muted)] shrink-0" />
          </button>
        </div>
      </section>

      {/* Group 4: BACKUP LOCAL · ZERO LOGIN */}
      <section>
        <h2 className="nutre-section-header">Backup local · Zero login</h2>
        <div className="nutre-inset-group">
          <button
            type="button"
            onClick={handleExportBackup}
            className="nutre-inset-row nutre-inset-row-icon w-full min-h-[52px] px-4 py-3.5 flex items-center gap-3 text-left active:bg-[var(--surface-2)]/50 transition-colors nutre-press"
          >
            <span className="w-9 h-9 rounded-full bg-[var(--water-soft)] text-[var(--water)] flex items-center justify-center shrink-0">
              <Download className="w-[18px] h-[18px]" />
            </span>
            <span className="flex-1 text-[15px] font-medium text-[var(--text)]">
              Exportar backup (.json)
            </span>
            <ChevronRight className="w-4 h-4 text-[var(--muted)] shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="nutre-inset-row nutre-inset-row-icon w-full min-h-[52px] px-4 py-3.5 flex items-center gap-3 text-left active:bg-[var(--surface-2)]/50 transition-colors nutre-press"
          >
            <span className="w-9 h-9 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
              <Upload className="w-[18px] h-[18px]" />
            </span>
            <span className="flex-1 text-[15px] font-medium text-[var(--text)]">
              Importar backup (.json)
            </span>
            <ChevronRight className="w-4 h-4 text-[var(--muted)] shrink-0" />
          </button>

          {/* Destructive Reset Row with Smooth Collapsible Double Confirmation */}
          <div className="nutre-inset-row">
            <button
              type="button"
              onClick={() => setResetStep((prev) => (prev === 0 ? 1 : 0))}
              aria-expanded={resetStep > 0}
              className="w-full min-h-[52px] px-4 py-3.5 flex items-center gap-3 text-left active:bg-[var(--danger-soft)]/50 transition-colors nutre-press"
            >
              <span className="w-9 h-9 rounded-full bg-[var(--danger-soft)] text-[var(--danger)] flex items-center justify-center shrink-0">
                <RotateCcw className="w-[17px] h-[17px]" />
              </span>
              <span className="flex-1 text-[15px] font-medium text-[var(--danger)]">
                Restaurar padrão do Nathan
              </span>
            </button>

            <Collapsible open={resetStep === 1}>
              <div className="px-4 pb-4 pt-3 bg-[var(--danger-soft)] border-t border-[var(--hairline)] space-y-3">
                <p className="text-[12.5px] text-[var(--text)] leading-relaxed">
                  <strong className="text-[var(--danger)]">Atenção:</strong> isso apagará seus
                  registros de água, refeições, histórico de peso e lista de compras deste aparelho.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setResetStep(0)}
                    className="flex-1 min-h-[44px] rounded-[12px] bg-[var(--surface)] text-[13px] font-semibold text-[var(--text)] nutre-press"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => setResetStep(2)}
                    className="flex-1 min-h-[44px] rounded-[12px] bg-[var(--danger)]/15 text-[13px] font-bold text-[var(--danger)] nutre-press"
                  >
                    Continuar
                  </button>
                </div>
              </div>
            </Collapsible>

            <Collapsible open={resetStep === 2}>
              <div className="px-4 pb-4 pt-3 bg-[var(--danger-soft)] border-t border-[var(--hairline)] space-y-3">
                <p className="text-[12.5px] font-bold text-[var(--danger)] leading-relaxed">
                  Confirmação final: deseja realmente zerar tudo agora?
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setResetStep(0)}
                    className="flex-1 min-h-[44px] rounded-[12px] bg-[var(--surface)] text-[13px] font-semibold text-[var(--text)] nutre-press"
                  >
                    Voltar
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmReset}
                    className="flex-1 min-h-[44px] rounded-[12px] bg-[var(--danger)] text-white text-[13px] font-bold nutre-press"
                  >
                    Apagar tudo
                  </button>
                </div>
              </div>
            </Collapsible>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          onChange={handleImportFile}
          className="hidden"
        />

        <p className="px-4 mt-2 text-[12px] text-[var(--muted)] leading-relaxed">
          Seus dados ficam salvos só neste aparelho, sem conta.
        </p>
      </section>

      <IosInstallGuideSheet
        open={installSheetOpen}
        onClose={() => setInstallSheetOpen(false)}
      />
    </div>
  );
}
