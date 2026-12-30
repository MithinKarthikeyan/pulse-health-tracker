import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Check,
  Download,
  Droplets,
  Dumbbell,
  FileText,
  Flame,
  HeartPulse,
  Pill,
  Scale,
  Sparkles,
  Utensils,
} from 'lucide-react';
import { usePulse } from '../context/PulseContext';
import { TodayInsight } from './SectionInsights';
import {
  computeMedStats,
  getCurrentSlot,
  getLowStockMeds,
  getTodayKey,
  shiftDateKey,
  SLOT_LABELS,
} from '../lib/utils';
import type { AppView, MedSlot } from '../types';

interface TodayViewProps {
  onNavigate: (view: AppView) => void;
  onOpenInstall: () => void;
}

const WATER_STEP_ML = 250;

export const TodayView: React.FC<TodayViewProps> = ({ onNavigate, onOpenInstall }) => {
  const { user, settings, medItems, medLogs, workoutLogs, setMedSlotStatus, addWaterLog, isStandalone } =
    usePulse();

  const [error, setError] = useState<string | null>(null);
  const [waterBusy, setWaterBusy] = useState(false);
  const [waterAdded, setWaterAdded] = useState(false);

  const todayKey = getTodayKey();
  const currentSlot = getCurrentSlot();
  const firstName =
    settings.displayName?.trim() ||
    user?.displayName?.trim() ||
    user?.email?.split('@')[0] ||
    'there';

  const medStats = useMemo(() => computeMedStats(medItems, medLogs), [medItems, medLogs]);
  const lowStockMeds = useMemo(() => getLowStockMeds(medItems), [medItems]);
  const weekCutoff = useMemo(() => shiftDateKey(todayKey, -6), [todayKey]);
  const weeklyWorkouts = useMemo(
    () => workoutLogs.filter((w) => w.recordedAt.slice(0, 10) >= weekCutoff).length,
    [workoutLogs, weekCutoff]
  );

  const dueMeds = useMemo(() => {
    const order: Record<MedSlot, number> = { morning: 0, afternoon: 1, night: 2 };
    const list: Array<{ item: (typeof medItems)[number]; slot: MedSlot }> = [];
    for (const item of medItems.filter((m) => m.active)) {
      for (const slot of item.slots) {
        const log = medStats.logMap.get(`${todayKey}__${item.id}__${slot}`);
        if (!log && order[slot] <= order[currentSlot]) list.push({ item, slot });
      }
    }
    return list;
  }, [medItems, medStats.logMap, todayKey, currentSlot]);

  const takeMed = async (item: (typeof medItems)[number], slot: MedSlot) => {
    setError(null);
    try {
      await setMedSlotStatus(item, todayKey, slot, 'taken');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update medicine.');
    }
  };

  const addWater = async () => {
    setWaterBusy(true);
    setError(null);
    try {
      await addWaterLog({
        dateKey: todayKey,
        amountMl: WATER_STEP_ML,
        recordedAt: new Date().toISOString(),
      });
      setWaterAdded(true);
      window.setTimeout(() => setWaterAdded(false), 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not log water.');
    } finally {
      setWaterBusy(false);
    }
  };

  const tiles: Array<{ view: AppView; label: string; icon: React.ReactNode }> = [
    { view: 'meds', label: 'Medicines', icon: <Pill className="w-7 h-7" /> },
    { view: 'vitals', label: 'Blood pressure', icon: <HeartPulse className="w-7 h-7" /> },
    { view: 'food', label: 'Food', icon: <Utensils className="w-7 h-7" /> },
    { view: 'gym', label: 'Workout', icon: <Dumbbell className="w-7 h-7" /> },
    { view: 'weight', label: 'Weight', icon: <Scale className="w-7 h-7" /> },
    { view: 'water', label: 'Water', icon: <Droplets className="w-7 h-7" /> },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 pt-1">
        <div>
          <h1 className="text-3xl leading-tight font-extrabold tracking-tight text-slate-900 dark:text-white">
            Hello, {firstName}!
          </h1>
          {(medStats.streak > 0 || weeklyWorkouts > 0) && (
            <div className="mt-1 flex items-center gap-2 flex-wrap">
              {medStats.streak > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-green-500/15 text-green-600 dark:text-green-400 text-xs font-bold tabular-nums">
                  <Flame className="w-3.5 h-3.5" />
                  {medStats.streak}d med streak
                </span>
              )}
              {weeklyWorkouts > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-200/70 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-semibold tabular-nums">
                  <Dumbbell className="w-3.5 h-3.5 text-green-500" />
                  {weeklyWorkouts} workout{weeklyWorkouts === 1 ? '' : 's'} this week
                </span>
              )}
            </div>
          )}
        </div>
        {!isStandalone && (
          <button
            type="button"
            onClick={onOpenInstall}
            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-full glass-icon-btn text-green-600 dark:text-green-300 text-sm font-semibold active:scale-95 transition"
          >
            <Download className="w-4 h-4" />
            Install
          </button>
        )}
      </div>

      {error && (
        <div role="alert" className="flex items-center justify-between gap-2 text-sm font-medium text-rose-500 glass-card rounded-2xl px-4 py-3">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="font-bold shrink-0">
            OK
          </button>
        </div>
      )}

      <TodayInsight />

      {/* Medicines due now */}
      <section className="glass-card rounded-3xl p-4 space-y-3">
        <p className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <Pill className="w-5 h-5 text-green-500" />
          {dueMeds.length ? 'Take now' : 'Medicines'}
        </p>
        {dueMeds.length === 0 ? (
          <p className="flex items-center gap-2 text-base text-slate-600 dark:text-slate-300">
            <Check className="w-5 h-5 text-green-500" />
            {medItems.length ? 'All done for now. Well done!' : 'No medicines added yet.'}
          </p>
        ) : (
          dueMeds.slice(0, 4).map(({ item, slot }) => (
            <div key={`${item.id}-${slot}`} className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-base font-bold text-slate-900 dark:text-white truncate">{item.name}</p>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {item.dosage} · {SLOT_LABELS[slot]}
                </p>
              </div>
              <button
                type="button"
                onClick={() => takeMed(item, slot)}
                className="shrink-0 px-5 py-3 rounded-2xl accent-btn font-bold text-base active:scale-95 transition"
              >
                Taken
              </button>
            </div>
          ))
        )}
        {dueMeds.length > 4 && (
          <button type="button" onClick={() => onNavigate('meds')} className="text-sm font-semibold text-green-600 dark:text-green-400">
            See all {dueMeds.length} due
          </button>
        )}
        {lowStockMeds.length > 0 && (
          <p className="flex items-center gap-2 text-sm font-medium text-amber-500">
            <AlertTriangle className="w-4 h-4" />
            Running low: {lowStockMeds.map((m) => m.item.name).join(', ')}
          </p>
        )}
      </section>

      {/* One-tap water */}
      <button
        type="button"
        onClick={addWater}
        disabled={waterBusy}
        className="w-full glass-card card-3d rounded-3xl p-4 flex items-center justify-between gap-3"
      >
        <span className="flex items-center gap-3 text-left">
          <span className="w-12 h-12 rounded-2xl orb-3d text-slate-950 flex items-center justify-center shrink-0">
            {waterAdded ? <Check className="w-7 h-7 stroke-[2.5]" /> : <Droplets className="w-7 h-7" />}
          </span>
          <span>
            <span className="block text-base font-bold text-slate-900 dark:text-white">
              {waterAdded ? 'Added!' : `Drink water +${WATER_STEP_ML} ml`}
            </span>
            <span className="block text-sm text-slate-500 dark:text-slate-400">Tap once to log a glass</span>
          </span>
        </span>
        <span className="text-3xl font-light text-green-500">+</span>
      </button>

      {/* Big, simple shortcuts */}
      <div className="grid grid-cols-3 gap-3">
        {tiles.map((t) => (
          <button
            key={t.view}
            type="button"
            onClick={() => onNavigate(t.view)}
            className="glass-card card-3d rounded-3xl py-4 px-2 flex flex-col items-center gap-2 text-green-500"
          >
            {t.icon}
            <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 text-center leading-tight">
              {t.label}
            </span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-2 pb-2">
        {[
          { view: 'analytics' as AppView, label: 'Insights', icon: <BarChart3 className="w-4 h-4" /> },
          { view: 'report' as AppView, label: 'Doctor PDF', icon: <FileText className="w-4 h-4" /> },
          { view: 'assistant' as AppView, label: 'Assistant', icon: <Sparkles className="w-4 h-4" /> },
        ].map((l) => (
          <button
            key={l.view}
            type="button"
            onClick={() => onNavigate(l.view)}
            className="flex items-center justify-center gap-1.5 py-3 rounded-2xl glass-icon-btn text-sm font-semibold text-slate-700 dark:text-slate-200 active:scale-95 transition"
          >
            {l.icon}
            {l.label}
          </button>
        ))}
      </div>
    </div>
  );
};
