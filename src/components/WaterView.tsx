import React, { useMemo, useState } from 'react';
import { Bell, Droplets, Edit2, Plus, Trash2, X } from 'lucide-react';
import { usePulse } from '../context/PulseContext';
import { ShowMore } from './ui/Collapsible';
import { WaterInsight } from './SectionInsights';
import {
  displayToMl,
  formatFriendlyDateKey,
  formatTime,
  formatWater,
  getTodayKey,
  isWaterBehindPace,
  mlToDisplay,
  waterUnitLabel,
} from '../lib/utils';
import { DateNavigator } from './DateNavigator';
import type { WaterLog } from '../types';

export const WaterView: React.FC = () => {
  const { settings, waterLogs, addWaterLog, updateWaterLog, deleteWaterLog } = usePulse();

  const unit = settings.unitSystem;
  const uLabel = waterUnitLabel(unit);
  const goalMl = settings.waterGoalMl || 2500;
  const todayKey = getTodayKey();

  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [customVal, setCustomVal] = useState('');
  const [editing, setEditing] = useState<WaterLog | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const dayLogs = useMemo(
    () => waterLogs.filter((w) => w.dateKey === selectedDate),
    [waterLogs, selectedDate]
  );

  const dayTotalMl = useMemo(
    () => dayLogs.reduce((acc, w) => acc + w.amountMl, 0),
    [dayLogs]
  );

  const pct = Math.min(100, Math.round((dayTotalMl / Math.max(1, goalMl)) * 100));
  const behindPace = selectedDate === todayKey && isWaterBehindPace(dayTotalMl, goalMl);

  const quickPresets =
    unit === 'imperial'
      ? [
          { label: '+8 oz', ml: Math.round(8 * 29.5735) },
          { label: '+16 oz', ml: Math.round(16 * 29.5735) },
          { label: '+24 oz', ml: Math.round(24 * 29.5735) },
        ]
      : [
          { label: '+250 ml', ml: 250 },
          { label: '+500 ml', ml: 500 },
          { label: '+750 ml', ml: 750 },
        ];

  const handleQuickAdd = async (amountMl: number) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await addWaterLog({
        dateKey: selectedDate,
        amountMl,
        recordedAt: new Date().toISOString(),
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not add water.');
    } finally {
      setBusy(false);
    }
  };

  const resetForm = () => {
    setEditing(null);
    setCustomVal('');
    setErrorMsg(null);
  };

  const handleSaveCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const raw = Number(customVal);
    if (!Number.isFinite(raw) || raw <= 0) {
      setErrorMsg('Please enter a valid water amount.');
      return;
    }
    const rawMl = displayToMl(raw, unit);
    if (rawMl < 10 || rawMl > 5000) {
      setErrorMsg(
        unit === 'imperial'
          ? 'Amount must be between 0.5 and 169 oz.'
          : 'Amount must be between 10 and 5000 ml.'
      );
      return;
    }
    const amountMl = Math.round(rawMl);
    setBusy(true);
    try {
      if (editing) {
        await updateWaterLog(editing.id, {
          dateKey: editing.dateKey,
          amountMl,
          recordedAt: editing.recordedAt,
        });
      } else {
        await addWaterLog({
          dateKey: selectedDate,
          amountMl,
          recordedAt: new Date().toISOString(),
        });
      }
      resetForm();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save water entry.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (log: WaterLog) => {
    if (confirmDeleteId !== log.id) {
      setConfirmDeleteId(log.id);
      return;
    }
    setErrorMsg(null);
    try {
      await deleteWaterLog(log.id);
      setConfirmDeleteId(null);
      if (editing?.id === log.id) resetForm();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete water entry.');
    }
  };

  const startEdit = (log: WaterLog) => {
    setErrorMsg(null);
    setEditing(log);
    setSelectedDate(log.dateKey);
    setCustomVal(String(mlToDisplay(log.amountMl, unit)));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Water & Hydration
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Quick-tap daily hydration tracking
          </p>
        </div>
        <DateNavigator value={selectedDate} onChange={setSelectedDate} maxDateKey={todayKey} />
      </div>

      <WaterInsight />

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-2xl px-3.5 py-2.5"
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-rose-500 font-bold shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Hero Hydration Card */}
      <section className="glass-card rounded-3xl p-5 space-y-4 shadow-2xs">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-sky-50 dark:bg-sky-950/60 text-sky-500 flex items-center justify-center">
              <Droplets className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Intake</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {formatWater(dayTotalMl, unit)}
              </p>
              <p className="text-[0.6875rem] text-slate-400 tabular-nums">
                Goal: {formatWater(goalMl, unit)} ({pct}%)
              </p>
            </div>
          </div>
          {behindPace && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-[0.6875rem] font-semibold">
              <Bell className="w-3 h-3" />
              Drink up
            </span>
          )}
        </div>

        <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-sky-500 transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="grid grid-cols-3 gap-2">
          {quickPresets.map((p) => (
            <button
              key={p.label}
              type="button"
              disabled={busy}
              onClick={() => handleQuickAdd(p.ml)}
              className="py-2.5 rounded-2xl bg-sky-50 dark:bg-sky-950/50 hover:bg-sky-100 dark:hover:bg-sky-900/60 text-sky-700 dark:text-sky-300 text-xs font-bold active:scale-95 transition"
            >
              {p.label}
            </button>
          ))}
        </div>
      </section>

      {/* Custom Amount Form */}
      <form
        onSubmit={handleSaveCustom}
        className="glass-card rounded-3xl p-4 space-y-2.5"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            {editing ? 'Edit Water Entry' : `Add Custom (${uLabel})`}
          </h2>
          {editing && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs text-slate-500 flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" /> Cancel
            </button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <input
            type="number"
            inputMode="decimal"
            step="any"
            required
            min={unit === 'imperial' ? 0.5 : 10}
            max={unit === 'imperial' ? 169 : 5000}
            value={customVal}
            onChange={(e) => setCustomVal(e.target.value)}
            placeholder={unit === 'imperial' ? 'e.g. 12 oz' : 'e.g. 350 ml'}
            className="flex-1 px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold tabular-nums text-slate-900 dark:text-white"
          />
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2.5 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold flex items-center gap-1 shrink-0"
          >
            <Plus className="w-4 h-4" />
            {editing ? 'Update' : 'Add'}
          </button>
        </div>
      </form>

      {/* Logs for Selected Date */}
      <section className="space-y-2">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1">
          Entries · {formatFriendlyDateKey(selectedDate)} ({dayLogs.length})
        </h2>

        {dayLogs.length === 0 ? (
          <div className="glass-card rounded-3xl p-6 text-center text-xs text-slate-500">
            No water logged on this date yet. Tap a preset above!
          </div>
        ) : (
          <div className="space-y-2">
            <ShowMore limit={5}>
            {dayLogs.map((log) => {
              const confirming = confirmDeleteId === log.id;
              return (
                <div
                  key={log.id}
                  className="glass-card rounded-2xl px-4 py-3 flex items-center justify-between"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                      {formatWater(log.amountMl, unit)}
                    </p>
                    <p className="text-[0.6875rem] text-slate-400">{formatTime(log.recordedAt)}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => startEdit(log)}
                      aria-label="Edit water"
                      className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    {confirming ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleDelete(log)}
                          className="px-2 py-1 rounded-xl bg-rose-600 text-white text-[0.6875rem] font-semibold"
                        >
                          Delete?
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          aria-label="Cancel delete"
                          className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleDelete(log)}
                        aria-label="Delete water"
                        className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            </ShowMore>
          </div>
        )}
      </section>
    </div>
  );
};
