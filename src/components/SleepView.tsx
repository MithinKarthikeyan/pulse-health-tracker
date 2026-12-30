import React, { useState } from 'react';
import { Edit2, Moon, Plus, Star, Trash2, X } from 'lucide-react';
import { usePulse } from '../context/PulseContext';
import { ShowMore } from './ui/Collapsible';
import { SleepInsight } from './SectionInsights';
import {
  computeDurationFromTimes,
  formatDuration,
  getTodayKey,
  SLEEP_QUALITY_LABELS,
} from '../lib/utils';
import type { SleepLog } from '../types';

export const SleepView: React.FC = () => {
  const { settings, sleepLogs, addSleepLog, updateSleepLog, deleteSleepLog } = usePulse();

  const todayKey = getTodayKey();
  const sleepGoalMin = settings.sleepGoalMin || 480;
  const latestSleep = sleepLogs[0] || null;

  const [editing, setEditing] = useState<SleepLog | null>(null);
  const [dateKey, setDateKey] = useState(todayKey);
  const [bedTime, setBedTime] = useState('');
  const [wakeTime, setWakeTime] = useState('');
  const [hours, setHours] = useState('7');
  const [minutes, setMinutes] = useState('30');
  const [quality, setQuality] = useState(4);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const syncFromTimes = (bed: string, wake: string) => {
    const mins = computeDurationFromTimes(bed, wake);
    if (mins !== null) {
      setHours(String(Math.floor(mins / 60)));
      setMinutes(String(mins % 60));
    }
  };

  const resetForm = () => {
    setEditing(null);
    setDateKey(todayKey);
    setBedTime('');
    setWakeTime('');
    setHours('7');
    setMinutes('30');
    setQuality(4);
    setNotes('');
    setErrorMsg(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const durationMin = Math.max(
      15,
      Math.min(1440, Math.round((Number(hours) || 0) * 60 + (Number(minutes) || 0)))
    );
    setSaving(true);
    try {
      const payload = {
        dateKey: dateKey || todayKey,
        durationMin,
        quality,
        bedTime: bedTime || undefined,
        wakeTime: wakeTime || undefined,
        notes: notes.trim().slice(0, 300) || undefined,
        recordedAt: editing?.recordedAt || new Date().toISOString(),
      };
      if (editing) {
        await updateSleepLog(editing.id, payload);
      } else {
        await addSleepLog(payload);
      }
      resetForm();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save sleep log.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (log: SleepLog) => {
    if (confirmDeleteId !== log.id) {
      setConfirmDeleteId(log.id);
      return;
    }
    setErrorMsg(null);
    try {
      await deleteSleepLog(log.id);
      setConfirmDeleteId(null);
      if (editing?.id === log.id) resetForm();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete sleep log.');
    }
  };

  const startEdit = (log: SleepLog) => {
    setErrorMsg(null);
    setEditing(log);
    setDateKey(log.dateKey);
    setBedTime(log.bedTime || '');
    setWakeTime(log.wakeTime || '');
    setHours(String(Math.floor(log.durationMin / 60)));
    setMinutes(String(log.durationMin % 60));
    setQuality(log.quality);
    setNotes(log.notes || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const latestPct = latestSleep
    ? Math.min(100, Math.round((latestSleep.durationMin / Math.max(1, sleepGoalMin)) * 100))
    : 0;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Sleep
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Duration, sleep window & quality ratings
        </p>
      </div>

      <SleepInsight />

      {/* Latest Summary Strip */}
      <section className="glass-card rounded-3xl p-4 space-y-2.5 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Moon className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Latest Sleep</p>
              <p className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                {latestSleep ? formatDuration(latestSleep.durationMin) : 'No log yet'}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[0.6875rem] text-slate-400">Goal: {formatDuration(sleepGoalMin)}</p>
            {latestSleep && (
              <span className="inline-flex items-center gap-1 text-[0.6875rem] font-semibold text-indigo-600 dark:text-indigo-300">
                <Star className="w-3 h-3 fill-current" />
                {SLEEP_QUALITY_LABELS[latestSleep.quality] || `${latestSleep.quality}/5`}
              </span>
            )}
          </div>
        </div>
        {latestSleep && (
          <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-indigo-500 transition-all duration-300"
              style={{ width: `${latestPct}%` }}
            />
          </div>
        )}
      </section>

      {/* Log / Edit Form */}
      <form
        onSubmit={handleSave}
        className="glass-card rounded-3xl p-4 space-y-3.5"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            {editing ? 'Edit Sleep Log' : 'Log Sleep'}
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

        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">Wake Date</label>
            <input
              type="date"
              value={dateKey}
              max={todayKey}
              onChange={(e) => setDateKey(e.target.value || todayKey)}
              className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">
              Bedtime (opt.)
            </label>
            <input
              type="time"
              value={bedTime}
              onChange={(e) => {
                setBedTime(e.target.value);
                if (e.target.value && wakeTime) syncFromTimes(e.target.value, wakeTime);
              }}
              className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">
              Wake (opt.)
            </label>
            <input
              type="time"
              value={wakeTime}
              onChange={(e) => {
                setWakeTime(e.target.value);
                if (bedTime && e.target.value) syncFromTimes(bedTime, e.target.value);
              }}
              className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">Hours</label>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={24}
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              className="w-full px-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base font-bold text-center tabular-nums text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">Minutes</label>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={59}
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
              className="w-full px-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base font-bold text-center tabular-nums text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div>
          <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1.5">
            Sleep Quality
          </label>
          <div className="grid grid-cols-5 gap-1.5">
            {[1, 2, 3, 4, 5].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setQuality(q)}
                className={`py-2 rounded-xl text-[0.6875rem] font-semibold border transition ${
                  quality === q
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500'
                }`}
              >
                <div>{q}</div>
                <div className="text-[0.5625rem] opacity-90">{SLEEP_QUALITY_LABELS[q]}</div>
              </button>
            ))}
          </div>
        </div>

        <input
          type="text"
          maxLength={300}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Notes (optional — e.g. woke up refreshed)"
          className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
        />

        {errorMsg && (
          <div
            role="alert"
            className="text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-2xl px-3 py-2"
          >
            {errorMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="w-full py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          {saving ? 'Saving...' : editing ? 'Update Sleep Log' : 'Save Sleep Log'}
        </button>
      </form>

      {/* History */}
      <section className="space-y-2">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1">
          Sleep History ({sleepLogs.length})
        </h2>
        {sleepLogs.length === 0 ? (
          <div className="glass-card rounded-3xl p-6 text-center text-xs text-slate-500">
            No sleep logs yet. Record last night’s sleep above!
          </div>
        ) : (
          <ShowMore limit={5}>{sleepLogs.map((log) => {
            const confirming = confirmDeleteId === log.id;
            return (
              <div
                key={log.id}
                className="glass-card rounded-3xl px-4 py-3 flex items-start justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-base font-bold text-slate-900 dark:text-white tabular-nums">
                      {formatDuration(log.durationMin)}
                    </span>
                    <span className="text-[0.625rem] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
                      {log.quality}/5 · {SLEEP_QUALITY_LABELS[log.quality] || 'Rated'}
                    </span>
                  </div>
                  <p className="text-[0.6875rem] text-slate-400 mt-0.5">
                    {log.dateKey}
                    {log.bedTime && log.wakeTime ? ` · ${log.bedTime} – ${log.wakeTime}` : ''}
                  </p>
                  {log.notes && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{log.notes}</p>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEdit(log)}
                    aria-label="Edit sleep"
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
                      aria-label="Delete sleep"
                      className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}</ShowMore>
        )}
      </section>
    </div>
  );
};
