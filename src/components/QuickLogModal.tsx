import React, { useMemo, useState } from 'react';
import {
  Check,
  Droplets,
  Dumbbell,
  FileText,
  Footprints,
  HeartPulse,
  Plus,
  Scale,
  Utensils,
  X,
} from 'lucide-react';
import { usePulse } from '../context/PulseContext';
import { getTodayKey } from '../lib/utils';
import type { AppView } from '../types';

interface QuickLogModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (view: AppView) => void;
}

const QUICK_BP_TAGS = ['Morning', 'Evening', 'Resting', 'After Meds'];

export const QuickLogModal: React.FC<QuickLogModalProps> = ({
  open,
  onClose,
  onNavigate,
}) => {
  const {
    settings,
    activityLogs,
    addWaterLog,
    addBpLog,
    addActivityLog,
    updateActivityLog,
  } = usePulse();

  const [sys, setSys] = useState('');
  const [dia, setDia] = useState('');
  const [pulse, setPulse] = useState('');
  const [bpTags, setBpTags] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const todayKey = getTodayKey();
  const unit = settings.unitSystem;

  const todayStepsOnly = useMemo(
    () =>
      activityLogs.find(
        (a) => a.dateKey === todayKey && !a.cardioType && a.cardioMinutes === 0
      ),
    [activityLogs, todayKey]
  );

  if (!open) return null;

  const flashSuccess = (msg: string) => {
    setErrorMsg(null);
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((prev) => (prev === msg ? null : prev));
    }, 2200);
  };

  const handleQuickWater = async (amountMl: number, label: string) => {
    if (busy) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await addWaterLog({
        dateKey: todayKey,
        amountMl,
        recordedAt: new Date().toISOString(),
      });
      flashSuccess(`Logged ${label} water`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not log water.');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickSteps = async (delta: number, label: string) => {
    if (busy) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      if (todayStepsOnly) {
        await updateActivityLog(todayStepsOnly.id, {
          dateKey: todayKey,
          steps: Math.min(200000, Math.max(0, Math.round(todayStepsOnly.steps + delta))),
          cardioMinutes: 0,
          recordedAt: new Date().toISOString(),
        });
      } else {
        await addActivityLog({
          dateKey: todayKey,
          steps: Math.min(200000, Math.max(0, Math.round(delta))),
          cardioMinutes: 0,
          recordedAt: new Date().toISOString(),
        });
      }
      flashSuccess(`Added ${label} steps`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not log steps.');
    } finally {
      setBusy(false);
    }
  };

  const toggleQuickTag = (tag: string) => {
    setBpTags((prev) => {
      if (prev.includes(tag)) return prev.filter((t) => t !== tag);
      let base = prev;
      if (tag === 'Morning') base = base.filter((t) => t !== 'Evening');
      if (tag === 'Evening') base = base.filter((t) => t !== 'Morning');
      return [...base, tag];
    });
  };

  const handleQuickBp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const s = Math.round(Number(sys));
    const d = Math.round(Number(dia));
    const p = Math.round(Number(pulse));
    if (!Number.isFinite(s) || s < 50 || s > 260) {
      setErrorMsg('Systolic must be 50–260 mmHg.');
      return;
    }
    if (!Number.isFinite(d) || d < 30 || d > 180) {
      setErrorMsg('Diastolic must be 30–180 mmHg.');
      return;
    }
    if (s <= d) {
      setErrorMsg('Systolic must be higher than Diastolic.');
      return;
    }
    if (!Number.isFinite(p) || p < 30 || p > 220) {
      setErrorMsg('Pulse must be 30–220 bpm.');
      return;
    }

    setBusy(true);
    try {
      await addBpLog({
        systolic: s,
        diastolic: d,
        pulse: p,
        tags: bpTags.length > 0 ? bpTags : undefined,
        recordedAt: new Date().toISOString(),
      });
      setSys('');
      setDia('');
      setPulse('');
      setBpTags([]);
      flashSuccess(`Saved BP ${s}/${d} (${p} bpm)`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save BP.');
    } finally {
      setBusy(false);
    }
  };

  const waterOptions =
    unit === 'imperial'
      ? [
          { label: '+8 oz', ml: Math.round(8 * 29.5735) },
          { label: '+16 oz', ml: Math.round(16 * 29.5735) },
        ]
      : [
          { label: '+250 ml', ml: 250 },
          { label: '+500 ml', ml: 500 },
        ];

  const jumpTo = (view: AppView) => {
    onNavigate(view);
    onClose();
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-3"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md glass-card rounded-3xl shadow-2xl p-5 pb-safe space-y-4 max-h-[88dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Quick Log
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Instant 1-tap check-ins from anywhere in Pulse
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick log"
            className="p-2 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {feedback && (
          <div className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
            <Check className="w-4 h-4 shrink-0" />
            {feedback}
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-2xl px-3.5 py-2"
          >
            {errorMsg}
          </div>
        )}

        {/* 1-Tap Water & Steps Row */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="p-3 rounded-2xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200/70 dark:border-sky-900/50 space-y-2">
            <p className="text-xs font-bold text-sky-900 dark:text-sky-200 flex items-center gap-1.5">
              <Droplets className="w-3.5 h-3.5 text-sky-500" />
              Water
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {waterOptions.map((w) => (
                <button
                  key={w.label}
                  type="button"
                  disabled={busy}
                  onClick={() => handleQuickWater(w.ml, w.label)}
                  className="py-2 rounded-xl bg-white dark:bg-slate-900 border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300 text-xs font-bold active:scale-95 transition"
                >
                  {w.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50 space-y-2">
            <p className="text-xs font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
              <Footprints className="w-3.5 h-3.5 text-emerald-500" />
              Steps
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleQuickSteps(1000, '+1k')}
                className="py-2 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold active:scale-95 transition"
              >
                +1,000
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleQuickSteps(2500, '+2.5k')}
                className="py-2 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold active:scale-95 transition"
              >
                +2,500
              </button>
            </div>
          </div>
        </div>

        {/* Inline Mini BP Logger */}
        <form
          onSubmit={handleQuickBp}
          className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <HeartPulse className="w-3.5 h-3.5 text-rose-500" />
              Quick Blood Pressure
            </p>
            <div className="flex items-center gap-1">
              {QUICK_BP_TAGS.map((t) => {
                const active = bpTags.includes(t);
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => toggleQuickTag(t)}
                    className={`px-2 py-0.5 rounded-full text-[0.625rem] font-semibold border transition ${
                      active
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500'
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            <input
              type="number"
              inputMode="numeric"
              required
              min={50}
              max={260}
              placeholder="SYS"
              value={sys}
              onChange={(e) => setSys(e.target.value)}
              className="px-2 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-center text-sm font-bold tabular-nums text-slate-900 dark:text-white"
            />
            <input
              type="number"
              inputMode="numeric"
              required
              min={30}
              max={180}
              placeholder="DIA"
              value={dia}
              onChange={(e) => setDia(e.target.value)}
              className="px-2 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-center text-sm font-bold tabular-nums text-slate-900 dark:text-white"
            />
            <input
              type="number"
              inputMode="numeric"
              required
              min={30}
              max={220}
              placeholder="BPM"
              value={pulse}
              onChange={(e) => setPulse(e.target.value)}
              className="px-2 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-center text-sm font-bold tabular-nums text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1 active:scale-95 transition"
            >
              <Plus className="w-3.5 h-3.5" /> Save
            </button>
          </div>
        </form>

        {/* 1-Tap Jump Shortcuts */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => jumpTo('food')}
            className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/60 flex items-center gap-2 text-left hover:border-amber-400 transition"
          >
            <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Utensils className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900 dark:text-white">Food & Scan</p>
              <p className="text-[0.625rem] text-slate-400">INDB & Barcode</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => jumpTo('gym')}
            className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/60 flex items-center gap-2 text-left hover:border-sky-400 transition"
          >
            <div className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              <Dumbbell className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900 dark:text-white">Log Workout</p>
              <p className="text-[0.625rem] text-slate-400">Sets & Timer</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => jumpTo('weight')}
            className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/60 flex items-center gap-2 text-left hover:border-emerald-400 transition"
          >
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Scale className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900 dark:text-white">Log Weight</p>
              <p className="text-[0.625rem] text-slate-400">Body & BMI</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => jumpTo('report')}
            className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/60 flex items-center gap-2 text-left hover:border-rose-400 transition"
          >
            <div className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900 dark:text-white">Doctor PDF</p>
              <p className="text-[0.625rem] text-slate-400">30D Health Report</p>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};
