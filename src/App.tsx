import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Bell,
  CloudOff,
  Dumbbell,
  HeartPulse,
  Home,
  Moon,
  Pill,
  Plus,
  RefreshCw,
  Settings,
  Sun,
  Utensils,
} from 'lucide-react';
import { PulseProvider, usePulse } from './context/PulseContext';
import { AuthScreen } from './components/AuthScreen';
import { TodayView } from './components/TodayView';
import { MoreDrawer } from './components/MoreDrawer';
import { WelcomeTour } from './components/WelcomeTour';
import { InstallModal } from './components/InstallModal';
import { QuickLogModal } from './components/QuickLogModal';
import {
  DEFAULT_REMINDER_TIMES,
  getCurrentHHMM,
  sendBrowserNotification,
} from './lib/reminders';
import { computeMedStats, getTodayKey, isWaterBehindPace } from './lib/utils';
import type { AppTab, AppView, MedSlot } from './types';

const MedsView = lazy(() =>
  import('./components/MedsView').then((m) => ({ default: m.MedsView }))
);
const VitalsView = lazy(() =>
  import('./components/VitalsView').then((m) => ({ default: m.VitalsView }))
);
const GymView = lazy(() =>
  import('./components/GymView').then((m) => ({ default: m.GymView }))
);
const FoodView = lazy(() =>
  import('./components/FoodView').then((m) => ({ default: m.FoodView }))
);
const WaterView = lazy(() =>
  import('./components/WaterView').then((m) => ({ default: m.WaterView }))
);
const SleepView = lazy(() =>
  import('./components/SleepView').then((m) => ({ default: m.SleepView }))
);
const WeightView = lazy(() =>
  import('./components/WeightView').then((m) => ({ default: m.WeightView }))
);
const MoodView = lazy(() =>
  import('./components/MoodView').then((m) => ({ default: m.MoodView }))
);
const AnalyticsView = lazy(() =>
  import('./components/AnalyticsView').then((m) => ({ default: m.AnalyticsView }))
);
const RemindersView = lazy(() =>
  import('./components/RemindersView').then((m) => ({ default: m.RemindersView }))
);
const AssistantView = lazy(() =>
  import('./components/AssistantView').then((m) => ({ default: m.AssistantView }))
);
const DoctorReportView = lazy(() =>
  import('./components/DoctorReportView').then((m) => ({ default: m.DoctorReportView }))
);
const MoreView = lazy(() =>
  import('./components/MoreView').then((m) => ({ default: m.MoreView }))
);

const DRAWER_VIEWS: AppView[] = [
  'water',
  'sleep',
  'weight',
  'mood',
  'analytics',
  'reminders',
  'assistant',
  'report',
  'settings',
];

const VIEW_TITLES: Record<AppView, string> = {
  today: 'Home',
  meds: 'Meds',
  vitals: 'Vitals',
  gym: 'Gym',
  food: 'Food',
  water: 'Water',
  sleep: 'Sleep',
  weight: 'Weight',
  mood: 'Mood',
  analytics: 'Insights',
  reminders: 'Reminders',
  assistant: 'Assistant',
  report: 'Doctor Report',
  settings: 'Settings',
} as Record<AppView, string>;

/** Date always sits at the very top of every section. */
const DateStrip: React.FC<{ view: AppView }> = ({ view }) => {
  const now = new Date();
  const weekday = now.toLocaleDateString(undefined, { weekday: 'long' });
  const rest = now.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <div className="no-print flex items-end justify-between gap-3 pb-3 mb-1 border-b border-green-500/10">
      <div>
        <p className="text-[0.6875rem] font-bold uppercase tracking-[0.18em] text-green-600 dark:text-green-400">{weekday}</p>
        <p className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">{rest}</p>
      </div>
      <span className="px-3 py-1 rounded-full bg-green-500/10 border border-green-500/20 text-[0.6875rem] font-bold text-green-700 dark:text-green-300">
        {VIEW_TITLES[view] ?? 'Pulse'}
      </span>
    </div>
  );
};

const ViewLoader: React.FC = () => (
  <div className="space-y-3 py-2">
    <div className="h-36 rounded-3xl shimmer" />
    <div className="h-20 rounded-3xl shimmer" />
    <div className="h-20 rounded-3xl shimmer" />
  </div>
);

const PulseShell: React.FC = () => {
  const {
    user,
    authLoading,
    isOnline,
    hasPendingWrites,
    settings,
    updateSettings,
    medItems,
    medLogs,
    waterLogs,
  } = usePulse();

  const [activeView, setActiveViewRaw] = useState<AppView>('today');
  const [moreOpen, setMoreOpen] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);
  const [quickLogOpen, setQuickLogOpen] = useState(false);
  const overlayOpen = moreOpen || installOpen || quickLogOpen;
  const overlayPushed = useRef(false);
  const activeViewRef = useRef<AppView>('today');
  activeViewRef.current = activeView;

  // Phone "back" gesture walks back through sections and closes sheets instead of leaving the app.
  const setActiveView = useCallback((view: AppView) => {
    if (view === activeViewRef.current) return;
    if (overlayPushed.current) {
      overlayPushed.current = false;
      window.history.replaceState({ pulse: true, view }, '');
    } else {
      window.history.pushState({ pulse: true, view }, '');
    }
    activeViewRef.current = view;
    setActiveViewRaw(view);
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    window.history.replaceState({ pulse: true, view: 'today' }, '');
    const onPop = (e: PopStateEvent) => {
      const view = (e.state && e.state.view) || 'today';
      overlayPushed.current = false;
      setMoreOpen(false);
      setInstallOpen(false);
      setQuickLogOpen(false);
      activeViewRef.current = view;
      setActiveViewRaw(view as AppView);
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    if (overlayOpen && !overlayPushed.current) {
      window.history.pushState({ pulse: true, view: activeViewRef.current, overlay: true }, '');
      overlayPushed.current = true;
    } else if (!overlayOpen && overlayPushed.current) {
      overlayPushed.current = false;
      if (window.history.state?.overlay) window.history.back();
    }
  }, [overlayOpen]);

  const tourKey = user ? `pulse-tour-${user.uid}` : null;
  const [tourDismissed, setTourDismissed] = useState(false);
  const showTour =
    !!tourKey && !tourDismissed && typeof localStorage !== 'undefined' && !localStorage.getItem(tourKey);
  const finishTour = () => {
    if (tourKey) localStorage.setItem(tourKey, '1');
    setTourDismissed(true);
  };
  // Dark (black & green) is the default; only an explicit 'light' choice turns it off.
  const isEffectiveDark = settings.theme !== 'light';

  const dueNowCount = useMemo(
    () => computeMedStats(medItems, medLogs).dueNowCount,
    [medItems, medLogs]
  );

  const waterDue = useMemo(() => {
    const todayKey = getTodayKey();
    const totalMl = waterLogs
      .filter((w) => w.dateKey === todayKey)
      .reduce((acc, w) => acc + w.amountMl, 0);
    return isWaterBehindPace(totalMl, settings.waterGoalMl || 2500);
  }, [waterLogs, settings.waterGoalMl]);

  // In-app browser notification scheduler (runs while Pulse is open)
  useEffect(() => {
    if (!user || !settings.remindersEnabled) return;
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;

    const checkSchedule = () => {
      const todayKey = getTodayKey();
      const nowHHMM = getCurrentHHMM();
      const fireOnce = (key: string, title: string, body: string) => {
        const storageKey = `pulse_notif_${todayKey}_${key}`;
        if (sessionStorage.getItem(storageKey)) return;
        sessionStorage.setItem(storageKey, '1');
        void sendBrowserNotification(title, body);
      };

      const slotTimes: Record<MedSlot, string> = {
        morning: settings.morningMedTime || DEFAULT_REMINDER_TIMES.morningMedTime,
        afternoon: settings.afternoonMedTime || DEFAULT_REMINDER_TIMES.afternoonMedTime,
        night: settings.nightMedTime || DEFAULT_REMINDER_TIMES.nightMedTime,
      };

      const activeMeds = medItems.filter((m) => m.active);
      (['morning', 'afternoon', 'night'] as MedSlot[]).forEach((slot) => {
        if (nowHHMM === slotTimes[slot]) {
          const pending = activeMeds.filter(
            (m) =>
              m.slots.includes(slot) &&
              !medLogs.some((l) => l.dateKey === todayKey && l.medItemId === m.id && l.slot === slot)
          );
          if (pending.length > 0) {
            fireOnce(
              `med_${slot}`,
              `Pulse: ${slot[0].toUpperCase() + slot.slice(1)} Meds & Supplements`,
              `Due now: ${pending.map((m) => m.name).join(', ')}`
            );
          }
        }
      });

      const bpTime = settings.bpReminderTime || DEFAULT_REMINDER_TIMES.bpReminderTime;
      if (nowHHMM === bpTime) {
        fireOnce('bp', 'Pulse: Blood Pressure Check', 'Time to log your Systolic, Diastolic & Pulse.');
      }

      const waterTimes =
        settings.waterReminderTimes && settings.waterReminderTimes.length > 0
          ? settings.waterReminderTimes
          : DEFAULT_REMINDER_TIMES.waterReminderTimes;
      if (waterTimes.includes(nowHHMM)) {
        fireOnce(
          `water_${nowHHMM}`,
          'Pulse: Hydration Reminder',
          'Drink a glass of water and tap +250ml in Pulse.'
        );
      }
    };

    checkSchedule();
    const id = window.setInterval(checkSchedule, 30000);
    return () => window.clearInterval(id);
  }, [user, settings, medItems, medLogs]);

  if (authLoading) {
    return (
      <div className="min-h-dvh flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-14 h-14 rounded-full orb-3d float-3d flex items-center justify-center">
            <Activity className="w-7 h-7 text-slate-950 stroke-[2.5]" />
          </div>
          <p className="text-xs font-semibold text-green-600 dark:text-green-400">Loading Pulse...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  const toggleQuickTheme = () => {
    const isDarkNow = document.documentElement.classList.contains('dark');
    updateSettings({ theme: isDarkNow ? 'light' : 'dark' });
  };

  const navItems: Array<{ id: AppTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'today', label: 'Home', icon: <Home className="w-6 h-6" /> },
    { id: 'meds', label: 'Meds', icon: <Pill className="w-6 h-6" />, badge: dueNowCount },
    { id: 'vitals', label: 'Vitals', icon: <HeartPulse className="w-6 h-6" /> },
    { id: 'gym', label: 'Gym', icon: <Dumbbell className="w-6 h-6" /> },
    { id: 'food', label: 'Food', icon: <Utensils className="w-6 h-6" /> },
  ];

  const isDrawerView = DRAWER_VIEWS.includes(activeView);
  const avatarInitials = (
    settings.displayName?.trim() ||
    user?.displayName?.trim() ||
    user?.email ||
    'P'
  )
    .slice(0, 1)
    .toUpperCase();

  return (
    <div className="min-h-dvh flex flex-col text-slate-900 dark:text-slate-100">
      {/* Airy Circular Frosted Top Header */}
      <header className="no-print sticky top-0 z-30 pt-safe">
        <div className="max-w-lg mx-auto px-4 pb-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setActiveView('today')}
            aria-label="Go to Home"
            className="flex items-center gap-2.5 group"
          >
            <div className="w-11 h-11 rounded-full orb-3d text-slate-950 font-extrabold text-base flex items-center justify-center ring-2 ring-white/80 dark:ring-green-400/30 group-active:scale-95 transition">
              {avatarInitials}
            </div>
            {activeView !== 'today' && (
              <span className="text-sm font-bold tracking-tight text-slate-800 dark:text-white">
                Pulse
              </span>
            )}
          </button>

          <div className="flex items-center gap-2">
            {!isOnline ? (
              <span
                title="Changes are saved locally and will sync automatically when you reconnect"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-amber-100/90 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 text-[0.6875rem] font-semibold"
              >
                <CloudOff className="w-3 h-3" />
                Saved offline
              </span>
            ) : hasPendingWrites ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-green-500/15 text-green-700 dark:text-green-300 text-[0.6875rem] font-semibold">
                <RefreshCw className="w-3 h-3 animate-spin" />
                Syncing
              </span>
            ) : null}

            <button
              type="button"
              onClick={() => setActiveView('reminders')}
              aria-label="Reminders"
              className="relative w-11 h-11 rounded-full glass-icon-btn flex items-center justify-center text-slate-700 dark:text-slate-200 active:scale-95 transition"
            >
              <Bell className="w-[18px] h-[18px]" />
              {waterDue && (
                <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-amber-500 ring-2 ring-white dark:ring-slate-800" />
              )}
            </button>

            <button
              type="button"
              onClick={toggleQuickTheme}
              aria-label="Toggle theme"
              className="w-11 h-11 rounded-full glass-icon-btn flex items-center justify-center text-slate-700 dark:text-slate-200 active:scale-95 transition"
            >
              {isEffectiveDark ? (
                <Sun className="w-[18px] h-[18px]" />
              ) : (
                <Moon className="w-[18px] h-[18px]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-label="Open more trackers and settings"
              className="w-11 h-11 rounded-full glass-icon-btn flex items-center justify-center text-slate-700 dark:text-slate-200 active:scale-95 transition"
            >
              <Settings className="w-[18px] h-[18px]" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-lg mx-auto px-4 pt-2 pb-28">
        {isDrawerView && (
          <div className="no-print flex items-center justify-between gap-2 mb-3">
            <button
              type="button"
              onClick={() => setActiveView('today')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Home
            </button>
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
            >
              All Trackers
            </button>
          </div>
        )}

        <DateStrip view={activeView} />

        <div key={activeView} className="view-enter">
        {activeView === 'today' ? (
          <TodayView onNavigate={setActiveView} onOpenInstall={() => setInstallOpen(true)} />
        ) : (
          <Suspense fallback={<ViewLoader />}>
            {activeView === 'meds' && <MedsView />}
            {activeView === 'vitals' && (
              <VitalsView onOpenReport={() => setActiveView('report')} />
            )}
            {activeView === 'gym' && <GymView />}
            {activeView === 'food' && <FoodView />}
            {activeView === 'water' && <WaterView />}
            {activeView === 'sleep' && <SleepView />}
            {activeView === 'weight' && <WeightView />}
            {activeView === 'mood' && <MoodView />}
            {activeView === 'analytics' && (
              <AnalyticsView onOpenReport={() => setActiveView('report')} />
            )}
            {activeView === 'reminders' && <RemindersView />}
            {activeView === 'assistant' && <AssistantView />}
            {activeView === 'report' && <DoctorReportView />}
            {activeView === 'settings' && (
              <MoreView
                onOpenInstall={() => setInstallOpen(true)}
                onOpenAnalytics={() => setActiveView('analytics')}
              />
            )}
          </Suspense>
        )}
        </div>
      </main>

      {/* Soft bottom fade + Floating Frosted Pill Dock + Standalone Black '+' Circle */}
      <nav
        aria-label="Primary"
        className="no-print fixed bottom-0 inset-x-0 z-30 pb-safe pointer-events-none"
      >
        <div className="max-w-lg mx-auto px-4 pt-2 pb-1.5 flex items-center justify-center gap-2.5">
          <div className="pointer-events-auto glass-pill rounded-full px-1.5 py-1.5 flex items-center gap-1">
            {navItems.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  aria-label={item.label}
                  className={`relative w-12 h-12 rounded-full flex items-center justify-center transition-all active:scale-95 ${
                    active
                      ? 'bg-green-500 text-slate-950 shadow-[0_0_18px_rgba(34,197,94,0.55)] scale-105'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/70'
                  }`}
                >
                  {item.icon}
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`absolute top-1 right-1 min-w-4 h-4 px-1 rounded-full text-[0.5625rem] font-bold flex items-center justify-center tabular-nums ${
                        active
                          ? 'bg-slate-950 text-green-400'
                          : 'bg-rose-500 text-white'
                      }`}
                    >
                      {item.badge > 9 ? '9+' : item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setQuickLogOpen(true)}
            aria-label="Quick log"
            className="pointer-events-auto w-13 h-13 rounded-full accent-btn glow-pulse flex items-center justify-center active:scale-95 transition shrink-0"
          >
            <Plus className="w-6 h-6 stroke-[2.25]" />
          </button>
        </div>
      </nav>

      <MoreDrawer
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        onSelectView={setActiveView}
        onOpenInstall={() => setInstallOpen(true)}
      />

      {showTour && <WelcomeTour onDone={finishTour} />}

      <InstallModal open={installOpen} onClose={() => setInstallOpen(false)} />

      <QuickLogModal
        open={quickLogOpen}
        onClose={() => setQuickLogOpen(false)}
        onNavigate={setActiveView}
      />
    </div>
  );
};

export const App: React.FC = () => (
  <PulseProvider>
    <PulseShell />
  </PulseProvider>
);

export default App;
