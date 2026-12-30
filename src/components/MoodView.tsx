import React, { useState } from 'react';
import { Edit2, Plus, Smile, Trash2, X } from 'lucide-react';
import { usePulse } from '../context/PulseContext';
import { ShowMore } from './ui/Collapsible';
import { MoodInsight } from './SectionInsights';
import {
  ENERGY_OPTIONS,
  formatDateTime,
  getTodayKey,
  MOOD_OPTIONS,
  SYMPTOM_PRESETS,
} from '../lib/utils';
import type { MoodLog } from '../types';

export const MoodView: React.FC = () => {
  const { moodLogs, addMoodLog, updateMoodLog, deleteMoodLog } = usePulse();

  const todayKey = getTodayKey();
  const [editing, setEditing] = useState<MoodLog | null>(null);
  const [dateKey, setDateKey] = useState(todayKey);
  const [mood, setMood] = useState(4);
  const [energy, setEnergy] = useState(3);
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const toggleSymptom = (s: string) => {
    setSymptoms((prev) =>
      prev.includes(s) ? prev.filter((x) => x !== s) : prev.length < 15 ? [...prev, s] : prev
    );
  };

  const resetForm = () => {
    setEditing(null);
    setDateKey(todayKey);
    setMood(4);
    setEnergy(3);
    setSymptoms([]);
    setNotes('');
    setErrorMsg(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSaving(true);
    try {
      const payload = {
        dateKey: dateKey || todayKey,
        mood,
        energy,
        symptoms: Array.from(new Set(symptoms)).slice(0, 15),
        notes: notes.trim().slice(0, 300) || undefined,
        recordedAt: editing?.recordedAt || new Date().toISOString(),
      };
      if (editing) {
        await updateMoodLog(editing.id, payload);
      } else {
        await addMoodLog(payload);
      }
      resetForm();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save mood check-in.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (log: MoodLog) => {
    if (confirmDeleteId !== log.id) {
      setConfirmDeleteId(log.id);
      return;
    }
    setErrorMsg(null);
    try {
      await deleteMoodLog(log.id);
      setConfirmDeleteId(null);
      if (editing?.id === log.id) resetForm();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete check-in.');
    }
  };

  const startEdit = (log: MoodLog) => {
    setErrorMsg(null);
    setEditing(log);
    setDateKey(log.dateKey);
    setMood(log.mood);
    setEnergy(log.energy);
    setSymptoms(log.symptoms || []);
    setNotes(log.notes || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Mood & Symptoms
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Daily check-in for mood, energy & symptoms
        </p>
      </div>

      <MoodInsight />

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

      {/* Check-In Form */}
      <form
        onSubmit={handleSave}
        className="glass-card rounded-3xl p-4 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-2xl bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400 flex items-center justify-center">
              <Smile className="w-4 h-4" />
            </div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {editing ? 'Edit Check-In' : 'How are you feeling?'}
            </h2>
          </div>
          {editing ? (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs text-slate-500 flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" /> Cancel
            </button>
          ) : (
            <input
              type="date"
              value={dateKey}
              max={todayKey}
              onChange={(e) => setDateKey(e.target.value || todayKey)}
              className="px-2.5 py-1 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200"
            />
          )}
        </div>

        {/* Mood */}
        <div>
          <label className="block text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
            Mood
          </label>
          <div className="grid grid-cols-5 gap-1.5">
            {MOOD_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setMood(opt.value)}
                className={`py-2 rounded-2xl border text-center transition ${
                  mood === opt.value
                    ? 'bg-violet-600 border-violet-600 text-white shadow-2xs'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <div className="text-lg leading-none">{opt.emoji}</div>
                <div className="text-[0.625rem] font-semibold mt-1">{opt.label}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Energy */}
        <div>
          <label className="block text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
            Energy Level
          </label>
          <div className="grid grid-cols-5 gap-1.5">
            {ENERGY_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setEnergy(opt.value)}
                className={`py-2 px-1 rounded-xl border text-center text-[0.625rem] font-semibold transition ${
                  energy === opt.value
                    ? 'bg-violet-600 border-violet-600 text-white'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500'
                }`}
              >
                <div>{opt.value}</div>
                <div className="text-[0.5625rem] truncate">{opt.label}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Symptoms */}
        <div>
          <label className="block text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
            Symptoms (optional)
          </label>
          <div className="flex flex-wrap gap-1.5">
            {SYMPTOM_PRESETS.map((s) => {
              const active = symptoms.includes(s);
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => toggleSymptom(s)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                    active
                      ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-400 text-rose-700 dark:text-rose-300'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {s}
                </button>
              );
            })}
          </div>
        </div>

        <input
          type="text"
          maxLength={300}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Short note (optional — e.g. tired after leg day)"
          className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
        />

        <button
          type="submit"
          disabled={saving}
          className="w-full py-2.5 rounded-2xl bg-violet-600 hover:bg-violet-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          {saving ? 'Saving...' : editing ? 'Update Check-In' : 'Save Check-In'}
        </button>
      </form>

      {/* History */}
      <section className="space-y-2">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1">
          Recent Check-Ins ({moodLogs.length})
        </h2>
        {moodLogs.length === 0 ? (
          <div className="glass-card rounded-3xl p-6 text-center text-xs text-slate-500">
            No mood check-ins yet.
          </div>
        ) : (
          <ShowMore limit={5}>{moodLogs.map((log) => {
            const mOpt = MOOD_OPTIONS.find((o) => o.value === log.mood) || MOOD_OPTIONS[2];
            const eOpt = ENERGY_OPTIONS.find((o) => o.value === log.energy) || ENERGY_OPTIONS[2];
            return (
              <div
                key={log.id}
                className="glass-card rounded-3xl px-4 py-3 flex items-start justify-between gap-2"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {mOpt.emoji} {mOpt.label}
                    </span>
                    <span className="text-[0.625rem] font-semibold px-2 py-0.5 rounded-full bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300">
                      Energy: {eOpt.label}
                    </span>
                  </div>
                  {log.symptoms?.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {log.symptoms.map((sym) => (
                        <span
                          key={sym}
                          className="text-[0.625rem] font-medium px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300"
                        >
                          {sym}
                        </span>
                      ))}
                    </div>
                  )}
                  {log.notes && (
                    <p className="text-xs text-slate-600 dark:text-slate-300">{log.notes}</p>
                  )}
                  <p className="text-[0.6875rem] text-slate-400">{formatDateTime(log.recordedAt)}</p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEdit(log)}
                    aria-label="Edit check-in"
                    className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  {confirmDeleteId === log.id ? (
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
                      aria-label="Delete check-in"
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
