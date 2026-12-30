import React, { useEffect, useState } from 'react';
import { Edit2, Plus, Scale, Trash2, X } from 'lucide-react';
import { usePulse } from '../context/PulseContext';
import { ShowMore } from './ui/Collapsible';
import { WeightInsight } from './SectionInsights';
import {
  calcBmi,
  cmToDisplay,
  displayToCm,
  displayToKg,
  formatDateTime,
  kgToDisplay,
  lengthUnitLabel,
  safeLocalDateTimeToIso,
  toLocalDateTimeInputValue,
  weightUnitLabel,
} from '../lib/utils';
import type { WeightLog } from '../types';

const BMI_TONE: Record<string, string> = {
  sky: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
  emerald: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  amber: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  rose: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
};

export const WeightView: React.FC = () => {
  const { settings, updateSettings, weightLogs, addWeightLog, updateWeightLog, deleteWeightLog } =
    usePulse();

  const unit = settings.unitSystem;
  const wLabel = weightUnitLabel(unit);
  const lLabel = lengthUnitLabel(unit);

  const latest = weightLogs[0] || null;
  const previous = weightLogs[1] || null;
  const latestBmi = latest ? calcBmi(latest.weightKg, settings.heightCm) : null;
  const deltaKg = latest && previous ? latest.weightKg - previous.weightKg : null;

  const [heightInput, setHeightInput] = useState(
    settings.heightCm ? String(cmToDisplay(settings.heightCm, unit)) : ''
  );
  const [heightSaving, setHeightSaving] = useState(false);
  const [heightError, setHeightError] = useState<string | null>(null);

  const [editing, setEditing] = useState<WeightLog | null>(null);
  const [weightVal, setWeightVal] = useState('');
  const [waistVal, setWaistVal] = useState('');
  const [bodyFatVal, setBodyFatVal] = useState('');
  const [recordedTime, setRecordedTime] = useState(toLocalDateTimeInputValue());
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    setHeightInput(settings.heightCm ? String(cmToDisplay(settings.heightCm, unit)) : '');
  }, [settings.heightCm, unit]);

  const handleSaveHeight = async (e: React.FormEvent) => {
    e.preventDefault();
    setHeightError(null);
    const raw = Number(heightInput);
    if (!Number.isFinite(raw) || raw <= 0) {
      setHeightError(`Please enter a valid height in ${lLabel}.`);
      return;
    }
    const cm = Math.round(displayToCm(raw, unit) * 10) / 10;
    if (cm < 80 || cm > 250) {
      setHeightError(
        unit === 'imperial'
          ? 'Height must be between 31.5 and 98.4 in (e.g. 69 in for 5 ft 9 in).'
          : 'Height must be between 80 and 250 cm.'
      );
      return;
    }
    setHeightSaving(true);
    try {
      await updateSettings({ heightCm: cm });
    } catch (err) {
      setHeightError(err instanceof Error ? err.message : 'Could not save height.');
    } finally {
      setHeightSaving(false);
    }
  };

  const resetForm = () => {
    setEditing(null);
    setWeightVal('');
    setWaistVal('');
    setBodyFatVal('');
    setFormError(null);
    setRecordedTime(toLocalDateTimeInputValue());
  };

  const handleSaveWeight = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const rawW = Number(weightVal);
    if (!Number.isFinite(rawW) || rawW <= 0) {
      setFormError('Please enter a valid weight.');
      return;
    }
    const weightKg = displayToKg(rawW, unit);
    if (weightKg < 20 || weightKg > 400) {
      setFormError(
        unit === 'imperial'
          ? 'Weight must be between 44 and 880 lb.'
          : 'Weight must be between 20 and 400 kg.'
      );
      return;
    }

    let waistCm: number | undefined;
    if (waistVal.trim()) {
      const rawWaist = Number(waistVal);
      if (!Number.isFinite(rawWaist) || rawWaist <= 0) {
        setFormError('Please enter a valid waist measurement or leave blank.');
        return;
      }
      const converted = displayToCm(rawWaist, unit);
      if (converted < 30 || converted > 250) {
        setFormError(
          unit === 'imperial'
            ? 'Waist must be between 12 and 98 in.'
            : 'Waist must be between 30 and 250 cm.'
        );
        return;
      }
      waistCm = converted;
    }

    let bodyFatPct: number | undefined;
    if (bodyFatVal.trim()) {
      const rawBf = Number(bodyFatVal);
      if (!Number.isFinite(rawBf) || rawBf < 2 || rawBf > 75) {
        setFormError('Body fat must be between 2% and 75%.');
        return;
      }
      bodyFatPct = Math.round(rawBf * 10) / 10;
    }

    setSaving(true);
    try {
      const payload = {
        weightKg,
        waistCm,
        bodyFatPct,
        recordedAt: safeLocalDateTimeToIso(recordedTime),
      };
      if (editing) {
        await updateWeightLog(editing.id, payload);
      } else {
        await addWeightLog(payload);
      }
      resetForm();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save weigh-in.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteWeight = async (log: WeightLog) => {
    if (confirmDeleteId !== log.id) {
      setConfirmDeleteId(log.id);
      return;
    }
    setFormError(null);
    try {
      await deleteWeightLog(log.id);
      setConfirmDeleteId(null);
      if (editing?.id === log.id) resetForm();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not delete weigh-in.');
    }
  };

  const startEdit = (log: WeightLog) => {
    setFormError(null);
    setEditing(log);
    setWeightVal(String(kgToDisplay(log.weightKg, unit)));
    setWaistVal(log.waistCm ? String(cmToDisplay(log.waistCm, unit)) : '');
    setBodyFatVal(log.bodyFatPct ? String(log.bodyFatPct) : '');
    setRecordedTime(toLocalDateTimeInputValue(log.recordedAt));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Weight & Body
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Weight, BMI, waist & body fat percentage
        </p>
      </div>

      <WeightInsight />

      {/* Hero Summary */}
      <section className="glass-card rounded-3xl p-4 space-y-3 shadow-2xs">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Latest Weight</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {latest ? `${kgToDisplay(latest.weightKg, unit)} ${wLabel}` : 'No log yet'}
              </p>
              {deltaKg !== null && (
                <p className="text-[0.6875rem] text-slate-400 tabular-nums">
                  {deltaKg > 0 ? '+' : ''}
                  {kgToDisplay(deltaKg, unit)} {wLabel} vs previous
                </p>
              )}
            </div>
          </div>

          {latestBmi && (
            <div className="text-right">
              <p className="text-xs text-slate-400">BMI</p>
              <p className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                {latestBmi.bmi}
              </p>
              <span
                className={`inline-block text-[0.625rem] font-semibold px-2 py-0.5 rounded-full mt-0.5 ${
                  BMI_TONE[latestBmi.tone]
                }`}
              >
                {latestBmi.label}
              </span>
            </div>
          )}
        </div>

        {/* Inline prompt to set height if missing */}
        {!settings.heightCm && (
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <form onSubmit={handleSaveHeight} className="flex items-center gap-2">
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                required
                value={heightInput}
                onChange={(e) => setHeightInput(e.target.value)}
                placeholder={`Height (${lLabel}) for BMI`}
                className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              />
              <button
                type="submit"
                disabled={heightSaving}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold shrink-0"
              >
                {heightSaving ? 'Saving...' : 'Set Height'}
              </button>
            </form>
            {heightError && (
              <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                {heightError}
              </p>
            )}
          </div>
        )}
      </section>

      {/* Log / Edit Weigh-in */}
      <form
        onSubmit={handleSaveWeight}
        className="glass-card rounded-3xl p-4 space-y-3"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            {editing ? 'Edit Weigh-In' : 'Log Weigh-In'}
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
            <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">
              Weight ({wLabel})
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              min={unit === 'imperial' ? 44 : 20}
              max={unit === 'imperial' ? 880 : 400}
              required
              placeholder={unit === 'imperial' ? '160' : '72.5'}
              value={weightVal}
              onChange={(e) => setWeightVal(e.target.value)}
              className="w-full px-2.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold text-center tabular-nums text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">
              Waist ({lLabel})
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              min={unit === 'imperial' ? 12 : 30}
              max={unit === 'imperial' ? 98 : 250}
              placeholder="opt."
              value={waistVal}
              onChange={(e) => setWaistVal(e.target.value)}
              className="w-full px-2.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold text-center tabular-nums text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">
              Body Fat %
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              min={2}
              max={75}
              placeholder="opt."
              value={bodyFatVal}
              onChange={(e) => setBodyFatVal(e.target.value)}
              className="w-full px-2.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold text-center tabular-nums text-slate-900 dark:text-white"
            />
          </div>
        </div>

        {formError && (
          <div
            role="alert"
            className="text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-2xl px-3 py-2"
          >
            {formError}
          </div>
        )}

        <div className="flex items-center gap-2">
          <input
            type="datetime-local"
            value={recordedTime}
            onChange={(e) => setRecordedTime(e.target.value)}
            className="flex-1 min-w-0 px-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200"
          />
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1 shrink-0"
          >
            <Plus className="w-4 h-4" />
            {saving ? 'Saving...' : editing ? 'Update' : 'Save'}
          </button>
        </div>
      </form>

      {/* History */}
      <section className="space-y-2">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1">
          History ({weightLogs.length})
        </h2>
        {weightLogs.length === 0 ? (
          <div className="glass-card rounded-3xl p-6 text-center text-xs text-slate-500">
            No weigh-ins logged yet.
          </div>
        ) : (
          <ShowMore limit={5}>{weightLogs.map((log) => {
            const bmi = calcBmi(log.weightKg, settings.heightCm);
            const confirming = confirmDeleteId === log.id;
            return (
              <div
                key={log.id}
                className="glass-card rounded-3xl px-4 py-3 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-base font-bold text-slate-900 dark:text-white tabular-nums">
                      {kgToDisplay(log.weightKg, unit)} {wLabel}
                    </span>
                    {bmi && (
                      <span
                        className={`text-[0.625rem] font-semibold px-2 py-0.5 rounded-full ${
                          BMI_TONE[bmi.tone]
                        }`}
                      >
                        BMI {bmi.bmi}
                      </span>
                    )}
                    {log.waistCm && (
                      <span className="text-[0.6875rem] text-slate-500 tabular-nums">
                        Waist {cmToDisplay(log.waistCm, unit)} {lLabel}
                      </span>
                    )}
                    {log.bodyFatPct && (
                      <span className="text-[0.6875rem] text-slate-500 tabular-nums">
                        {log.bodyFatPct}% BF
                      </span>
                    )}
                  </div>
                  <p className="text-[0.6875rem] text-slate-400 mt-0.5">
                    {formatDateTime(log.recordedAt)}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEdit(log)}
                    aria-label="Edit weight"
                    className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  {confirming ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleDeleteWeight(log)}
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
                      onClick={() => handleDeleteWeight(log)}
                      aria-label="Delete weight"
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
