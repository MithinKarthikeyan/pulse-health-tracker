import React, { useMemo, useState } from 'react';
import {
  Activity,
  Dumbbell,
  FileText,
  HeartPulse,
  Moon,
  Pill,
  Printer,
  Scale,
  Sun,
  Utensils,
} from 'lucide-react';
import { usePulse } from '../context/PulseContext';
import {
  buildCalorieSeries,
  buildGymSeries,
  buildMedAdherenceSeries,
  buildQuickRangeSummary,
  buildSleepSeries,
  buildWeightSeries,
  type RangeDays,
} from '../lib/analytics';
import { sumNutrientsList } from '../lib/nutrition';
import {
  calcBmi,
  computeBpSplitStats,
  computeMedStats,
  formatDateTime,
  formatDuration,
  formatWater,
  getBpCategory,
  getTodayKey,
  kgToDisplay,
  shiftDateKey,
  SLOT_LABELS,
  TIMING_LABELS,
  weightUnitLabel,
} from '../lib/utils';

export const DoctorReportView: React.FC = () => {
  const {
    user,
    settings,
    medItems,
    medLogs,
    bpLogs,
    sugarLogs,
    workoutLogs,
    activityLogs,
    foodLogs,
    waterLogs,
    sleepLogs,
    weightLogs,
  } = usePulse();

  const [range, setRange] = useState<RangeDays>(30);

  const unit = settings.unitSystem;
  const wLabel = weightUnitLabel(unit);
  const patientName =
    settings.displayName?.trim() ||
    user?.displayName?.trim() ||
    user?.email ||
    'Pulse Owner';

  const cutoffMs = useMemo(() => Date.now() - range * 24 * 60 * 60 * 1000, [range]);
  const startDateKey = useMemo(() => shiftDateKey(getTodayKey(), -(range - 1)), [range]);

  const bpSplit = useMemo(() => computeBpSplitStats(bpLogs, range), [bpLogs, range]);
  const rangeBpLogs = useMemo(
    () => bpLogs.filter((l) => new Date(l.recordedAt).getTime() >= cutoffMs),
    [bpLogs, cutoffMs]
  );

  const activeMeds = useMemo(() => medItems.filter((m) => m.active), [medItems]);
  const medAdherence = useMemo(
    () => buildMedAdherenceSeries(medItems, medLogs, range),
    [medItems, medLogs, range]
  );
  const medStats = useMemo(() => computeMedStats(medItems, medLogs), [medItems, medLogs]);

  const weightData = useMemo(
    () => buildWeightSeries(weightLogs, range, unit),
    [weightLogs, range, unit]
  );
  const latestWeight = weightLogs[0] || null;
  const bmi = latestWeight ? calcBmi(latestWeight.weightKg, settings.heightCm) : null;

  const sleepData = useMemo(() => buildSleepSeries(sleepLogs, range), [sleepLogs, range]);
  const quickSummary = useMemo(
    () => buildQuickRangeSummary(waterLogs, activityLogs, range),
    [waterLogs, activityLogs, range]
  );
  const gymData = useMemo(
    () => buildGymSeries(workoutLogs, range, unit),
    [workoutLogs, range, unit]
  );
  const calData = useMemo(() => buildCalorieSeries(foodLogs, range), [foodLogs, range]);

  // Daily average Fibre & Sodium across logged days (never guessing 0 when missing)
  const microSummary = useMemo(() => {
    const byDay = new Map<string, typeof foodLogs>();
    for (const f of foodLogs) {
      if (f.dateKey < startDateKey) continue;
      const arr = byDay.get(f.dateKey) || [];
      arr.push(f);
      byDay.set(f.dateKey, arr);
    }
    let fibreSum = 0;
    let fibreDays = 0;
    let sodiumSum = 0;
    let sodiumDays = 0;

    for (const logs of byDay.values()) {
      const summed = sumNutrientsList(logs.map((l) => l.nutrients));
      if (summed.fibreG !== null) {
        fibreSum += summed.fibreG;
        fibreDays++;
      }
      if (summed.sodiumMg !== null) {
        sodiumSum += summed.sodiumMg;
        sodiumDays++;
      }
    }

    return {
      loggedDays: byDay.size,
      avgFibreG: fibreDays > 0 ? Math.round((fibreSum / fibreDays) * 10) / 10 : null,
      avgSodiumMg: sodiumDays > 0 ? Math.round(sodiumSum / sodiumDays) : null,
    };
  }, [foodLogs, startDateKey]);

  const generatedAt = useMemo(
    () =>
      new Date().toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
    []
  );

  return (
    <div className="space-y-4">
      {/* Screen Toolbar (hidden when printing) */}
      <div className="no-print flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <FileText className="w-6 h-6 text-rose-500" />
            Doctor Summary
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Print or save as PDF on iPhone / Android to share at your clinic visit
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-800/80">
            {([30, 90] as RangeDays[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setRange(d)}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-bold tabular-nums transition ${
                  range === d
                    ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {d}D
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs active:scale-95 transition"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / Save PDF
          </button>
        </div>
      </div>

      {/* Printable Header Card */}
      <section className="print-card glass-card rounded-3xl p-4 shadow-2xs">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-xl bg-rose-600 flex items-center justify-center">
                <Activity className="w-4 h-4 text-white" />
              </div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Pulse Clinical Health Summary ({range}-Day Window)
              </h2>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
              <span className="font-semibold">Patient:</span> {patientName}
              {settings.heightCm ? ` · Height: ${settings.heightCm} cm` : ''}
            </p>
          </div>
          <div className="text-left sm:text-right text-[0.6875rem] text-slate-500 dark:text-slate-400">
            <p>Generated: {generatedAt}</p>
            <p>Self-reported personal health log</p>
          </div>
        </div>
      </section>

      {/* 1. Blood Pressure Summary */}
      <section className="print-card glass-card rounded-3xl p-4 space-y-3 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <HeartPulse className="w-4 h-4 text-rose-500" />
            Blood Pressure ({range} Days · {bpSplit.overall.count} readings)
          </h3>
          {bpSplit.overall.avgSys !== null && bpSplit.overall.avgDia !== null && (
            <span className="text-[0.6875rem] font-bold px-2.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300">
              {getBpCategory(bpSplit.overall.avgSys, bpSplit.overall.avgDia).label}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60">
            <p className="text-[0.625rem] font-bold uppercase text-slate-400">Overall Avg</p>
            <p className="text-base font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
              {bpSplit.overall.avgSys !== null
                ? `${bpSplit.overall.avgSys}/${bpSplit.overall.avgDia}`
                : '—'}
            </p>
            <p className="text-[0.625rem] text-slate-500 tabular-nums">
              {bpSplit.overall.avgPulse !== null ? `${bpSplit.overall.avgPulse} bpm` : 'No data'}
            </p>
          </div>

          <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60">
            <p className="text-[0.625rem] font-bold uppercase text-amber-600 dark:text-amber-400 flex items-center gap-1">
              <Sun className="w-3 h-3" /> Morning ({bpSplit.morning.count})
            </p>
            <p className="text-base font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
              {bpSplit.morning.avgSys !== null
                ? `${bpSplit.morning.avgSys}/${bpSplit.morning.avgDia}`
                : '—'}
            </p>
            <p className="text-[0.625rem] text-slate-500 tabular-nums">
              {bpSplit.morning.avgPulse !== null ? `${bpSplit.morning.avgPulse} bpm` : 'No logs'}
            </p>
          </div>

          <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60">
            <p className="text-[0.625rem] font-bold uppercase text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
              <Moon className="w-3 h-3" /> Evening ({bpSplit.evening.count})
            </p>
            <p className="text-base font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
              {bpSplit.evening.avgSys !== null
                ? `${bpSplit.evening.avgSys}/${bpSplit.evening.avgDia}`
                : '—'}
            </p>
            <p className="text-[0.625rem] text-slate-500 tabular-nums">
              {bpSplit.evening.avgPulse !== null ? `${bpSplit.evening.avgPulse} bpm` : 'No logs'}
            </p>
          </div>

          <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60">
            <p className="text-[0.625rem] font-bold uppercase text-slate-400">Range (Min–Max)</p>
            <p className="text-sm font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
              {bpSplit.minSys !== null
                ? `Sys ${bpSplit.minSys}–${bpSplit.maxSys}`
                : '—'}
            </p>
            <p className="text-[0.625rem] text-slate-500 tabular-nums">
              {bpSplit.minDia !== null ? `Dia ${bpSplit.minDia}–${bpSplit.maxDia}` : 'No data'}
            </p>
          </div>
        </div>

        {rangeBpLogs.length > 0 && (
          <div className="overflow-x-auto pt-1">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[0.625rem] uppercase text-slate-400">
                  <th className="py-1.5 pr-2">Date & Time</th>
                  <th className="py-1.5 px-2">BP (mmHg)</th>
                  <th className="py-1.5 px-2">Pulse</th>
                  <th className="py-1.5 pl-2">Context / Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {rangeBpLogs.slice(0, 25).map((log) => (
                  <tr key={log.id}>
                    <td className="py-1.5 pr-2 text-[0.6875rem] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {formatDateTime(log.recordedAt)}
                    </td>
                    <td className="py-1.5 px-2 font-bold tabular-nums text-slate-900 dark:text-white whitespace-nowrap">
                      {log.systolic}/{log.diastolic}
                    </td>
                    <td className="py-1.5 px-2 tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {log.pulse} bpm
                    </td>
                    <td className="py-1.5 pl-2 text-[0.6875rem] text-slate-500 dark:text-slate-400">
                      {[
                        log.tags && log.tags.length > 0 ? log.tags.join(', ') : '',
                        log.notes || '',
                      ]
                        .filter(Boolean)
                        .join(' — ') || getBpCategory(log.systolic, log.diastolic).label}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rangeBpLogs.length > 25 && (
              <p className="text-[0.625rem] text-slate-400 mt-1.5">
                Showing latest 25 of {rangeBpLogs.length} readings in {range}-day window.
              </p>
            )}
          </div>
        )}
      </section>

      {/* 2. Medications & Supplements */}
      <section className="print-card glass-card rounded-3xl p-4 space-y-2.5 shadow-2xs">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <Pill className="w-4 h-4 text-indigo-500" />
            Active Medications & Supplements ({activeMeds.length})
          </h3>
          <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 tabular-nums">
            {medAdherence.overallPct !== null
              ? `${range}D Adherence: ${medAdherence.overallPct}% · Streak ${medStats.streak}d`
              : 'No schedule'}
          </span>
        </div>

        {activeMeds.length === 0 ? (
          <p className="text-xs text-slate-500">No active medications or supplements listed.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {activeMeds.map((m) => (
              <div key={m.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-bold text-slate-900 dark:text-white">{m.name}</span>
                  <span className="ml-1.5 text-[0.625rem] uppercase font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {m.category}
                  </span>
                  <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
                    {m.dosage} · {m.slots.map((s) => SLOT_LABELS[s]).join(', ')} ·{' '}
                    {TIMING_LABELS[m.timing]}
                  </p>
                </div>
                {typeof m.stockCount === 'number' && (
                  <span className="text-[0.6875rem] font-semibold tabular-nums text-slate-500 shrink-0">
                    {m.stockCount} left
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 3. Body, Lifestyle & Nutrition Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <section className="print-card glass-card rounded-3xl p-4 space-y-2 shadow-2xs">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <Scale className="w-4 h-4 text-emerald-500" />
            Weight, Sleep & Activity ({range}D)
          </h3>
          <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
            <p className="flex justify-between">
              <span>Latest Weight:</span>
              <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                {latestWeight
                  ? `${kgToDisplay(latestWeight.weightKg, unit)} ${wLabel}${
                      weightData.delta !== null
                        ? ` (${weightData.delta > 0 ? '+' : ''}${weightData.delta} ${wLabel})`
                        : ''
                    }`
                  : '—'}
              </span>
            </p>
            <p className="flex justify-between">
              <span>BMI:</span>
              <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                {bmi ? `${bmi.bmi} (${bmi.label})` : 'Height not set'}
              </span>
            </p>
            <p className="flex justify-between">
              <span>Avg Sleep:</span>
              <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                {sleepData.avgMin !== null
                  ? `${formatDuration(sleepData.avgMin)} (${sleepData.avgQuality}/5)`
                  : '—'}
              </span>
            </p>
            <p className="flex justify-between">
              <span>Avg Steps / Day:</span>
              <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                {quickSummary.avgSteps !== null ? quickSummary.avgSteps.toLocaleString() : '—'}
              </span>
            </p>
            <p className="flex justify-between">
              <span>Avg Hydration / Day:</span>
              <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                {quickSummary.avgWaterMl !== null ? formatWater(quickSummary.avgWaterMl, unit) : '—'}
              </span>
            </p>
            <p className="flex justify-between">
              <span className="inline-flex items-center gap-1">
                <Dumbbell className="w-3 h-3 text-sky-500" /> Gym Sessions:
              </span>
              <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                {gymData.totalSessions} ({gymData.totalVolumeDisplay.toLocaleString()} {wLabel})
              </span>
            </p>
          </div>
        </section>

        <section className="print-card glass-card rounded-3xl p-4 space-y-2 shadow-2xs">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <Utensils className="w-4 h-4 text-amber-500" />
            Nutrition, Fibre & Sodium ({range}D)
          </h3>
          <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
            <p className="flex justify-between">
              <span>Logged Food Days:</span>
              <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                {microSummary.loggedDays} day{microSummary.loggedDays === 1 ? '' : 's'}
              </span>
            </p>
            <p className="flex justify-between">
              <span>Avg Daily Calories:</span>
              <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                {calData.avgCal !== null ? `${calData.avgCal.toLocaleString()} kcal` : '—'}
              </span>
            </p>
            <p className="flex justify-between">
              <span>Avg Daily Protein:</span>
              <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                {calData.avgProtein !== null ? `${calData.avgProtein} g` : '—'}
              </span>
            </p>
            <p className="flex justify-between">
              <span>Avg Dietary Fibre:</span>
              <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                {microSummary.avgFibreG !== null ? `${microSummary.avgFibreG} g / 30 g` : 'not available'}
              </span>
            </p>
            <p className="flex justify-between">
              <span>Avg Daily Sodium:</span>
              <span
                className={`font-bold tabular-nums ${
                  microSummary.avgSodiumMg !== null && microSummary.avgSodiumMg > 2000
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-900 dark:text-white'
                }`}
              >
                {microSummary.avgSodiumMg !== null
                  ? `${microSummary.avgSodiumMg.toLocaleString()} mg (limit <2,000 mg)`
                  : 'not available'}
              </span>
            </p>
            {(settings.showBloodSugar || sugarLogs.length > 0) && (
              <p className="flex justify-between">
                <span>Blood Sugar Logs:</span>
                <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                  {sugarLogs.length > 0 ? `Latest ${sugarLogs[0].valueMgDl} mg/dL` : 'None'}
                </span>
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
