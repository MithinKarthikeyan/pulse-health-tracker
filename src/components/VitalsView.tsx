import React, { useMemo, useState } from 'react';
import {
  Activity,
  Edit2,
  FileText,
  HeartPulse,
  Moon,
  Plus,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { usePulse } from '../context/PulseContext';
import { Collapsible, ShowMore } from './ui/Collapsible';
import { VitalsInsight } from './SectionInsights';
import {
  BP_TAG_PRESETS,
  computeBpSplitStats,
  formatDateTime,
  getBpCategory,
  safeLocalDateTimeToIso,
  sugarDisplay,
  toLocalDateTimeInputValue,
} from '../lib/utils';
import { RangeMeter } from './ui/RangeMeter';
import type { BpLog, SugarContext, SugarLog } from '../types';

const TONE_BADGE: Record<string, string> = {
  emerald: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
  amber: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
  orange: 'bg-orange-50 text-orange-700 dark:bg-orange-950/50 dark:text-orange-300',
  rose: 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300',
  sky: 'bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300',
};

interface VitalsViewProps {
  onOpenReport?: () => void;
}

export const VitalsView: React.FC<VitalsViewProps> = ({ onOpenReport }) => {
  const {
    settings,
    bpLogs,
    sugarLogs,
    addBpLog,
    updateBpLog,
    deleteBpLog,
    addSugarLog,
    updateSugarLog,
    deleteSugarLog,
  } = usePulse();

  // BP form state (Sys, Dia, Pulse + optional quick context tags & short note)
  const [sys, setSys] = useState('');
  const [dia, setDia] = useState('');
  const [pulse, setPulse] = useState('');
  const [bpTags, setBpTags] = useState<string[]>([]);
  const [bpNotes, setBpNotes] = useState('');
  const [bpTime, setBpTime] = useState(toLocalDateTimeInputValue());
  const [editingBp, setEditingBp] = useState<BpLog | null>(null);
  const [bpSaving, setBpSaving] = useState(false);
  const [bpError, setBpError] = useState<string | null>(null);
  const [confirmDeleteBpId, setConfirmDeleteBpId] = useState<string | null>(null);

  // Optional Blood Sugar form state
  const [sugarVal, setSugarVal] = useState('');
  const [sugarCtx, setSugarCtx] = useState<SugarContext>('fasting');
  const [sugarTime, setSugarTime] = useState(toLocalDateTimeInputValue());
  const [editingSugar, setEditingSugar] = useState<SugarLog | null>(null);
  const [sugarSaving, setSugarSaving] = useState(false);
  const [sugarError, setSugarError] = useState<string | null>(null);
  const [confirmDeleteSugarId, setConfirmDeleteSugarId] = useState<string | null>(null);

  const bpSplit30 = useMemo(() => computeBpSplitStats(bpLogs, 30), [bpLogs]);

  const toggleBpTag = (tag: string) => {
    setBpTags((prev) => {
      if (prev.includes(tag)) return prev.filter((t) => t !== tag);
      let base = prev;
      if (tag === 'Morning') base = base.filter((t) => t !== 'Evening');
      if (tag === 'Evening') base = base.filter((t) => t !== 'Morning');
      if (tag === 'Left Arm') base = base.filter((t) => t !== 'Right Arm');
      if (tag === 'Right Arm') base = base.filter((t) => t !== 'Left Arm');
      if (base.length >= 8) return base;
      return [...base, tag];
    });
  };

  const resetBpForm = () => {
    setEditingBp(null);
    setSys('');
    setDia('');
    setPulse('');
    setBpTags([]);
    setBpNotes('');
    setBpError(null);
    setBpTime(toLocalDateTimeInputValue());
  };

  const handleSaveBp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBpError(null);
    const s = Math.round(Number(sys));
    const d = Math.round(Number(dia));
    const p = Math.round(Number(pulse));
    if (!Number.isFinite(s) || s < 50 || s > 260) {
      setBpError('Systolic must be between 50 and 260 mmHg.');
      return;
    }
    if (!Number.isFinite(d) || d < 30 || d > 180) {
      setBpError('Diastolic must be between 30 and 180 mmHg.');
      return;
    }
    if (s <= d) {
      setBpError('Systolic must be higher than Diastolic.');
      return;
    }
    if (!Number.isFinite(p) || p < 30 || p > 220) {
      setBpError('Pulse must be between 30 and 220 bpm.');
      return;
    }

    const cleanedTags = Array.from(
      new Set(bpTags.map((t) => t.trim().slice(0, 30)).filter(Boolean))
    ).slice(0, 8);
    const cleanedNotes = bpNotes.trim().slice(0, 200);

    setBpSaving(true);
    try {
      const payload = {
        systolic: s,
        diastolic: d,
        pulse: p,
        tags: cleanedTags.length > 0 ? cleanedTags : undefined,
        notes: cleanedNotes.length > 0 ? cleanedNotes : undefined,
        recordedAt: safeLocalDateTimeToIso(bpTime),
      };
      if (editingBp) {
        await updateBpLog(editingBp.id, payload);
      } else {
        await addBpLog(payload);
      }
      resetBpForm();
    } catch (err) {
      setBpError(err instanceof Error ? err.message : 'Could not save BP reading.');
    } finally {
      setBpSaving(false);
    }
  };

  const startEditBp = (log: BpLog) => {
    setBpError(null);
    setEditingBp(log);
    setSys(String(log.systolic));
    setDia(String(log.diastolic));
    setPulse(String(log.pulse));
    setBpTags(log.tags || []);
    setBpNotes(log.notes || '');
    setBpTime(toLocalDateTimeInputValue(log.recordedAt));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteBp = async (log: BpLog) => {
    if (confirmDeleteBpId !== log.id) {
      setConfirmDeleteBpId(log.id);
      return;
    }
    setBpError(null);
    try {
      await deleteBpLog(log.id);
      setConfirmDeleteBpId(null);
      if (editingBp?.id === log.id) resetBpForm();
    } catch (err) {
      setBpError(err instanceof Error ? err.message : 'Could not delete BP reading.');
    }
  };

  const resetSugarForm = () => {
    setEditingSugar(null);
    setSugarVal('');
    setSugarCtx('fasting');
    setSugarError(null);
    setSugarTime(toLocalDateTimeInputValue());
  };

  const handleSaveSugar = async (e: React.FormEvent) => {
    e.preventDefault();
    setSugarError(null);
    const raw = Number(sugarVal);
    if (!Number.isFinite(raw) || raw <= 0) {
      setSugarError('Please enter a valid blood sugar value.');
      return;
    }
    const mgDl = settings.unitSystem === 'imperial' ? Math.round(raw * 18.0182) : Math.round(raw);
    if (mgDl < 20 || mgDl > 800) {
      setSugarError(
        settings.unitSystem === 'imperial'
          ? 'Blood sugar must be between 1.1 and 44.4 mmol/L.'
          : 'Blood sugar must be between 20 and 800 mg/dL.'
      );
      return;
    }
    setSugarSaving(true);
    try {
      const payload = {
        valueMgDl: mgDl,
        context: sugarCtx,
        recordedAt: safeLocalDateTimeToIso(sugarTime),
      };
      if (editingSugar) {
        await updateSugarLog(editingSugar.id, payload);
      } else {
        await addSugarLog(payload);
      }
      resetSugarForm();
    } catch (err) {
      setSugarError(err instanceof Error ? err.message : 'Could not save blood sugar reading.');
    } finally {
      setSugarSaving(false);
    }
  };

  const handleDeleteSugar = async (log: SugarLog) => {
    if (confirmDeleteSugarId !== log.id) {
      setConfirmDeleteSugarId(log.id);
      return;
    }
    setSugarError(null);
    try {
      await deleteSugarLog(log.id);
      setConfirmDeleteSugarId(null);
      if (editingSugar?.id === log.id) resetSugarForm();
    } catch (err) {
      setSugarError(err instanceof Error ? err.message : 'Could not delete blood sugar reading.');
    }
  };

  const startEditSugar = (log: SugarLog) => {
    setSugarError(null);
    setEditingSugar(log);
    setSugarVal(
      settings.unitSystem === 'imperial'
        ? (log.valueMgDl / 18.0182).toFixed(1)
        : String(log.valueMgDl)
    );
    setSugarCtx(log.context);
    setSugarTime(toLocalDateTimeInputValue(log.recordedAt));
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Vitals
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Blood pressure with Morning/Evening split & context tags
          </p>
        </div>
        {onOpenReport && (
          <button
            type="button"
            onClick={onOpenReport}
            className="px-3 py-2 rounded-2xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 shadow-2xs shrink-0 active:scale-95 transition"
          >
            <FileText className="w-3.5 h-3.5 text-rose-400" />
            Doctor PDF
          </button>
        )}
      </div>

      <VitalsInsight />

      {/* BP Entry Card */}
      <form
        onSubmit={handleSaveBp}
        className="glass-card rounded-3xl p-4 shadow-2xs space-y-3.5"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <HeartPulse className="w-4 h-4" />
            </div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {editingBp ? 'Edit Blood Pressure' : 'Log Blood Pressure'}
            </h2>
          </div>
          {editingBp && (
            <button
              type="button"
              onClick={resetBpForm}
              className="text-xs text-slate-500 hover:text-slate-700 flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" /> Cancel
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div>
            <label className="block text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400 mb-1">
              SYS (mmHg)
            </label>
            <input
              type="number"
              inputMode="numeric"
              required
              min={50}
              max={260}
              placeholder="120"
              value={sys}
              onChange={(e) => setSys(e.target.value)}
              className="w-full px-3 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-center text-lg font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>
          <div>
            <label className="block text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400 mb-1">
              DIA (mmHg)
            </label>
            <input
              type="number"
              inputMode="numeric"
              required
              min={30}
              max={180}
              placeholder="80"
              value={dia}
              onChange={(e) => setDia(e.target.value)}
              className="w-full px-3 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-center text-lg font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>
          <div>
            <label className="block text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400 mb-1">
              PULSE (bpm)
            </label>
            <input
              type="number"
              inputMode="numeric"
              required
              min={30}
              max={220}
              placeholder="72"
              value={pulse}
              onChange={(e) => setPulse(e.target.value)}
              className="w-full px-3 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-center text-lg font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>
        </div>

        {/* Optional Context Tags & Note */}
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {BP_TAG_PRESETS.map((tag) => {
              const active = bpTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleBpTag(tag)}
                  className={`px-2.5 py-1 rounded-full text-[0.6875rem] font-semibold border transition ${
                    active
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
          <input
            type="text"
            maxLength={200}
            value={bpNotes}
            onChange={(e) => setBpNotes(e.target.value)}
            placeholder="Optional note (e.g. felt dizzy, 10m seated rest)"
            className="w-full px-3 py-2 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200"
          />
        </div>

        {bpError && (
          <div
            role="alert"
            className="text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-2xl px-3 py-2"
          >
            {bpError}
          </div>
        )}

        <div className="flex items-center gap-2">
          <input
            type="datetime-local"
            value={bpTime}
            onChange={(e) => setBpTime(e.target.value)}
            className="flex-1 min-w-0 px-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200"
          />
          <button
            type="submit"
            disabled={bpSaving}
            className="px-5 py-2.5 rounded-2xl bg-rose-600 hover:bg-rose-700 active:scale-95 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 transition"
          >
            <Plus className="w-4 h-4" />
            {bpSaving ? 'Saving...' : editingBp ? 'Update' : 'Save'}
          </button>
        </div>
      </form>

      <Collapsible title="Reading details & Morning/Evening averages">
      {/* Latest Reading Reference Range Cards (inspired by reference Lab Results screen) */}
      {bpLogs.length > 0 && (
        <section className="space-y-2.5">
          <div className="glass-card rounded-[26px] p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Latest Systolic
                </p>
                <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                  {bpLogs[0].systolic}
                  <span className="text-xs font-medium text-slate-400 ml-1">mmHg</span>
                </p>
              </div>
              <span
                className={`text-[0.6875rem] font-bold px-2.5 py-0.5 rounded-full ${
                  bpLogs[0].systolic < 120
                    ? 'bg-emerald-100/90 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                    : bpLogs[0].systolic < 130
                    ? 'bg-amber-100/90 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300'
                    : 'bg-rose-100/90 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                }`}
              >
                {bpLogs[0].systolic < 120
                  ? 'Normal'
                  : bpLogs[0].systolic < 130
                  ? 'Above Range'
                  : 'High'}
              </span>
            </div>
            <div className="mt-2 rounded-2xl bg-slate-100/75 dark:bg-slate-800/60 px-3 pb-2">
              <RangeMeter
                value={bpLogs[0].systolic}
                min={70}
                max={180}
                safeMin={90}
                safeMax={120}
                refLabel="Ref: 90–120 mmHg"
                tone={
                  bpLogs[0].systolic < 120
                    ? 'normal'
                    : bpLogs[0].systolic < 130
                    ? 'warning'
                    : 'danger'
                }
              />
            </div>
          </div>

          <div className="glass-card rounded-[26px] p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Latest Diastolic
                </p>
                <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                  {bpLogs[0].diastolic}
                  <span className="text-xs font-medium text-slate-400 ml-1">mmHg</span>
                </p>
              </div>
              <span
                className={`text-[0.6875rem] font-bold px-2.5 py-0.5 rounded-full ${
                  bpLogs[0].diastolic < 80
                    ? 'bg-emerald-100/90 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                    : bpLogs[0].diastolic < 90
                    ? 'bg-amber-100/90 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300'
                    : 'bg-rose-100/90 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                }`}
              >
                {bpLogs[0].diastolic < 80
                  ? 'Normal'
                  : bpLogs[0].diastolic < 90
                  ? 'Above Range'
                  : 'High'}
              </span>
            </div>
            <div className="mt-2 rounded-2xl bg-slate-100/75 dark:bg-slate-800/60 px-3 pb-2">
              <RangeMeter
                value={bpLogs[0].diastolic}
                min={45}
                max={120}
                safeMin={60}
                safeMax={80}
                refLabel="Ref: 60–80 mmHg"
                tone={
                  bpLogs[0].diastolic < 80
                    ? 'normal'
                    : bpLogs[0].diastolic < 90
                    ? 'warning'
                    : 'danger'
                }
              />
            </div>
          </div>
        </section>
      )}

      {/* 30-Day Morning vs Evening BP Split */}
      {bpSplit30.overall.count > 0 && (
        <section className="grid grid-cols-3 gap-2">
          <div className="glass-card rounded-[22px] p-3">
            <p className="text-[0.625rem] font-bold uppercase tracking-wider text-slate-400">
              30D Avg ({bpSplit30.overall.count})
            </p>
            <p className="text-sm font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
              {bpSplit30.overall.avgSys}/{bpSplit30.overall.avgDia}
            </p>
            <p className="text-[0.625rem] text-slate-400 tabular-nums">
              {bpSplit30.overall.avgPulse} bpm
            </p>
          </div>
          <div className="glass-card rounded-[22px] p-3">
            <p className="text-[0.625rem] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1">
              <Sun className="w-3 h-3" /> Morning ({bpSplit30.morning.count})
            </p>
            <p className="text-sm font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
              {bpSplit30.morning.avgSys !== null
                ? `${bpSplit30.morning.avgSys}/${bpSplit30.morning.avgDia}`
                : '—'}
            </p>
            <p className="text-[0.625rem] text-slate-400 tabular-nums">
              {bpSplit30.morning.avgPulse !== null ? `${bpSplit30.morning.avgPulse} bpm` : 'No logs'}
            </p>
          </div>
          <div className="glass-card rounded-[22px] p-3">
            <p className="text-[0.625rem] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 flex items-center gap-1">
              <Moon className="w-3 h-3" /> Evening ({bpSplit30.evening.count})
            </p>
            <p className="text-sm font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
              {bpSplit30.evening.avgSys !== null
                ? `${bpSplit30.evening.avgSys}/${bpSplit30.evening.avgDia}`
                : '—'}
            </p>
            <p className="text-[0.625rem] text-slate-400 tabular-nums">
              {bpSplit30.evening.avgPulse !== null ? `${bpSplit30.evening.avgPulse} bpm` : 'No logs'}
            </p>
          </div>
        </section>
      )}

      </Collapsible>

      {/* BP History */}
      <section className="space-y-2">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1">
          Recent BP Readings ({bpLogs.length})
        </h2>

        {bpLogs.length === 0 ? (
          <div className="glass-card rounded-3xl p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            No blood pressure readings yet. Enter your first reading above.
          </div>
        ) : (
          <div className="space-y-2">
            <ShowMore limit={5}>
            {bpLogs.map((log) => {
              const cat = getBpCategory(log.systolic, log.diastolic);
              const confirming = confirmDeleteBpId === log.id;
              return (
                <div
                  key={log.id}
                  className="glass-card rounded-3xl px-4 py-3 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                        {log.systolic}/{log.diastolic}
                      </span>
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                        {log.pulse} bpm
                      </span>
                      <span
                        className={`text-[0.625rem] font-semibold px-2 py-0.5 rounded-full ${
                          TONE_BADGE[cat.tone]
                        }`}
                      >
                        {cat.label}
                      </span>
                    </div>
                    {log.tags && log.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {log.tags.map((t) => (
                          <span
                            key={t}
                            className="text-[0.625rem] font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                    {log.notes && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 break-words">
                        {log.notes}
                      </p>
                    )}
                    <p className="text-[0.6875rem] text-slate-400 dark:text-slate-500 mt-0.5">
                      {formatDateTime(log.recordedAt)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEditBp(log)}
                      aria-label="Edit BP"
                      className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    {confirming ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleDeleteBp(log)}
                          className="px-2.5 py-1.5 rounded-xl bg-rose-600 text-white text-[0.6875rem] font-semibold"
                        >
                          Delete?
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteBpId(null)}
                          className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700"
                          aria-label="Cancel delete"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleDeleteBp(log)}
                        aria-label="Delete BP"
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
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

      {/* Optional Blood Sugar Section (OFF by default; enable in More -> Settings) */}
      {settings.showBloodSugar && (
        <section className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
          <form
            onSubmit={handleSaveSugar}
            className="glass-card rounded-3xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-2xl bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400 flex items-center justify-center">
                  <Activity className="w-4 h-4" />
                </div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  {editingSugar ? 'Edit Blood Sugar' : 'Log Blood Sugar'}
                </h2>
              </div>
              {editingSugar && (
                <button
                  type="button"
                  onClick={resetSugarForm}
                  className="text-xs text-slate-500 flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" /> Cancel
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                min={settings.unitSystem === 'imperial' ? 1.1 : 20}
                max={settings.unitSystem === 'imperial' ? 44.4 : 800}
                required
                placeholder={settings.unitSystem === 'imperial' ? 'mmol/L' : 'mg/dL'}
                value={sugarVal}
                onChange={(e) => setSugarVal(e.target.value)}
                className="px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold tabular-nums text-slate-900 dark:text-white"
              />
              <select
                value={sugarCtx}
                onChange={(e) => setSugarCtx(e.target.value as SugarContext)}
                className="px-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                <option value="fasting">Fasting</option>
                <option value="post_meal">Post-meal</option>
                <option value="random">Random</option>
              </select>
            </div>

            {sugarError && (
              <div
                role="alert"
                className="text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-2xl px-3 py-2"
              >
                {sugarError}
              </div>
            )}

            <div className="flex items-center gap-2">
              <input
                type="datetime-local"
                value={sugarTime}
                onChange={(e) => setSugarTime(e.target.value)}
                className="flex-1 min-w-0 px-3 py-2 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200"
              />
              <button
                type="submit"
                disabled={sugarSaving}
                className="px-4 py-2 rounded-2xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shrink-0"
              >
                {sugarSaving ? 'Saving...' : editingSugar ? 'Update' : 'Save'}
              </button>
            </div>
          </form>

          {sugarLogs.length > 0 && (
            <div className="space-y-2">
              {sugarLogs.map((log) => {
                const confirming = confirmDeleteSugarId === log.id;
                return (
                  <div
                    key={log.id}
                    className="glass-card rounded-2xl px-4 py-2.5 flex items-center justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                          {sugarDisplay(log.valueMgDl, settings.unitSystem)}
                        </span>
                        <span className="text-[0.625rem] font-semibold px-2 py-0.5 rounded-full bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 capitalize">
                          {log.context.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-[0.6875rem] text-slate-400">{formatDateTime(log.recordedAt)}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEditSugar(log)}
                        aria-label="Edit sugar"
                        className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      {confirming ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDeleteSugar(log)}
                            className="px-2 py-1 rounded-xl bg-rose-600 text-white text-[0.6875rem] font-semibold"
                          >
                            Delete?
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteSugarId(null)}
                            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700"
                            aria-label="Cancel delete"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleDeleteSugar(log)}
                          aria-label="Delete sugar"
                          className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
