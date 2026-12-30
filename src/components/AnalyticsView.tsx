import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  Check,
  Download,
  Droplets,
  Dumbbell,
  FileJson,
  FileSpreadsheet,
  FileText,
  Flame,
  Footprints,
  HeartPulse,
  Moon,
  Pill,
  Scale,
  Sun,
  Upload,
  Utensils,
  X,
} from 'lucide-react';
import { usePulse } from '../context/PulseContext';
import {
  buildBpSeries,
  buildCalorieSeries,
  buildGymSeries,
  buildMedAdherenceSeries,
  buildQuickRangeSummary,
  buildSleepSeries,
  buildWeightSeries,
  type ChartPoint,
  type RangeDays,
} from '../lib/analytics';
import {
  downloadCsvExport,
  downloadFullJsonBackup,
  parsePulseBackupJson,
  type CsvExportKind,
  type ParsedPulseBackup,
} from '../lib/exportData';
import {
  computeBpSplitStats,
  computeMedStats,
  formatDuration,
  formatWater,
  getBpCategory,
  weightUnitLabel,
} from '../lib/utils';

interface LineChartProps {
  points: ChartPoint[];
  primaryColor: string;
  secondaryColor?: string;
  unitSuffix: string;
  primaryLabel?: string;
  secondaryLabel?: string;
  emptyText: string;
}

const LineTrendChart: React.FC<LineChartProps> = ({
  points,
  primaryColor,
  secondaryColor,
  unitSuffix,
  primaryLabel,
  secondaryLabel,
  emptyText,
}) => {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  useEffect(() => {
    setSelectedIdx(null);
  }, [points.length]);

  const validIndices = useMemo(
    () =>
      points
        .map((p, i) => (p.value !== null ? i : -1))
        .filter((i) => i >= 0),
    [points]
  );

  if (validIndices.length === 0) {
    return (
      <div className="h-32 flex items-center justify-center rounded-2xl bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-400">
        {emptyText}
      </div>
    );
  }

  const allVals: number[] = [];
  for (const p of points) {
    if (p.value !== null) allVals.push(p.value);
    if (p.secondary !== undefined && p.secondary !== null) allVals.push(p.secondary);
  }

  const rawMin = Math.min(...allVals);
  const rawMax = Math.max(...allVals);
  const pad = Math.max(2, (rawMax - rawMin) * 0.15);
  const minV = Math.floor(rawMin - pad);
  const maxV = Math.ceil(rawMax + pad);
  const spanV = Math.max(1, maxV - minV);

  const W = 320;
  const H = 128;
  const padL = 30;
  const padR = 10;
  const padT = 12;
  const padB = 22;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const xOf = (i: number) =>
    points.length <= 1 ? padL + plotW / 2 : padL + (i / (points.length - 1)) * plotW;
  const yOf = (v: number) => padT + plotH - ((v - minV) / spanV) * plotH;

  const buildPath = (getter: (p: ChartPoint) => number | null | undefined) => {
    let d = '';
    for (let i = 0; i < points.length; i++) {
      const v = getter(points[i]);
      if (v === null || v === undefined) continue;
      d += `${d ? ' L ' : 'M '}${xOf(i).toFixed(1)} ${yOf(v).toFixed(1)}`;
    }
    return d;
  };

  const primaryPath = buildPath((p) => p.value);
  const secondaryPath = secondaryColor ? buildPath((p) => p.secondary) : '';

  const activeIdx =
    selectedIdx !== null &&
    selectedIdx < points.length &&
    points[selectedIdx] != null &&
    points[selectedIdx].value !== null
      ? selectedIdx
      : validIndices[validIndices.length - 1];
  const activePoint = points[activeIdx];

  const tickIndices = [0, Math.floor((points.length - 1) / 2), points.length - 1];

  return (
    <div className="space-y-1.5">
      {activePoint && activePoint.value !== null && (
        <div className="flex items-center justify-between text-[0.6875rem] px-1 text-slate-500 dark:text-slate-400">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            {activePoint.label}
          </span>
          <span className="tabular-nums font-bold text-slate-900 dark:text-white">
            {secondaryColor && activePoint.secondary !== null && activePoint.secondary !== undefined
              ? `${activePoint.value}/${activePoint.secondary} ${unitSuffix}`
              : `${activePoint.value} ${unitSuffix}`}
            {activePoint.extra ? ` · ${activePoint.extra}` : ''}
          </span>
        </div>
      )}

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-32 select-none overflow-visible">
        {/* Horizontal grid lines */}
        {[0, 0.5, 1].map((t) => {
          const y = padT + t * plotH;
          const labelVal = Math.round(maxV - t * spanV);
          return (
            <g key={t}>
              <line
                x1={padL}
                x2={W - padR}
                y1={y}
                y2={y}
                className="stroke-slate-200 dark:stroke-slate-800"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              <text
                x={padL - 5}
                y={y + 3}
                textAnchor="end"
                className="fill-slate-400 dark:fill-slate-500 text-[0.5625rem] tabular-nums"
              >
                {labelVal}
              </text>
            </g>
          );
        })}

        {/* Lines */}
        {secondaryPath && secondaryColor && (
          <path
            d={secondaryPath}
            fill="none"
            stroke={secondaryColor}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {primaryPath && (
          <path
            d={primaryPath}
            fill="none"
            stroke={primaryColor}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Interactive points */}
        {validIndices.map((i) => {
          const p = points[i];
          if (p.value === null) return null;
          const cx = xOf(i);
          const cy = yOf(p.value);
          const isSelected = i === activeIdx;
          return (
            <g key={p.dateKey} className="cursor-pointer" onClick={() => setSelectedIdx(i)}>
              {isSelected && (
                <line
                  x1={cx}
                  x2={cx}
                  y1={padT}
                  y2={padT + plotH}
                  className="stroke-slate-300 dark:stroke-slate-700"
                  strokeWidth="1"
                />
              )}
              {secondaryColor && p.secondary !== null && p.secondary !== undefined && (
                <circle
                  cx={cx}
                  cy={yOf(p.secondary)}
                  r={isSelected ? 4 : 2.5}
                  fill={secondaryColor}
                />
              )}
              <circle
                cx={cx}
                cy={cy}
                r={isSelected ? 4.5 : 2.8}
                fill={primaryColor}
              />
              {/* Larger invisible tap target */}
              <circle cx={cx} cy={cy} r="10" fill="transparent" />
            </g>
          );
        })}

        {/* X-axis ticks */}
        {tickIndices.map((idx) => (
          <text
            key={idx}
            x={xOf(idx)}
            y={H - 4}
            textAnchor={idx === 0 ? 'start' : idx === points.length - 1 ? 'end' : 'middle'}
            className="fill-slate-400 dark:fill-slate-500 text-[0.5625rem]"
          >
            {points[idx]?.label}
          </text>
        ))}
      </svg>

      {primaryLabel && secondaryLabel && secondaryColor && (
        <div className="flex items-center gap-3 px-1 text-[0.625rem] text-slate-400">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: primaryColor }} />
            {primaryLabel}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: secondaryColor }} />
            {secondaryLabel}
          </span>
        </div>
      )}
    </div>
  );
};

interface BarChartProps {
  points: ChartPoint[];
  barColor: string;
  unitSuffix: string;
  goalValue?: number;
  maxOverride?: number;
  emptyText: string;
}

const BarTrendChart: React.FC<BarChartProps> = ({
  points,
  barColor,
  unitSuffix,
  goalValue,
  maxOverride,
  emptyText,
}) => {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  useEffect(() => {
    setSelectedIdx(null);
  }, [points.length]);

  const validIndices = useMemo(
    () =>
      points
        .map((p, i) => (p.value !== null && p.value > 0 ? i : -1))
        .filter((i) => i >= 0),
    [points]
  );

  if (validIndices.length === 0) {
    return (
      <div className="h-32 flex items-center justify-center rounded-2xl bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-400">
        {emptyText}
      </div>
    );
  }

  const maxData = Math.max(...validIndices.map((i) => points[i].value || 0));
  const maxV = maxOverride ?? Math.max(1, Math.ceil(Math.max(maxData, goalValue || 0) * 1.15));

  const W = 320;
  const H = 128;
  const padL = 32;
  const padR = 8;
  const padT = 12;
  const padB = 22;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const slotW = plotW / Math.max(1, points.length);
  const barW = Math.max(2, Math.min(20, slotW * 0.68));
  const yOf = (v: number) => padT + plotH - (Math.min(maxV, v) / maxV) * plotH;

  const activeIdx =
    selectedIdx !== null &&
    selectedIdx < points.length &&
    points[selectedIdx] != null &&
    points[selectedIdx].value !== null
      ? selectedIdx
      : validIndices[validIndices.length - 1];
  const activePoint = points[activeIdx];
  const tickIndices = [0, Math.floor((points.length - 1) / 2), points.length - 1];

  return (
    <div className="space-y-1.5">
      {activePoint && activePoint.value !== null && (
        <div className="flex items-center justify-between text-[0.6875rem] px-1 text-slate-500 dark:text-slate-400">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            {activePoint.label}
          </span>
          <span className="tabular-nums font-bold text-slate-900 dark:text-white">
            {activePoint.value.toLocaleString()}
            {unitSuffix}
            {activePoint.extra ? ` · ${activePoint.extra}` : ''}
          </span>
        </div>
      )}

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-32 select-none overflow-visible">
        {[0, 0.5, 1].map((t) => {
          const y = padT + t * plotH;
          const labelVal = Math.round(maxV * (1 - t));
          return (
            <g key={t}>
              <line
                x1={padL}
                x2={W - padR}
                y1={y}
                y2={y}
                className="stroke-slate-200 dark:stroke-slate-800"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              <text
                x={padL - 5}
                y={y + 3}
                textAnchor="end"
                className="fill-slate-400 dark:fill-slate-500 text-[0.5625rem] tabular-nums"
              >
                {labelVal >= 1000 ? `${(labelVal / 1000).toFixed(1)}k` : labelVal}
              </text>
            </g>
          );
        })}

        {/* Goal reference line */}
        {goalValue && goalValue > 0 && goalValue <= maxV && (
          <line
            x1={padL}
            x2={W - padR}
            y1={yOf(goalValue)}
            y2={yOf(goalValue)}
            stroke={barColor}
            strokeOpacity="0.5"
            strokeDasharray="4 3"
            strokeWidth="1.2"
          />
        )}

        {/* Bars */}
        {points.map((p, i) => {
          const val = p.value ?? 0;
          const cx = padL + i * slotW + slotW / 2;
          const h = val > 0 ? Math.max(2, plotH - (yOf(val) - padT)) : 0;
          const y = padT + plotH - h;
          const isSelected = i === activeIdx;
          return (
            <g
              key={p.dateKey}
              className="cursor-pointer"
              onClick={() => p.value !== null && setSelectedIdx(i)}
            >
              {h > 0 && (
                <rect
                  x={cx - barW / 2}
                  y={y}
                  width={barW}
                  height={h}
                  rx={Math.min(4, barW / 2)}
                  fill={barColor}
                  fillOpacity={isSelected ? 1 : 0.72}
                />
              )}
              <rect x={padL + i * slotW} y={padT} width={slotW} height={plotH} fill="transparent" />
            </g>
          );
        })}

        {/* X-axis ticks */}
        {tickIndices.map((idx) => (
          <text
            key={idx}
            x={padL + idx * slotW + slotW / 2}
            y={H - 4}
            textAnchor={idx === 0 ? 'start' : idx === points.length - 1 ? 'end' : 'middle'}
            className="fill-slate-400 dark:fill-slate-500 text-[0.5625rem]"
          >
            {points[idx]?.label}
          </text>
        ))}
      </svg>
    </div>
  );
};

interface AnalyticsViewProps {
  onOpenReport?: () => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ onOpenReport }) => {
  const {
    settings,
    medItems,
    medLogs,
    bpLogs,
    sugarLogs,
    workoutTemplates,
    workoutLogs,
    activityLogs,
    foodLogs,
    savedMeals,
    waterLogs,
    sleepLogs,
    weightLogs,
    moodLogs,
    restoreFromBackup,
  } = usePulse();

  const [range, setRange] = useState<RangeDays>(7);
  const [exportToast, setExportToast] = useState<string | null>(null);
  const [pendingBackup, setPendingBackup] = useState<ParsedPulseBackup | null>(null);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [restoreBusy, setRestoreBusy] = useState(false);

  const handleBackupFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setRestoreError(null);
    setConfirmReplace(false);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parsePulseBackupJson(text);
      setPendingBackup(parsed);
    } catch (err) {
      setRestoreError(err instanceof Error ? err.message : 'Could not read backup file.');
    }
  };

  const handleConfirmRestore = async (mode: 'merge' | 'replace') => {
    if (!pendingBackup) return;
    if (mode === 'replace' && !confirmReplace) {
      setConfirmReplace(true);
      return;
    }
    setRestoreBusy(true);
    setRestoreError(null);
    try {
      const count = await restoreFromBackup(pendingBackup, mode);
      setPendingBackup(null);
      setConfirmReplace(false);
      notifyExport(`Restored ${count} record${count === 1 ? '' : 's'} (${mode})!`);
    } catch (err) {
      setRestoreError(err instanceof Error ? err.message : 'Restore failed. Please try again.');
    } finally {
      setRestoreBusy(false);
    }
  };

  const unit = settings.unitSystem;
  const wLabel = weightUnitLabel(unit);

  const bpData = useMemo(() => buildBpSeries(bpLogs, range), [bpLogs, range]);
  const bpSplit = useMemo(() => computeBpSplitStats(bpLogs, range), [bpLogs, range]);
  const weightData = useMemo(() => buildWeightSeries(weightLogs, range, unit), [weightLogs, range, unit]);
  const calData = useMemo(() => buildCalorieSeries(foodLogs, range), [foodLogs, range]);
  const sleepData = useMemo(() => buildSleepSeries(sleepLogs, range), [sleepLogs, range]);
  const gymData = useMemo(() => buildGymSeries(workoutLogs, range, unit), [workoutLogs, range, unit]);
  const medData = useMemo(() => buildMedAdherenceSeries(medItems, medLogs, range), [medItems, medLogs, range]);
  const medStats = useMemo(() => computeMedStats(medItems, medLogs), [medItems, medLogs]);
  const quickSummary = useMemo(
    () => buildQuickRangeSummary(waterLogs, activityLogs, range),
    [waterLogs, activityLogs, range]
  );

  const bpCat =
    bpData.avgSys !== null && bpData.avgDia !== null
      ? getBpCategory(bpData.avgSys, bpData.avgDia)
      : null;

  const exportBundle = useMemo(
    () => ({
      settings,
      medItems,
      medLogs,
      bpLogs,
      sugarLogs,
      workoutTemplates,
      workoutLogs,
      activityLogs,
      foodLogs,
      savedMeals,
      waterLogs,
      sleepLogs,
      weightLogs,
      moodLogs,
    }),
    [
      settings,
      medItems,
      medLogs,
      bpLogs,
      sugarLogs,
      workoutTemplates,
      workoutLogs,
      activityLogs,
      foodLogs,
      savedMeals,
      waterLogs,
      sleepLogs,
      weightLogs,
      moodLogs,
    ]
  );

  const notifyExport = (msg: string) => {
    setExportToast(msg);
    window.setTimeout(() => setExportToast((prev) => (prev === msg ? null : prev)), 2500);
  };

  const handleJsonExport = () => {
    downloadFullJsonBackup(exportBundle);
    notifyExport('Downloaded full JSON backup!');
  };

  const handleCsvExport = (kind: CsvExportKind, label: string) => {
    downloadCsvExport(kind, exportBundle);
    notifyExport(`Downloaded ${label} CSV!`);
  };

  const csvOptions: Array<{ kind: CsvExportKind; label: string; count: number }> = [
    { kind: 'bp', label: 'Blood Pressure', count: bpLogs.length },
    { kind: 'meds', label: 'Meds Check-Ins', count: medLogs.length },
    { kind: 'food', label: 'Food Logs', count: foodLogs.length },
    { kind: 'gym', label: 'Gym Workouts', count: workoutLogs.length },
    { kind: 'activity', label: 'Steps & Cardio', count: activityLogs.length },
    { kind: 'water', label: 'Water', count: waterLogs.length },
    { kind: 'sleep', label: 'Sleep', count: sleepLogs.length },
    { kind: 'weight', label: 'Weight & Body', count: weightLogs.length },
    { kind: 'mood', label: 'Mood & Symptoms', count: moodLogs.length },
    ...(settings.showBloodSugar || sugarLogs.length > 0
      ? [{ kind: 'sugar' as CsvExportKind, label: 'Blood Sugar', count: sugarLogs.length }]
      : []),
  ];

  return (
    <div className="space-y-4">
      {/* Header & Range Picker */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-rose-500" />
            Trends & Export
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tap any point or bar to inspect daily details
          </p>
        </div>

        <div className="inline-flex p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-800/80">
          {([7, 30, 90] as RangeDays[]).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setRange(d)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold tabular-nums transition ${
                range === d
                  ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {d}D
            </button>
          ))}
        </div>
      </div>

      {/* Doctor-Ready Health Summary Card */}
      {onOpenReport && (
        <button
          type="button"
          onClick={onOpenReport}
          className="w-full bg-slate-900 dark:bg-slate-800/90 hover:bg-slate-800 text-white rounded-3xl p-4 flex items-center justify-between gap-3 text-left shadow-xs active:scale-[0.99] transition"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-rose-500/20 text-rose-400 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold truncate">Doctor-Ready Health Summary (PDF)</p>
              <p className="text-[0.6875rem] text-slate-300 truncate">
                30D/90D BP Morning vs. Evening split, active meds, weight & sodium
              </p>
            </div>
          </div>
          <span className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold shrink-0">
            Open
          </span>
        </button>
      )}

      {/* Quick Water & Steps Averages Strip */}
      <div className="grid grid-cols-2 gap-3">
        <div className="glass-card rounded-3xl p-3.5 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-2xl bg-sky-50 dark:bg-sky-950/60 text-sky-500 flex items-center justify-center shrink-0">
            <Droplets className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[0.6875rem] text-slate-400">Avg Water ({range}D)</p>
            <p className="text-sm font-bold text-slate-900 dark:text-white tabular-nums truncate">
              {quickSummary.avgWaterMl !== null ? formatWater(quickSummary.avgWaterMl, unit) : '—'}
            </p>
          </div>
        </div>
        <div className="glass-card rounded-3xl p-3.5 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-500 flex items-center justify-center shrink-0">
            <Footprints className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[0.6875rem] text-slate-400">Avg Steps ({range}D)</p>
            <p className="text-sm font-bold text-slate-900 dark:text-white tabular-nums truncate">
              {quickSummary.avgSteps !== null ? quickSummary.avgSteps.toLocaleString() : '—'}
            </p>
          </div>
        </div>
      </div>

      {/* 1. Blood Pressure Trend */}
      <section className="glass-card rounded-3xl p-4 space-y-3 shadow-2xs">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-500 flex items-center justify-center">
              <HeartPulse className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Blood Pressure</h2>
              <p className="text-[0.6875rem] text-slate-400 tabular-nums">
                {bpData.avgSys !== null
                  ? `Avg ${bpData.avgSys}/${bpData.avgDia} mmHg · ${bpData.avgPulse} bpm`
                  : `No readings in last ${range} days`}
              </p>
            </div>
          </div>
          {bpCat && (
            <span className="text-[0.625rem] font-semibold px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">
              {bpCat.label}
            </span>
          )}
        </div>
        {bpSplit.overall.count > 0 && (
          <div className="grid grid-cols-2 gap-2">
            <div className="px-3 py-2 rounded-2xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between text-xs">
              <span className="text-amber-600 dark:text-amber-400 font-semibold flex items-center gap-1">
                <Sun className="w-3.5 h-3.5" /> Morning ({bpSplit.morning.count})
              </span>
              <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                {bpSplit.morning.avgSys !== null
                  ? `${bpSplit.morning.avgSys}/${bpSplit.morning.avgDia}`
                  : '—'}
              </span>
            </div>
            <div className="px-3 py-2 rounded-2xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between text-xs">
              <span className="text-indigo-600 dark:text-indigo-400 font-semibold flex items-center gap-1">
                <Moon className="w-3.5 h-3.5" /> Evening ({bpSplit.evening.count})
              </span>
              <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                {bpSplit.evening.avgSys !== null
                  ? `${bpSplit.evening.avgSys}/${bpSplit.evening.avgDia}`
                  : '—'}
              </span>
            </div>
          </div>
        )}
        <LineTrendChart
          points={bpData.points}
          primaryColor="#e11d48"
          secondaryColor="#0ea5e9"
          unitSuffix="mmHg"
          primaryLabel="Systolic"
          secondaryLabel="Diastolic"
          emptyText={`Log blood pressure readings to see your ${range}-day trend`}
        />
      </section>

      {/* 2. Weight Trend */}
      <section className="glass-card rounded-3xl p-4 space-y-3 shadow-2xs">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-500 flex items-center justify-center">
              <Scale className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Weight</h2>
              <p className="text-[0.6875rem] text-slate-400 tabular-nums">
                {weightData.latest !== null
                  ? `Latest ${weightData.latest} ${wLabel}${
                      weightData.delta !== null
                        ? ` (${weightData.delta > 0 ? '+' : ''}${weightData.delta} ${wLabel})`
                        : ''
                    }`
                  : `No weigh-ins in last ${range} days`}
              </p>
            </div>
          </div>
          {weightData.min !== null && weightData.max !== null && (
            <span className="text-[0.625rem] font-semibold text-slate-400 tabular-nums">
              {weightData.min}–{weightData.max} {wLabel}
            </span>
          )}
        </div>
        <LineTrendChart
          points={weightData.points}
          primaryColor="#10b981"
          unitSuffix={wLabel}
          emptyText={`Log weigh-ins to see your ${range}-day weight trend`}
        />
      </section>

      {/* 3. Calories & Macros Trend */}
      <section className="glass-card rounded-3xl p-4 space-y-3 shadow-2xs">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-500 flex items-center justify-center">
              <Utensils className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Calories & Macros</h2>
              <p className="text-[0.6875rem] text-slate-400 tabular-nums">
                {calData.avgCal !== null
                  ? `Avg ${calData.avgCal.toLocaleString()} kcal · P ${calData.avgProtein}g · C ${calData.avgCarbs}g · F ${calData.avgFat}g`
                  : `No meals in last ${range} days`}
              </p>
            </div>
          </div>
        </div>
        <BarTrendChart
          points={calData.points}
          barColor="#f59e0b"
          unitSuffix=" kcal"
          goalValue={settings.calorieGoal || 2000}
          emptyText={`Log meals to see your ${range}-day calorie chart`}
        />
      </section>

      {/* 4. Sleep Trend */}
      <section className="glass-card rounded-3xl p-4 space-y-3 shadow-2xs">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-500 flex items-center justify-center">
              <Moon className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Sleep</h2>
              <p className="text-[0.6875rem] text-slate-400 tabular-nums">
                {sleepData.avgMin !== null
                  ? `Avg ${formatDuration(sleepData.avgMin)} · Quality ${sleepData.avgQuality}/5`
                  : `No sleep logs in last ${range} days`}
              </p>
            </div>
          </div>
        </div>
        <BarTrendChart
          points={sleepData.points}
          barColor="#6366f1"
          unitSuffix="h"
          goalValue={(settings.sleepGoalMin || 480) / 60}
          emptyText={`Log sleep to see your ${range}-day sleep chart`}
        />
      </section>

      {/* 5. Gym Volume Trend */}
      <section className="glass-card rounded-3xl p-4 space-y-3 shadow-2xs">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-2xl bg-sky-50 dark:bg-sky-950/60 text-sky-500 flex items-center justify-center">
              <Dumbbell className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Gym Volume</h2>
              <p className="text-[0.6875rem] text-slate-400 tabular-nums">
                {gymData.totalSessions > 0
                  ? `${gymData.totalSessions} session${gymData.totalSessions > 1 ? 's' : ''} · ${gymData.totalVolumeDisplay.toLocaleString()} ${wLabel} total`
                  : `No workouts in last ${range} days`}
              </p>
            </div>
          </div>
          {gymData.totalPrs > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-[0.625rem] font-bold">
              <Award className="w-3 h-3" />
              {gymData.totalPrs} PR
            </span>
          )}
        </div>
        <BarTrendChart
          points={gymData.points}
          barColor="#0284c7"
          unitSuffix={` ${wLabel}`}
          emptyText={`Log gym sessions to see your ${range}-day training volume`}
        />
      </section>

      {/* 6. Medication Adherence Trend */}
      <section className="glass-card rounded-3xl p-4 space-y-3 shadow-2xs">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-2xl bg-violet-50 dark:bg-violet-950/60 text-violet-500 flex items-center justify-center">
              <Pill className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Meds & Supplements Adherence
              </h2>
              <p className="text-[0.6875rem] text-slate-400 tabular-nums">
                {medData.overallPct !== null
                  ? `${medData.overallPct}% taken over ${range} days`
                  : 'Add scheduled meds or supplements to track adherence'}
              </p>
            </div>
          </div>
          {medStats.streak > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-[0.625rem] font-bold tabular-nums">
              <Flame className="w-3 h-3" />
              {medStats.streak}d
            </span>
          )}
        </div>
        <BarTrendChart
          points={medData.points}
          barColor="#8b5cf6"
          unitSuffix="%"
          goalValue={80}
          maxOverride={100}
          emptyText={`Check in your meds & supplements to see ${range}-day adherence`}
        />
      </section>

      {/* Data Export Section (CSV & JSON) */}
      <section className="glass-card rounded-3xl p-4 space-y-3.5 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Download className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Export Your Data
              </h2>
              <p className="text-[0.6875rem] text-slate-400">
                Download CSV spreadsheets or a full JSON backup anytime
              </p>
            </div>
          </div>
        </div>

        {exportToast && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
            <Check className="w-4 h-4 shrink-0" />
            {exportToast}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => handleCsvExport('daily_summary', 'Daily Summary')}
            className="py-3 px-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white text-xs font-semibold flex items-center justify-center gap-2 transition"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Daily Summary CSV
          </button>

          <button
            type="button"
            onClick={handleJsonExport}
            className="py-3 px-3.5 rounded-2xl bg-slate-900 dark:bg-white hover:opacity-90 active:scale-[0.99] text-white dark:text-slate-900 text-xs font-semibold flex items-center justify-center gap-2 transition"
          >
            <FileJson className="w-4 h-4" />
            Full JSON Backup
          </button>
        </div>

        <div className="pt-1">
          <p className="text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400 mb-2">
            Export Individual CSVs
          </p>
          <div className="grid grid-cols-2 gap-2">
            {csvOptions.map((opt) => (
              <button
                key={opt.kind}
                type="button"
                onClick={() => handleCsvExport(opt.kind, opt.label)}
                className="px-3 py-2 rounded-2xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between text-left transition active:scale-[0.98]"
              >
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">
                  {opt.label}
                </span>
                <span className="text-[0.625rem] font-bold text-slate-400 tabular-nums shrink-0 ml-1">
                  {opt.count}
                </span>
              </button>
            ))}
          </div>
        </div>
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                Restore from JSON Backup
              </p>
              <p className="text-[0.6875rem] text-slate-400">
                Upload a Pulse backup file to merge or replace your logs
              </p>
            </div>
            <label className="shrink-0 cursor-pointer px-3.5 py-2 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 text-xs font-semibold flex items-center gap-1.5 transition">
              <Upload className="w-3.5 h-3.5" />
              Choose File
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleBackupFilePick}
                className="hidden"
              />
            </label>
          </div>

          {restoreError && (
            <div
              role="alert"
              className="text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-2xl px-3 py-2"
            >
              {restoreError}
            </div>
          )}

          {pendingBackup && (
            <div className="p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900/60 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    Backup Ready ({pendingBackup.totalRecords} records)
                  </p>
                  <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
                    Meds: {pendingBackup.medItems.length} · BP: {pendingBackup.bpLogs.length} ·
                    Gym: {pendingBackup.workoutLogs.length} · Food: {pendingBackup.foodLogs.length} ·
                    Water: {pendingBackup.waterLogs.length} · Sleep: {pendingBackup.sleepLogs.length} ·
                    Weight: {pendingBackup.weightLogs.length} · Mood: {pendingBackup.moodLogs.length}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPendingBackup(null);
                    setConfirmReplace(false);
                  }}
                  className="p-1 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {confirmReplace && (
                <p className="text-[0.6875rem] font-semibold text-rose-600 dark:text-rose-400">
                  Tap again to permanently erase your current logs and replace them with this backup.
                </p>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={restoreBusy}
                  onClick={() => {
                    setConfirmReplace(false);
                    void handleConfirmRestore('merge');
                  }}
                  className="py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold"
                >
                  {restoreBusy ? 'Restoring...' : 'Merge with Current'}
                </button>
                <button
                  type="button"
                  disabled={restoreBusy}
                  onClick={() => handleConfirmRestore('replace')}
                  className="py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-semibold"
                >
                  {restoreBusy
                    ? 'Restoring...'
                    : confirmReplace
                    ? 'Confirm Replace All?'
                    : 'Replace All Data'}
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
