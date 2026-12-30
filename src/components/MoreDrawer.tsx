import React, { useMemo } from 'react';
import {
  BarChart3,
  Bell,
  Droplets,
  FileText,
  Moon,
  Scale,
  Settings,
  Smartphone,
  Smile,
  Sparkles,
  X,
} from 'lucide-react';
import { usePulse } from '../context/PulseContext';
import {
  calcBmi,
  formatDuration,
  formatWater,
  getTodayKey,
  isWaterBehindPace,
  kgToDisplay,
  MOOD_OPTIONS,
  weightUnitLabel,
} from '../lib/utils';
import type { AppView } from '../types';

interface MoreDrawerProps {
  open: boolean;
  onClose: () => void;
  onSelectView: (view: AppView) => void;
  onOpenInstall: () => void;
}

export const MoreDrawer: React.FC<MoreDrawerProps> = ({
  open,
  onClose,
  onSelectView,
  onOpenInstall,
}) => {
  const { settings, waterLogs, sleepLogs, weightLogs, moodLogs } = usePulse();

  const todayKey = getTodayKey();
  const unit = settings.unitSystem;
  const waterGoalMl = settings.waterGoalMl || 2500;

  const todayWaterMl = useMemo(
    () =>
      waterLogs
        .filter((w) => w.dateKey === todayKey)
        .reduce((acc, w) => acc + w.amountMl, 0),
    [waterLogs, todayKey]
  );
  const waterDue = isWaterBehindPace(todayWaterMl, waterGoalMl);

  if (!open) return null;

  const latestSleep = sleepLogs[0] || null;
  const latestWeight = weightLogs[0] || null;
  const latestBmi = latestWeight ? calcBmi(latestWeight.weightKg, settings.heightCm) : null;
  const latestMood = moodLogs[0] || null;
  const latestMoodOpt = latestMood
    ? MOOD_OPTIONS.find((m) => m.value === latestMood.mood)
    : null;

  const handleNav = (view: AppView) => {
    onSelectView(view);
    onClose();
  };

  const tiles: Array<{
    id: AppView;
    title: string;
    subtitle: string;
    icon: React.ReactNode;
    bg: string;
    dot?: boolean;
  }> = [
    {
      id: 'report',
      title: 'Doctor Summary',
      subtitle: 'Print / Save 30D PDF',
      icon: <FileText className="w-5 h-5 text-rose-600 dark:text-rose-400" />,
      bg: 'bg-rose-50 dark:bg-rose-950/60',
    },
    {
      id: 'assistant',
      title: 'Pulse Assistant',
      subtitle: 'Private Q&A on your logs',
      icon: <Sparkles className="w-5 h-5 text-rose-500" />,
      bg: 'bg-rose-50 dark:bg-rose-950/60',
    },
    {
      id: 'reminders',
      title: 'Reminders (.ics)',
      subtitle: 'Calendar & browser alerts',
      icon: <Bell className="w-5 h-5 text-amber-500" />,
      bg: 'bg-amber-50 dark:bg-amber-950/60',
    },
    {
      id: 'analytics',
      title: 'Trends & Backup',
      subtitle: 'Charts, CSV, JSON restore',
      icon: <BarChart3 className="w-5 h-5 text-rose-500" />,
      bg: 'bg-rose-50 dark:bg-rose-950/60',
    },
    {
      id: 'water',
      title: 'Water',
      subtitle: `${formatWater(todayWaterMl, unit)} today`,
      icon: <Droplets className="w-5 h-5 text-sky-500" />,
      bg: 'bg-sky-50 dark:bg-sky-950/60',
      dot: waterDue,
    },
    {
      id: 'sleep',
      title: 'Sleep',
      subtitle: latestSleep ? formatDuration(latestSleep.durationMin) : 'Log sleep',
      icon: <Moon className="w-5 h-5 text-indigo-500" />,
      bg: 'bg-indigo-50 dark:bg-indigo-950/60',
    },
    {
      id: 'weight',
      title: 'Weight & Body',
      subtitle: latestWeight
        ? `${kgToDisplay(latestWeight.weightKg, unit)} ${weightUnitLabel(unit)}${
            latestBmi ? ` · BMI ${latestBmi.bmi}` : ''
          }`
        : 'Log weigh-in',
      icon: <Scale className="w-5 h-5 text-emerald-500" />,
      bg: 'bg-emerald-50 dark:bg-emerald-950/60',
    },
    {
      id: 'mood',
      title: 'Mood & Symptoms',
      subtitle: latestMoodOpt
        ? `${latestMoodOpt.emoji} ${latestMoodOpt.label}`
        : 'Check in',
      icon: <Smile className="w-5 h-5 text-violet-500" />,
      bg: 'bg-violet-50 dark:bg-violet-950/60',
    },
    {
      id: 'settings',
      title: 'Settings & Account',
      subtitle: 'Goals, units & privacy',
      icon: <Settings className="w-5 h-5 text-slate-600 dark:text-slate-300" />,
      bg: 'bg-slate-100 dark:bg-slate-800',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl border-t border-slate-200 dark:border-slate-800 shadow-2xl p-5 pb-safe space-y-4 max-h-[85dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              More Trackers
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Trends, export, hydration, sleep, body, mood & settings
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="p-2 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {tiles.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => handleNav(t.id)}
              className="relative p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/60 hover:border-rose-300 dark:hover:border-rose-700 text-left transition active:scale-[0.98]"
            >
              {t.dot && (
                <span
                  aria-label="Water reminder due"
                  className="absolute top-3 right-3 w-2.5 h-2.5 rounded-full bg-amber-500"
                />
              )}
              <div className={`w-9 h-9 rounded-2xl ${t.bg} flex items-center justify-center mb-2.5`}>
                {t.icon}
              </div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">{t.title}</p>
              <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                {t.subtitle}
              </p>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenInstall();
          }}
          className="w-full p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200/70 dark:border-rose-900/50 flex items-center gap-3 text-left transition active:scale-[0.99]"
        >
          <div className="w-9 h-9 rounded-2xl bg-rose-100 dark:bg-rose-900/60 flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5 text-rose-600 dark:text-rose-400" />
          </div>
          <div>
            <p className="text-sm font-bold text-rose-700 dark:text-rose-300">Install on Phone</p>
            <p className="text-[0.6875rem] text-rose-600/80 dark:text-rose-400/80">
              Simple steps for iPhone Safari & Android Chrome
            </p>
          </div>
        </button>
      </div>
    </div>
  );
};
