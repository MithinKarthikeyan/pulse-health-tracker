import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Check,
  Download,
  KeyRound,
  LogOut,
  Moon,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { usePulse } from '../context/PulseContext';
import {
  calcBmi,
  cmToDisplay,
  displayToCm,
  displayToMl,
  friendlyAuthError,
  kgToDisplay,
  lengthUnitLabel,
  mlToDisplay,
  waterUnitLabel,
  weightUnitLabel,
} from '../lib/utils';
import { DisplaySizeCard } from './ui/DisplaySizeCard';
import type { ThemeMode, UnitSystem } from '../types';

interface MoreViewProps {
  onOpenInstall: () => void;
  onOpenAnalytics: () => void;
}

export const MoreView: React.FC<MoreViewProps> = ({ onOpenInstall, onOpenAnalytics }) => {
  const {
    user,
    settings,
    weightLogs,
    updateSettings,
    resetPassword,
    logout,
    deleteAccountAndAllData,
  } = usePulse();

  const unit = settings.unitSystem;
  const wUnitLabel = waterUnitLabel(unit);
  const lUnitLabel = lengthUnitLabel(unit);
  const bodyWeightUnit = weightUnitLabel(unit);

  const [displayNameInput, setDisplayNameInput] = useState(
    settings.displayName || user?.displayName || ''
  );
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);

  const [stepGoalInput, setStepGoalInput] = useState(String(settings.stepGoal || 8000));
  const [calGoalInput, setCalGoalInput] = useState(String(settings.calorieGoal || 2000));
  const [proteinGoalInput, setProteinGoalInput] = useState(String(settings.proteinGoalG || 120));
  const [carbsGoalInput, setCarbsGoalInput] = useState(String(settings.carbsGoalG || 220));
  const [fatGoalInput, setFatGoalInput] = useState(String(settings.fatGoalG || 65));
  const [waterGoalInput, setWaterGoalInput] = useState(
    String(mlToDisplay(settings.waterGoalMl || 2500, unit))
  );
  const [sleepGoalHoursInput, setSleepGoalHoursInput] = useState(
    String(Math.round(((settings.sleepGoalMin || 480) / 60) * 10) / 10)
  );
  const [heightInput, setHeightInput] = useState(
    settings.heightCm ? String(cmToDisplay(settings.heightCm, unit)) : ''
  );
  const [goalsSaved, setGoalsSaved] = useState(false);
  const [goalsError, setGoalsError] = useState<string | null>(null);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    setDisplayNameInput(settings.displayName || user?.displayName || '');
    setStepGoalInput(String(settings.stepGoal || 8000));
    setCalGoalInput(String(settings.calorieGoal || 2000));
    setProteinGoalInput(String(settings.proteinGoalG || 120));
    setCarbsGoalInput(String(settings.carbsGoalG || 220));
    setFatGoalInput(String(settings.fatGoalG || 65));
    setWaterGoalInput(String(mlToDisplay(settings.waterGoalMl || 2500, unit)));
    setSleepGoalHoursInput(String(Math.round(((settings.sleepGoalMin || 480) / 60) * 10) / 10));
    setHeightInput(settings.heightCm ? String(cmToDisplay(settings.heightCm, unit)) : '');
  }, [settings, unit, user?.displayName]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileSaving(true);
    try {
      const cleanName = displayNameInput.trim().slice(0, 80);
      await updateSettings({ displayName: cleanName });
      setProfileSaved(true);
      window.setTimeout(() => setProfileSaved(false), 2000);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Could not save profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleSendPasswordReset = async () => {
    if (!user?.email) return;
    setProfileError(null);
    setResetBusy(true);
    try {
      await resetPassword(user.email);
      setResetSent(true);
      window.setTimeout(() => setResetSent(false), 5000);
    } catch (err) {
      setProfileError(friendlyAuthError(err));
    } finally {
      setResetBusy(false);
    }
  };

  const handleReplayTour = () => {
    if (!user) return;
    try {
      localStorage.removeItem(`pulse-tour-${user.uid}`);
    } catch {
      /* ignore */
    }
    window.location.reload();
  };

  const latestWeight = weightLogs[0] || null;
  const currentBmi = latestWeight ? calcBmi(latestWeight.weightKg, settings.heightCm) : null;
  const profileInitials = (
    displayNameInput.trim() ||
    user?.email ||
    'P'
  )
    .slice(0, 2)
    .toUpperCase();

  const handleSaveGoals = async (e: React.FormEvent) => {
    e.preventDefault();
    setGoalsError(null);
    const stepGoal = Math.max(1000, Math.min(100000, Math.round(Number(stepGoalInput) || 8000)));
    const calorieGoal = Math.max(500, Math.min(10000, Math.round(Number(calGoalInput) || 2000)));
    const proteinGoalG = Math.max(10, Math.min(500, Math.round(Number(proteinGoalInput) || 120)));
    const carbsGoalG = Math.max(0, Math.min(1000, Math.round(Number(carbsGoalInput) || 220)));
    const fatGoalG = Math.max(0, Math.min(300, Math.round(Number(fatGoalInput) || 65)));
    const waterGoalMl = Math.max(
      500,
      Math.min(10000, displayToMl(Number(waterGoalInput) || 2500, unit))
    );
    const sleepGoalMin = Math.max(
      180,
      Math.min(840, Math.round((Number(sleepGoalHoursInput) || 8) * 60))
    );

    let heightCm: number | undefined;
    if (heightInput.trim()) {
      const rawH = Number(heightInput);
      if (!Number.isFinite(rawH) || rawH <= 0) {
        setGoalsError(`Please enter a valid height in ${lUnitLabel} or leave blank.`);
        return;
      }
      const converted = Math.round(displayToCm(rawH, unit) * 10) / 10;
      if (converted < 80 || converted > 250) {
        setGoalsError(
          unit === 'imperial'
            ? 'Height must be between 31.5 and 98.4 in (e.g. 69 in for 5 ft 9 in).'
            : 'Height must be between 80 and 250 cm.'
        );
        return;
      }
      heightCm = converted;
    }

    try {
      await updateSettings({
        stepGoal,
        calorieGoal,
        proteinGoalG,
        carbsGoalG,
        fatGoalG,
        waterGoalMl,
        sleepGoalMin,
        heightCm,
      });
      setGoalsSaved(true);
      window.setTimeout(() => setGoalsSaved(false), 2000);
    } catch (err) {
      setGoalsError(err instanceof Error ? err.message : 'Could not save goals.');
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleteError(null);
    setDeleteBusy(true);
    try {
      await deleteAccountAndAllData(deletePassword);
      setDeleteModalOpen(false);
    } catch (err) {
      setDeleteError(friendlyAuthError(err));
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Profile & Settings
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Your profile, text size, daily goals & account
        </p>
      </div>

      {/* Profile Settings */}
      <form onSubmit={handleSaveProfile} className="glass-card card-3d rounded-3xl p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-14 h-14 rounded-full orb-3d text-slate-950 font-extrabold text-lg flex items-center justify-center shrink-0">
              {profileInitials}
            </div>
            <div className="min-w-0">
              <p className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                {displayNameInput.trim() || 'Your Profile'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{user?.email}</p>
              <span className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-green-500/15 text-green-600 dark:text-green-400 text-[0.625rem] font-bold">
                <ShieldCheck className="w-3 h-3" />
                Verified account
              </span>
            </div>
          </div>
          {profileSaved && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-600 dark:text-green-400 shrink-0">
              <Check className="w-3.5 h-3.5" /> Saved
            </span>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="pulse-profile-name"
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            <User className="w-3.5 h-3.5 text-green-500" />
            Display Name
          </label>
          <div className="flex gap-2">
            <input
              id="pulse-profile-name"
              type="text"
              maxLength={80}
              placeholder="What should Pulse call you?"
              value={displayNameInput}
              onChange={(e) => setDisplayNameInput(e.target.value)}
              className="flex-1 min-w-0 px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-green-500"
            />
            <button
              type="submit"
              disabled={profileSaving}
              className="px-4 py-2.5 rounded-2xl accent-btn text-xs font-bold shrink-0 disabled:opacity-60"
            >
              {profileSaving ? '...' : 'Save'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-1">
          <div className="rounded-2xl bg-slate-100/80 dark:bg-white/5 px-3 py-2 text-center">
            <p className="text-[0.625rem] uppercase tracking-wider text-slate-400">Height</p>
            <p className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
              {settings.heightCm ? `${cmToDisplay(settings.heightCm, unit)} ${lUnitLabel}` : '—'}
            </p>
          </div>
          <div className="rounded-2xl bg-slate-100/80 dark:bg-white/5 px-3 py-2 text-center">
            <p className="text-[0.625rem] uppercase tracking-wider text-slate-400">Weight</p>
            <p className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
              {latestWeight ? `${kgToDisplay(latestWeight.weightKg, unit)} ${bodyWeightUnit}` : '—'}
            </p>
          </div>
          <div className="rounded-2xl bg-slate-100/80 dark:bg-white/5 px-3 py-2 text-center">
            <p className="text-[0.625rem] uppercase tracking-wider text-slate-400">BMI</p>
            <p className="text-sm font-bold text-green-600 dark:text-green-400 tabular-nums">
              {currentBmi ? currentBmi.bmi.toFixed(1) : '—'}
            </p>
          </div>
        </div>

        {profileError && (
          <p className="text-xs font-medium text-rose-500">{profileError}</p>
        )}
        {resetSent && (
          <p className="text-xs font-medium text-green-500">
            Password reset link sent to {user?.email}.
          </p>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={resetBusy}
            onClick={handleSendPasswordReset}
            className="py-2.5 px-3 rounded-2xl glass-icon-btn text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 active:scale-95 transition"
          >
            <KeyRound className="w-3.5 h-3.5 text-green-500" />
            {resetBusy ? 'Sending...' : 'Reset password'}
          </button>
          <button
            type="button"
            onClick={handleReplayTour}
            className="py-2.5 px-3 rounded-2xl glass-icon-btn text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 active:scale-95 transition"
          >
            <RotateCcw className="w-3.5 h-3.5 text-green-500" />
            Replay tour
          </button>
        </div>
      </form>

      {/* Install App Card */}
      <button
        type="button"
        onClick={onOpenInstall}
        className="w-full accent-btn card-3d rounded-3xl p-4 flex items-center justify-between text-left"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-slate-950/15 flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-extrabold">Install Pulse on Phone</p>
            <p className="text-xs text-slate-900/80 font-medium">
              Simple steps for iPhone Safari & Android Chrome
            </p>
          </div>
        </div>
      </button>

      {/* Preferences */}
      <section className="glass-card rounded-3xl p-4 space-y-4">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Preferences
        </h2>

        <DisplaySizeCard />

        {/* Theme */}
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">Appearance</p>
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800">
            {(['light', 'dark', 'system'] as ThemeMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => updateSettings({ theme: mode })}
                className={`py-2 rounded-xl text-xs font-semibold capitalize flex items-center justify-center gap-1 transition ${
                  settings.theme === mode
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {mode === 'light' && <Sun className="w-3.5 h-3.5" />}
                {mode === 'dark' && <Moon className="w-3.5 h-3.5" />}
                {mode}
              </button>
            ))}
          </div>
        </div>

        {/* Units */}
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">Units</p>
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800">
            {(
              [
                ['metric', 'Metric (kg, cm, ml)'],
                ['imperial', 'Imperial (lb, in, oz)'],
              ] as [UnitSystem, string][]
            ).map(([u, label]) => (
              <button
                key={u}
                type="button"
                onClick={() => updateSettings({ unitSystem: u })}
                className={`py-2 px-2 rounded-xl text-[0.6875rem] font-semibold transition ${
                  settings.unitSystem === u
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Optional Blood Sugar Toggle */}
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div>
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Show Blood Sugar Tracker
            </p>
            <p className="text-[0.6875rem] text-slate-400">
              Optional — off by default to keep Vitals focused on BP
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.showBloodSugar}
            onClick={() => updateSettings({ showBloodSugar: !settings.showBloodSugar })}
            className={`w-12 h-7 rounded-full p-0.5 transition shrink-0 ${
              settings.showBloodSugar ? 'bg-green-500' : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <div
              className={`w-6 h-6 rounded-full bg-white shadow-xs transition-transform ${
                settings.showBloodSugar ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Daily Goals & Body Profile */}
      <form
        onSubmit={handleSaveGoals}
        className="glass-card rounded-3xl p-4 space-y-3.5"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Daily Goals & Body Profile
          </h2>
          {goalsSaved && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <Check className="w-3.5 h-3.5" /> Saved
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">
              Daily Steps
            </label>
            <input
              type="number"
              inputMode="numeric"
              min={1000}
              max={100000}
              value={stepGoalInput}
              onChange={(e) => setStepGoalInput(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold tabular-nums text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">
              Calories (kcal)
            </label>
            <input
              type="number"
              inputMode="numeric"
              min={500}
              max={10000}
              value={calGoalInput}
              onChange={(e) => setCalGoalInput(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold tabular-nums text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">
              Protein (g)
            </label>
            <input
              type="number"
              inputMode="numeric"
              min={10}
              max={500}
              value={proteinGoalInput}
              onChange={(e) => setProteinGoalInput(e.target.value)}
              className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-center tabular-nums text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">
              Carbs (g)
            </label>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={1000}
              value={carbsGoalInput}
              onChange={(e) => setCarbsGoalInput(e.target.value)}
              className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-center tabular-nums text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">
              Fat (g)
            </label>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={300}
              value={fatGoalInput}
              onChange={(e) => setFatGoalInput(e.target.value)}
              className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-center tabular-nums text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">
              Water ({wUnitLabel})
            </label>
            <input
              type="number"
              inputMode="decimal"
              min={1}
              max={10000}
              value={waterGoalInput}
              onChange={(e) => setWaterGoalInput(e.target.value)}
              className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-center tabular-nums text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">
              Sleep (hrs)
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="0.5"
              min={3}
              max={14}
              value={sleepGoalHoursInput}
              onChange={(e) => setSleepGoalHoursInput(e.target.value)}
              className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-center tabular-nums text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">
              Height ({lUnitLabel})
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              placeholder="for BMI"
              value={heightInput}
              onChange={(e) => setHeightInput(e.target.value)}
              className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-center tabular-nums text-slate-900 dark:text-white"
            />
          </div>
        </div>

        {goalsError && (
          <div
            role="alert"
            className="text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-2xl px-3 py-2"
          >
            {goalsError}
          </div>
        )}

        <button
          type="submit"
          className="w-full py-3 rounded-2xl accent-btn text-xs font-bold"
        >
          Save Goals & Height
        </button>
      </form>

      {/* Trends & Data Export */}
      <section className="glass-card card-3d rounded-3xl p-4 space-y-3">
        <div className="flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-green-500" />
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Trends & Data Export
          </h2>
        </div>
        <button
          type="button"
          onClick={onOpenAnalytics}
          className="w-full grid grid-cols-2 gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
        >
          <div className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-2xl bg-green-50 dark:bg-green-950/50 text-green-700 dark:text-green-300">
            <BarChart3 className="w-3.5 h-3.5 shrink-0" /> 7D / 30D / 90D
          </div>
          <div className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300">
            <Download className="w-3.5 h-3.5 shrink-0" /> CSV & JSON
          </div>
        </button>
      </section>

      {/* Account */}
      <section className="glass-card rounded-3xl p-4 space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Account
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
          Signed in as <strong className="text-slate-900 dark:text-white">{user?.email}</strong>
        </p>

        <div className="grid grid-cols-1 gap-2 pt-1">
          <button
            type="button"
            onClick={() => logout()}
            className="w-full py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold flex items-center justify-center gap-2 transition"
          >
            <LogOut className="w-4 h-4" />
            Log Out
          </button>

          <button
            type="button"
            onClick={() => {
              setDeletePassword('');
              setDeleteError(null);
              setDeleteModalOpen(true);
            }}
            className="w-full py-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/70 text-rose-600 dark:text-rose-400 border border-rose-200/70 dark:border-rose-900/50 text-xs font-semibold flex items-center justify-center gap-2 transition"
          >
            <Trash2 className="w-4 h-4" />
            Delete Account & All Data
          </button>
        </div>
      </section>

      {/* Delete Account Confirmation Modal */}
      {deleteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm glass-card rounded-3xl shadow-xl p-5 pb-safe">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
                <AlertTriangle className="w-5 h-5" />
                <h2 className="text-base font-bold">Delete Account?</h2>
              </div>
              <button
                type="button"
                onClick={() => setDeleteModalOpen(false)}
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 mb-4">
              This permanently deletes your account and every medication, BP, gym, activity, food, water, sleep, weight, and mood record. Enter your password to confirm.
            </p>
            <form onSubmit={handleDeleteAccount} className="space-y-3">
              <input
                type="password"
                required
                placeholder="Confirm your password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
              />
              {deleteError && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{deleteError}</p>
              )}
              <button
                type="submit"
                disabled={deleteBusy}
                className="w-full py-3 rounded-2xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-semibold"
              >
                {deleteBusy ? 'Deleting...' : 'Permanently Delete Everything'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
