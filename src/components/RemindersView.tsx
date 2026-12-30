import React, { useEffect, useState } from 'react';
import {
  Bell,
  BellRing,
  Calendar,
  Check,
  Download,
  Droplets,
  HeartPulse,
  Pill,
  Plus,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { usePulse } from '../context/PulseContext';
import {
  buildPulseIcsContent,
  DEFAULT_REMINDER_TIMES,
  downloadIcsFile,
  sendBrowserNotification,
  type IcsCategory,
} from '../lib/reminders';

export const RemindersView: React.FC = () => {
  const { settings, medItems, updateSettings } = usePulse();

  const [morningTime, setMorningTime] = useState(
    settings.morningMedTime || DEFAULT_REMINDER_TIMES.morningMedTime
  );
  const [afternoonTime, setAfternoonTime] = useState(
    settings.afternoonMedTime || DEFAULT_REMINDER_TIMES.afternoonMedTime
  );
  const [nightTime, setNightTime] = useState(
    settings.nightMedTime || DEFAULT_REMINDER_TIMES.nightMedTime
  );
  const [bpTime, setBpTime] = useState(
    settings.bpReminderTime || DEFAULT_REMINDER_TIMES.bpReminderTime
  );
  const [waterTimes, setWaterTimes] = useState<string[]>(
    settings.waterReminderTimes && settings.waterReminderTimes.length > 0
      ? settings.waterReminderTimes
      : DEFAULT_REMINDER_TIMES.waterReminderTimes
  );

  useEffect(() => {
    setMorningTime(settings.morningMedTime || DEFAULT_REMINDER_TIMES.morningMedTime);
    setAfternoonTime(settings.afternoonMedTime || DEFAULT_REMINDER_TIMES.afternoonMedTime);
    setNightTime(settings.nightMedTime || DEFAULT_REMINDER_TIMES.nightMedTime);
    setBpTime(settings.bpReminderTime || DEFAULT_REMINDER_TIMES.bpReminderTime);
    setWaterTimes(
      settings.waterReminderTimes && settings.waterReminderTimes.length > 0
        ? settings.waterReminderTimes
        : DEFAULT_REMINDER_TIMES.waterReminderTimes
    );
  }, [
    settings.morningMedTime,
    settings.afternoonMedTime,
    settings.nightMedTime,
    settings.bpReminderTime,
    settings.waterReminderTimes,
  ]);

  const [permission, setPermission] = useState<string>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const showToast = (msg: string) => {
    setErrorMsg(null);
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2800);
  };

  const handleToggleBrowserAlerts = async () => {
    setErrorMsg(null);
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showToast('Browser notifications are not supported on this browser. Use Calendar (.ics) export below!');
      return;
    }

    try {
      if (!settings.remindersEnabled) {
        let perm = Notification.permission;
        if (perm === 'default') {
          perm = await Notification.requestPermission();
          setPermission(perm);
        }
        if (perm !== 'granted') {
          showToast('Notification permission was blocked. Enable it in browser settings, or use Calendar (.ics) below.');
          return;
        }
        await updateSettings({ remindersEnabled: true });
        showToast('Browser reminders enabled while Pulse is open!');
      } else {
        await updateSettings({ remindersEnabled: false });
        showToast('Browser reminders paused.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update reminder setting.');
    }
  };

  const handleTestNotification = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showToast('Notifications are not supported in this browser.');
      return;
    }
    let perm = Notification.permission;
    if (perm === 'default') {
      perm = await Notification.requestPermission();
      setPermission(perm);
    }
    if (perm !== 'granted') {
      showToast('Please allow notifications first.');
      return;
    }
    const ok = await sendBrowserNotification(
      'Pulse Reminder Test',
      'Browser alerts are working! You will get reminders while Pulse is open.'
    );
    showToast(ok ? 'Test notification sent!' : 'Could not display notification on this device.');
  };

  const handleSaveTimes = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const cleanedWater = Array.from(
      new Set(waterTimes.map((t) => t.trim()).filter((t) => /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(t)))
    ).slice(0, 8);

    setSaving(true);
    try {
      await updateSettings({
        morningMedTime: morningTime,
        afternoonMedTime: afternoonTime,
        nightMedTime: nightTime,
        bpReminderTime: bpTime,
        waterReminderTimes: cleanedWater.length > 0 ? cleanedWater : DEFAULT_REMINDER_TIMES.waterReminderTimes,
      });
      showToast('Reminder times saved!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save reminder schedule.');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadIcs = (categories: IcsCategory[], filename: string, label: string) => {
    const mergedSettings = {
      ...settings,
      morningMedTime: morningTime,
      afternoonMedTime: afternoonTime,
      nightMedTime: nightTime,
      bpReminderTime: bpTime,
      waterReminderTimes: waterTimes,
    };
    const content = buildPulseIcsContent(medItems, mergedSettings, categories);
    downloadIcsFile(filename, content);
    showToast(`Downloaded ${label} (.ics) — tap the file to add to Calendar!`);
  };

  const activeMedsCount = medItems.filter((m) => m.active).length;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
          <Bell className="w-6 h-6 text-rose-500" />
          Reminders & Alerts
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Free Calendar (.ics) repeating alerts + browser notifications
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 text-xs font-medium"
        >
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)} className="font-bold shrink-0">
            Dismiss
          </button>
        </div>
      )}

      {toast && (
        <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
          <Check className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* 1. Calendar (.ics) Export for iPhone & Android */}
      <section className="glass-card rounded-3xl p-4 space-y-3.5 shadow-2xs">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Calendar Reminders (.ics)
            </h2>
            <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
              Daily repeating phone alerts that fire even when Pulse is closed
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            handleDownloadIcs(['meds', 'bp', 'water'], 'pulse-all-reminders.ics', 'All Reminders')
          }
          className="w-full py-3 rounded-2xl bg-rose-600 hover:bg-rose-700 active:scale-[0.99] text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-xs transition"
        >
          <Download className="w-4 h-4" />
          Download All Reminders (.ics)
        </button>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() =>
              handleDownloadIcs(['meds'], 'pulse-meds-reminders.ics', 'Tablets & Supplements')
            }
            className="p-2.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-[0.6875rem] font-semibold flex flex-col items-center gap-1"
          >
            <Pill className="w-4 h-4" />
            <span>Meds ({activeMedsCount})</span>
          </button>
          <button
            type="button"
            onClick={() => handleDownloadIcs(['bp'], 'pulse-bp-reminder.ics', 'BP Reminder')}
            className="p-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-[0.6875rem] font-semibold flex flex-col items-center gap-1"
          >
            <HeartPulse className="w-4 h-4" />
            <span>BP Check</span>
          </button>
          <button
            type="button"
            onClick={() =>
              handleDownloadIcs(['water'], 'pulse-water-reminders.ics', 'Water Reminders')
            }
            className="p-2.5 rounded-2xl bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 text-[0.6875rem] font-semibold flex flex-col items-center gap-1"
          >
            <Droplets className="w-4 h-4" />
            <span>Water ({waterTimes.length})</span>
          </button>
        </div>

        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 text-[0.6875rem] text-slate-600 dark:text-slate-300 space-y-1">
          <p className="font-semibold flex items-center gap-1.5 text-slate-800 dark:text-slate-100">
            <Smartphone className="w-3.5 h-3.5 text-rose-500" />
            How to import on your phone:
          </p>
          <p>
            <strong>iPhone:</strong> Tap the downloaded <code>.ics</code> file in Safari → tap <strong>Add All</strong> to add repeating alerts to Apple Calendar.
          </p>
          <p>
            <strong>Android:</strong> Tap the downloaded <code>.ics</code> file in Chrome → open with <strong>Google Calendar</strong> → tap <strong>Save</strong>.
          </p>
        </div>
      </section>

      {/* 2. Browser Notifications (while app is open) */}
      <section className="glass-card rounded-3xl p-4 space-y-3 shadow-2xs">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Browser Notifications
              </h2>
              <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
                Alerts while Pulse is open · Status:{' '}
                <span className="font-semibold capitalize">{permission}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={!!settings.remindersEnabled}
            onClick={handleToggleBrowserAlerts}
            className={`w-12 h-7 rounded-full p-0.5 transition shrink-0 ${
              settings.remindersEnabled ? 'bg-rose-600' : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <div
              className={`w-6 h-6 rounded-full bg-white shadow-xs transition-transform ${
                settings.remindersEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <button
          type="button"
          onClick={handleTestNotification}
          className="w-full py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold transition"
        >
          Send Test Notification
        </button>
      </section>

      {/* 3. Customize Reminder Schedule */}
      <form
        onSubmit={handleSaveTimes}
        className="glass-card rounded-3xl p-4 space-y-3.5 shadow-2xs"
      >
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Reminder Times
        </h2>

        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">
              Morning Meds
            </label>
            <input
              type="time"
              value={morningTime}
              onChange={(e) => setMorningTime(e.target.value)}
              className="w-full px-2 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">
              Afternoon Meds
            </label>
            <input
              type="time"
              value={afternoonTime}
              onChange={(e) => setAfternoonTime(e.target.value)}
              className="w-full px-2 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">
              Night Meds
            </label>
            <input
              type="time"
              value={nightTime}
              onChange={(e) => setNightTime(e.target.value)}
              className="w-full px-2 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div>
          <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">
            Daily Blood Pressure Check
          </label>
          <input
            type="time"
            value={bpTime}
            onChange={(e) => setBpTime(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-[0.6875rem] font-medium text-slate-500">
              Water Reminder Times
            </label>
            {waterTimes.length < 6 && (
              <button
                type="button"
                onClick={() => setWaterTimes([...waterTimes, '17:00'])}
                className="text-[0.6875rem] font-semibold text-sky-600 dark:text-sky-400 flex items-center gap-0.5"
              >
                <Plus className="w-3 h-3" /> Add time
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {waterTimes.map((t, idx) => (
              <div key={idx} className="flex items-center gap-1">
                <input
                  type="time"
                  value={t}
                  onChange={(e) => {
                    const next = [...waterTimes];
                    next[idx] = e.target.value;
                    setWaterTimes(next);
                  }}
                  className="flex-1 min-w-0 px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
                />
                {waterTimes.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setWaterTimes(waterTimes.filter((_, i) => i !== idx))}
                    aria-label="Remove time"
                    className="p-1.5 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full py-2.5 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 disabled:opacity-60 transition"
        >
          {saving ? 'Saving...' : 'Save Reminder Schedule'}
        </button>
      </form>
    </div>
  );
};
