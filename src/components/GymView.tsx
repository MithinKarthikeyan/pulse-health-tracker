import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Check,
  Clock,
  Dumbbell,
  Edit2,
  Footprints,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Timer,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { usePulse } from '../context/PulseContext';
import { ShowMore } from './ui/Collapsible';
import { GymInsight } from './SectionInsights';
import { playRestCompleteAlert, primeTimerAudio } from '../lib/audio';
import {
  displayToKg,
  displayToKm,
  distanceUnitLabel,
  formatDateTime,
  getExerciseHistoryMap,
  getExerciseMaxWeightMap,
  getTodayKey,
  kgToDisplay,
  kmToDisplay,
  weightUnitLabel,
} from '../lib/utils';
import type {
  ActivityLog,
  TemplateExercise,
  WorkoutExerciseLog,
  WorkoutLog,
  WorkoutTemplate,
} from '../types';

type GymSubTab = 'workouts' | 'templates' | 'activity';

interface DraftSet {
  weight: string;
  reps: string;
}

interface DraftExercise {
  name: string;
  sets: DraftSet[];
}

export const GymView: React.FC = () => {
  const {
    settings,
    workoutTemplates,
    workoutLogs,
    activityLogs,
    addWorkoutTemplate,
    updateWorkoutTemplate,
    deleteWorkoutTemplate,
    loadStarterTemplates,
    addWorkoutLog,
    updateWorkoutLog,
    deleteWorkoutLog,
    addActivityLog,
    updateActivityLog,
    deleteActivityLog,
  } = usePulse();

  const unit = settings.unitSystem;
  const wLabel = weightUnitLabel(unit);
  const dLabel = distanceUnitLabel(unit);

  const [subTab, setSubTab] = useState<GymSubTab>('workouts');

  // Background-safe timestamp Rest Timer with Web Audio chime + vibration
  const [restEndAt, setRestEndAt] = useState<number | null>(null);
  const [restRemaining, setRestRemaining] = useState(0);
  const [restJustFinished, setRestJustFinished] = useState(false);

  useEffect(() => {
    if (!restEndAt) return;

    const syncRemaining = () => {
      const rem = Math.max(0, Math.ceil((restEndAt - Date.now()) / 1000));
      setRestRemaining(rem);
      if (rem <= 0) {
        setRestEndAt(null);
        setRestJustFinished(true);
        playRestCompleteAlert();
        window.setTimeout(() => setRestJustFinished(false), 3500);
      }
    };

    syncRemaining();
    const id = window.setInterval(syncRemaining, 250);
    const onVis = () => {
      if (document.visibilityState === 'visible') syncRemaining();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [restEndAt]);

  const startRest = (seconds: number) => {
    primeTimerAudio();
    setRestJustFinished(false);
    setRestRemaining(seconds);
    setRestEndAt(Date.now() + seconds * 1000);
  };

  const resetRest = () => {
    setRestEndAt(null);
    setRestRemaining(0);
    setRestJustFinished(false);
  };

  // Active / Edit Workout Modal
  const [workoutModalOpen, setWorkoutModalOpen] = useState(false);
  const [editingWorkout, setEditingWorkout] = useState<WorkoutLog | null>(null);
  const [workoutName, setWorkoutName] = useState('');
  const [workoutTemplateId, setWorkoutTemplateId] = useState<string | undefined>(undefined);
  const [workoutDuration, setWorkoutDuration] = useState('45');
  const [draftExercises, setDraftExercises] = useState<DraftExercise[]>([]);
  const [workoutSaving, setWorkoutSaving] = useState(false);

  // Template Modal
  const [tplModalOpen, setTplModalOpen] = useState(false);
  const [editingTpl, setEditingTpl] = useState<WorkoutTemplate | null>(null);
  const [tplName, setTplName] = useState('');
  const [tplExercises, setTplExercises] = useState<TemplateExercise[]>([
    { name: '', defaultSets: 3, defaultReps: 10 },
  ]);
  const [tplSaving, setTplSaving] = useState(false);

  // Activity (Manual Steps & Cardio) form
  const [actDate, setActDate] = useState(getTodayKey());
  const [actSteps, setActSteps] = useState('');
  const [actCardioType, setActCardioType] = useState('');
  const [actCardioMin, setActCardioMin] = useState('');
  const [actDistance, setActDistance] = useState('');
  const [editingActivity, setEditingActivity] = useState<ActivityLog | null>(null);
  const [actSaving, setActSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const prMap = useMemo(
    () => getExerciseMaxWeightMap(workoutLogs, editingWorkout?.id),
    [workoutLogs, editingWorkout?.id]
  );

  const historyMap = useMemo(
    () => getExerciseHistoryMap(workoutLogs, editingWorkout?.id),
    [workoutLogs, editingWorkout?.id]
  );

  const startBlankWorkout = () => {
    setActionError(null);
    setEditingWorkout(null);
    setWorkoutTemplateId(undefined);
    setWorkoutName('Gym Session');
    setWorkoutDuration('45');
    setDraftExercises([
      { name: '', sets: [{ weight: '', reps: '10' }] },
    ]);
    setWorkoutModalOpen(true);
  };

  const startFromTemplate = (tpl: WorkoutTemplate) => {
    setActionError(null);
    setEditingWorkout(null);
    setWorkoutTemplateId(tpl.id);
    setWorkoutName(tpl.name);
    setWorkoutDuration('45');
    setDraftExercises(
      tpl.exercises.map((ex) => ({
        name: ex.name,
        sets: Array.from({ length: Math.max(1, Math.min(15, Math.round(ex.defaultSets))) }, () => ({
          weight: '',
          reps: String(Math.round(ex.defaultReps) || 10),
        })),
      }))
    );
    setWorkoutModalOpen(true);
  };

  const startEditWorkout = (log: WorkoutLog) => {
    setActionError(null);
    setEditingWorkout(log);
    setWorkoutTemplateId(log.templateId);
    setWorkoutName(log.name);
    setWorkoutDuration(String(log.durationMin));
    setDraftExercises(
      log.exercises.map((ex) => ({
        name: ex.name,
        sets: ex.sets.map((s) => ({
          weight: String(kgToDisplay(s.weightKg, unit)),
          reps: String(s.reps),
        })),
      }))
    );
    setWorkoutModalOpen(true);
  };

  const handleSaveWorkout = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    const cleaned: WorkoutExerciseLog[] = [];
    let totalVolumeKg = 0;

    for (const ex of draftExercises.slice(0, 20)) {
      const exName = ex.name.trim().slice(0, 80);
      if (!exName) continue;
      const priorMax = prMap.get(exName.toLowerCase()) ?? 0;
      let sessionBest = priorMax;

      const sets = ex.sets
        .slice(0, 15)
        .map((s) => {
          const wDisplay = Math.max(0, Number(s.weight) || 0);
          const reps = Math.max(0, Math.min(500, Math.round(Number(s.reps) || 0)));
          const weightKg = Math.max(0, Math.min(1000, displayToKg(wDisplay, unit)));
          if (reps === 0 && weightKg === 0) return null;
          totalVolumeKg += weightKg * reps;
          const isPr = weightKg > 0 && priorMax > 0 && weightKg > sessionBest;
          if (weightKg > sessionBest) sessionBest = weightKg;
          return { weightKg, reps, isPr };
        })
        .filter((s): s is NonNullable<typeof s> => s !== null);

      if (sets.length > 0) {
        cleaned.push({ name: exName, sets });
      }
    }

    if (cleaned.length === 0) {
      setActionError('Add at least one exercise with a weight or rep count.');
      return;
    }

    setWorkoutSaving(true);
    try {
      const payload = {
        name: (workoutName.trim() || 'Gym Session').slice(0, 80),
        ...(workoutTemplateId ? { templateId: workoutTemplateId } : {}),
        durationMin: Math.max(1, Math.min(300, Math.round(Number(workoutDuration) || 30))),
        exercises: cleaned,
        totalVolumeKg: Math.max(0, Math.min(500000, Math.round(totalVolumeKg * 10) / 10)),
        recordedAt: editingWorkout?.recordedAt || new Date().toISOString(),
      };
      if (editingWorkout) {
        await updateWorkoutLog(editingWorkout.id, payload);
      } else {
        await addWorkoutLog(payload);
      }
      setWorkoutModalOpen(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not save workout.');
    } finally {
      setWorkoutSaving(false);
    }
  };

  // Template CRUD
  const openAddTemplate = () => {
    setActionError(null);
    setEditingTpl(null);
    setTplName('');
    setTplExercises([{ name: '', defaultSets: 3, defaultReps: 10 }]);
    setTplModalOpen(true);
  };

  const openEditTemplate = (tpl: WorkoutTemplate) => {
    setActionError(null);
    setEditingTpl(tpl);
    setTplName(tpl.name);
    setTplExercises(
      tpl.exercises.length
        ? tpl.exercises.map((x) => ({ ...x }))
        : [{ name: '', defaultSets: 3, defaultReps: 10 }]
    );
    setTplModalOpen(true);
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    const cleaned = tplExercises
      .slice(0, 20)
      .map((ex) => ({
        name: ex.name.trim().slice(0, 80),
        defaultSets: Math.max(1, Math.min(20, Math.round(Number(ex.defaultSets) || 3))),
        defaultReps: Math.max(1, Math.min(200, Math.round(Number(ex.defaultReps) || 10))),
      }))
      .filter((ex) => ex.name.length > 0);
    const safeTplName = tplName.trim().slice(0, 80);
    if (!safeTplName || cleaned.length === 0) {
      setActionError('Enter a template name and at least one exercise.');
      return;
    }

    setTplSaving(true);
    try {
      if (editingTpl) {
        await updateWorkoutTemplate(editingTpl.id, { name: safeTplName, exercises: cleaned });
      } else {
        await addWorkoutTemplate({ name: safeTplName, exercises: cleaned });
      }
      setTplModalOpen(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not save template.');
    } finally {
      setTplSaving(false);
    }
  };

  const handleDeleteWorkout = async (id: string) => {
    const key = `wk:${id}`;
    if (confirmDeleteId !== key) {
      setConfirmDeleteId(key);
      return;
    }
    setActionError(null);
    try {
      await deleteWorkoutLog(id);
      setConfirmDeleteId(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not delete workout.');
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    const key = `tpl:${id}`;
    if (confirmDeleteId !== key) {
      setConfirmDeleteId(key);
      return;
    }
    setActionError(null);
    try {
      await deleteWorkoutTemplate(id);
      setConfirmDeleteId(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not delete template.');
    }
  };

  const handleDeleteActivity = async (id: string) => {
    const key = `act:${id}`;
    if (confirmDeleteId !== key) {
      setConfirmDeleteId(key);
      return;
    }
    setActionError(null);
    try {
      await deleteActivityLog(id);
      setConfirmDeleteId(null);
      if (editingActivity?.id === id) resetActivityForm();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not delete activity entry.');
    }
  };

  // Activity CRUD
  const resetActivityForm = () => {
    setEditingActivity(null);
    setActDate(getTodayKey());
    setActSteps('');
    setActCardioType('');
    setActCardioMin('');
    setActDistance('');
  };

  const handleSaveActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    const steps = Math.max(0, Math.min(200000, Math.round(Number(actSteps) || 0)));
    const cardioMinutes = Math.max(0, Math.min(600, Math.round(Number(actCardioMin) || 0)));
    const distRaw = Number(actDistance) || 0;
    const distanceKm =
      distRaw > 0 ? Math.max(0, Math.min(500, displayToKm(distRaw, unit))) : undefined;
    if (steps === 0 && cardioMinutes === 0) {
      setActionError('Enter steps or cardio minutes to log activity.');
      return;
    }

    setActSaving(true);
    try {
      const payload = {
        dateKey: actDate || getTodayKey(),
        steps,
        ...(actCardioType.trim() ? { cardioType: actCardioType.trim().slice(0, 50) } : {}),
        cardioMinutes,
        ...(distanceKm !== undefined ? { distanceKm } : {}),
        recordedAt: editingActivity?.recordedAt || new Date().toISOString(),
      };
      if (editingActivity) {
        await updateActivityLog(editingActivity.id, payload);
      } else {
        await addActivityLog(payload);
      }
      resetActivityForm();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not save activity entry.');
    } finally {
      setActSaving(false);
    }
  };

  const startEditActivity = (log: ActivityLog) => {
    setActionError(null);
    setEditingActivity(log);
    setActDate(log.dateKey);
    setActSteps(log.steps ? String(log.steps) : '');
    setActCardioType(log.cardioType || '');
    setActCardioMin(log.cardioMinutes ? String(log.cardioMinutes) : '');
    setActDistance(log.distanceKm ? String(kmToDisplay(log.distanceKm, unit)) : '');
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Gym & Activity
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Workouts, templates, rest timer & manual steps
          </p>
        </div>
        {subTab === 'workouts' && (
          <button
            type="button"
            onClick={startBlankWorkout}
            className="px-3.5 py-2 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs active:scale-95 transition"
          >
            <Plus className="w-4 h-4" />
            Log
          </button>
        )}
        {subTab === 'templates' && (
          <button
            type="button"
            onClick={openAddTemplate}
            className="px-3.5 py-2 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs active:scale-95 transition"
          >
            <Plus className="w-4 h-4" />
            New Split
          </button>
        )}
      </div>

      <GymInsight />

      {actionError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-2xl px-3.5 py-2.5"
        >
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-rose-500 font-bold shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Sub-tabs */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-800/80">
        {(
          [
            ['workouts', 'Workouts'],
            ['templates', 'Templates'],
            ['activity', 'Steps & Cardio'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`py-2 rounded-xl text-xs font-semibold transition ${
              subTab === id
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Rest Timer Bar (always handy on Workouts tab) */}
      {subTab === 'workouts' && (
        <div
          className={`bg-white dark:bg-slate-900 rounded-3xl border p-3.5 flex items-center justify-between gap-2 flex-wrap transition ${
            restJustFinished
              ? 'border-emerald-400 dark:border-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/20'
              : 'border-slate-200/80 dark:border-slate-800'
          }`}
        >
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-2xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              {restJustFinished ? <Volume2 className="w-4 h-4 text-emerald-500" /> : <Timer className="w-4 h-4" />}
            </div>
            <div>
              <p className="text-[0.6875rem] font-medium text-slate-500 dark:text-slate-400">
                {restJustFinished ? 'Rest Complete!' : 'Rest Timer (Chime + Vibrate)'}
              </p>
              <p className="text-base font-bold tabular-nums text-slate-900 dark:text-white">
                {formatTimer(restRemaining)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {[30, 60, 90, 120].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => startRest(sec)}
                className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-sky-50 dark:hover:bg-sky-950/50 text-xs font-semibold text-slate-700 dark:text-slate-200 tabular-nums"
              >
                {sec}s
              </button>
            ))}
            {restRemaining > 0 && (
              <button
                type="button"
                onClick={resetRest}
                aria-label="Reset timer"
                className="p-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* WORKOUTS TAB */}
      {subTab === 'workouts' && (
        <div className="space-y-4">
          {/* Quick Start from Templates */}
          {workoutTemplates.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1">
                Quick Start Template
              </h2>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {workoutTemplates.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => startFromTemplate(tpl)}
                    className="shrink-0 px-3.5 py-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-sky-400 flex items-center gap-2 text-left transition"
                  >
                    <Play className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 fill-current" />
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">{tpl.name}</p>
                      <p className="text-[0.625rem] text-slate-400">{tpl.exercises.length} exercises</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Recent Workouts */}
          <section className="space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1">
              Workout History ({workoutLogs.length})
            </h2>

            {workoutLogs.length === 0 ? (
              <div className="glass-card rounded-3xl p-7 text-center">
                <div className="w-12 h-12 rounded-2xl bg-sky-50 dark:bg-sky-950/60 text-sky-500 mx-auto flex items-center justify-center mb-3">
                  <Dumbbell className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  No workouts logged yet
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Start a blank workout or load starter Push / Pull / Legs templates.
                </p>
                <div className="flex items-center justify-center gap-2 mt-4 flex-wrap">
                  <button
                    type="button"
                    onClick={startBlankWorkout}
                    className="px-4 py-2 rounded-2xl bg-sky-600 text-white text-xs font-semibold"
                  >
                    + Start Workout
                  </button>
                  {workoutTemplates.length === 0 && (
                    <button
                      type="button"
                      onClick={() => loadStarterTemplates()}
                      className="px-4 py-2 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold"
                    >
                      Load Push/Pull/Legs
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <ShowMore limit={5}>{workoutLogs.map((log) => {
                  const prCount = log.exercises.reduce(
                    (acc, ex) => acc + ex.sets.filter((s) => s.isPr).length,
                    0
                  );
                  const confirming = confirmDeleteId === `wk:${log.id}`;
                  return (
                    <div
                      key={log.id}
                      className="glass-card rounded-3xl p-4 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                              {log.name}
                            </h3>
                            {prCount > 0 && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-[0.625rem] font-bold">
                                <Award className="w-3 h-3" />
                                {prCount} PR
                              </span>
                            )}
                          </div>
                          <p className="text-[0.6875rem] text-slate-400 dark:text-slate-500 mt-0.5 flex items-center gap-2">
                            <span>{formatDateTime(log.recordedAt)}</span>
                            <span>·</span>
                            <span className="inline-flex items-center gap-0.5">
                              <Clock className="w-3 h-3" /> {log.durationMin}m
                            </span>
                            <span>·</span>
                            <span className="tabular-nums">
                              {kgToDisplay(log.totalVolumeKg, unit).toLocaleString()} {wLabel}
                            </span>
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEditWorkout(log)}
                            aria-label="Edit workout"
                            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          {confirming ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleDeleteWorkout(log.id)}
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
                              onClick={() => handleDeleteWorkout(log.id)}
                              aria-label="Delete workout"
                              className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1.5 pt-1 border-t border-slate-100 dark:border-slate-800/80">
                        {log.exercises.map((ex, i) => (
                          <div key={i} className="flex items-baseline justify-between gap-2 text-xs">
                            <span className="font-medium text-slate-700 dark:text-slate-200 truncate">
                              {ex.name}
                            </span>
                            <span className="text-[0.6875rem] text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                              {ex.sets
                                .map((s) => `${kgToDisplay(s.weightKg, unit)}${wLabel}×${s.reps}`)
                                .join(', ')}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}</ShowMore>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TEMPLATES TAB */}
      {subTab === 'templates' && (
        <div className="space-y-3">
          {workoutTemplates.length === 0 ? (
            <div className="glass-card rounded-3xl p-7 text-center">
              <Sparkles className="w-8 h-8 text-sky-500 mx-auto mb-2" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Reusable Workout Splits
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Save your Push, Pull, Legs or custom routines for 1-tap gym logging.
              </p>
              <div className="flex items-center justify-center gap-2 mt-4 flex-wrap">
                <button
                  type="button"
                  onClick={() => loadStarterTemplates()}
                  className="px-4 py-2 rounded-2xl bg-sky-600 text-white text-xs font-semibold"
                >
                  Load Push / Pull / Legs
                </button>
                <button
                  type="button"
                  onClick={openAddTemplate}
                  className="px-4 py-2 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold"
                >
                  Create Custom
                </button>
              </div>
            </div>
          ) : (
            workoutTemplates.map((tpl) => {
              const confirming = confirmDeleteId === `tpl:${tpl.id}`;
              return (
                <div
                  key={tpl.id}
                  className="glass-card rounded-3xl p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">{tpl.name}</h3>
                      <p className="text-[0.6875rem] text-slate-400">
                        {tpl.exercises.length} exercises
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startFromTemplate(tpl)}
                        className="px-3 py-1.5 rounded-xl bg-sky-600 text-white text-xs font-semibold flex items-center gap-1"
                      >
                        <Play className="w-3 h-3 fill-current" /> Start
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditTemplate(tpl)}
                        aria-label="Edit template"
                        className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      {confirming ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDeleteTemplate(tpl.id)}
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
                          onClick={() => handleDeleteTemplate(tpl.id)}
                          aria-label="Delete template"
                          className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {tpl.exercises.map((ex, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-xl bg-slate-50 dark:bg-slate-800 text-[0.6875rem] text-slate-600 dark:text-slate-300"
                      >
                        {ex.name} ({ex.defaultSets}×{ex.defaultReps})
                      </span>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* MANUAL STEPS & CARDIO TAB */}
      {subTab === 'activity' && (
        <div className="space-y-4">
          <form
            onSubmit={handleSaveActivity}
            className="glass-card rounded-3xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <Footprints className="w-4 h-4" />
                </div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  {editingActivity ? 'Edit Activity' : 'Log Steps & Cardio'}
                </h2>
              </div>
              {editingActivity && (
                <button
                  type="button"
                  onClick={resetActivityForm}
                  className="text-xs text-slate-500 flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" /> Cancel
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">Date</label>
                <input
                  type="date"
                  value={actDate}
                  max={getTodayKey()}
                  onChange={(e) => setActDate(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">
                  Manual Steps
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={200000}
                  placeholder="e.g. 8500"
                  value={actSteps}
                  onChange={(e) => setActSteps(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold tabular-nums text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-1">
                <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">
                  Cardio (opt.)
                </label>
                <input
                  type="text"
                  maxLength={50}
                  placeholder="Walk / Run"
                  value={actCardioType}
                  onChange={(e) => setActCardioType(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">
                  Minutes
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={600}
                  placeholder="30"
                  value={actCardioMin}
                  onChange={(e) => setActCardioMin(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold tabular-nums text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">
                  Dist ({dLabel})
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min={0}
                  max={unit === 'imperial' ? 310 : 500}
                  placeholder="3.5"
                  value={actDistance}
                  onChange={(e) => setActDistance(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold tabular-nums text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={actSaving}
              className="w-full py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold"
            >
              {actSaving ? 'Saving...' : editingActivity ? 'Update Entry' : 'Save Steps / Cardio'}
            </button>
          </form>

          <section className="space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1">
              Recent Activity ({activityLogs.length})
            </h2>
            {activityLogs.length === 0 ? (
              <div className="glass-card rounded-3xl p-6 text-center text-xs text-slate-500">
                No manual steps or cardio logged yet.
              </div>
            ) : (
              <ShowMore limit={5}>{activityLogs.map((log) => {
                const confirming = confirmDeleteId === `act:${log.id}`;
                return (
                  <div
                    key={log.id}
                    className="glass-card rounded-3xl px-4 py-3 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        {log.steps > 0 && (
                          <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                            {log.steps.toLocaleString()} steps
                          </span>
                        )}
                        {log.cardioMinutes > 0 && (
                          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                            {log.cardioType || 'Cardio'} · {log.cardioMinutes}m
                            {log.distanceKm ? ` · ${kmToDisplay(log.distanceKm, unit)} ${dLabel}` : ''}
                          </span>
                        )}
                      </div>
                      <p className="text-[0.6875rem] text-slate-400 mt-0.5">{log.dateKey}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEditActivity(log)}
                        aria-label="Edit activity"
                        className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      {confirming ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDeleteActivity(log.id)}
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
                          onClick={() => handleDeleteActivity(log.id)}
                          aria-label="Delete activity"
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
      )}

      {/* WORKOUT LOGGER MODAL */}
      {workoutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-3">
          <div className="w-full max-w-lg glass-card rounded-3xl shadow-xl p-5 pb-safe max-h-[92dvh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {editingWorkout ? 'Edit Workout' : 'Log Workout'}
              </h2>
              <button
                type="button"
                onClick={() => setWorkoutModalOpen(false)}
                className="p-2 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveWorkout} className="space-y-4">
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">
                    Workout Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={workoutName}
                    onChange={(e) => setWorkoutName(e.target.value)}
                    placeholder="Push Day"
                    className="w-full px-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">
                    Minutes
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={300}
                    value={workoutDuration}
                    onChange={(e) => setWorkoutDuration(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold tabular-nums text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Compact In-Workout Rest Timer Bar */}
              <div
                className={`rounded-2xl border px-3 py-2 flex items-center justify-between gap-2 flex-wrap ${
                  restJustFinished
                    ? 'border-emerald-400 bg-emerald-50/50 dark:border-emerald-600 dark:bg-emerald-950/30'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <Timer className="w-3.5 h-3.5 text-sky-500" />
                  <span className="text-[0.6875rem] font-bold tabular-nums text-slate-800 dark:text-slate-100">
                    {restJustFinished ? 'Rest Done!' : `Rest ${formatTimer(restRemaining)}`}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  {[30, 60, 90, 120].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => startRest(sec)}
                      className="px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[0.625rem] font-bold text-slate-700 dark:text-slate-200 tabular-nums"
                    >
                      {sec}s
                    </button>
                  ))}
                  {restRemaining > 0 && (
                    <button
                      type="button"
                      onClick={resetRest}
                      aria-label="Stop timer"
                      className="p-1 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                {draftExercises.map((ex, exIdx) => {
                  const hintKey = ex.name.trim().toLowerCase();
                  const hint = hintKey ? historyMap.get(hintKey) : undefined;
                  return (
                    <div
                      key={exIdx}
                      className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/60 space-y-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          required
                          placeholder="Exercise name (e.g. Bench Press)"
                          value={ex.name}
                          onChange={(e) => {
                            const next = [...draftExercises];
                            next[exIdx] = { ...ex, name: e.target.value };
                            setDraftExercises(next);
                          }}
                          className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
                        />
                        {draftExercises.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setDraftExercises(draftExercises.filter((_, i) => i !== exIdx))
                            }
                            className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      {/* Progressive Overload Hint + 1-Tap Fill Last */}
                      {hint && hint.lastSets.length > 0 && (
                        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-sky-50/80 dark:bg-sky-950/40 border border-sky-200/70 dark:border-sky-900/60">
                          <p className="text-[0.6875rem] text-sky-900 dark:text-sky-200 tabular-nums truncate">
                            <span className="font-bold">Last:</span>{' '}
                            {hint.lastSets
                              .slice(0, 4)
                              .map((ls) => `${kgToDisplay(ls.weightKg, unit)}${wLabel}×${ls.reps}`)
                              .join(', ')}
                            {hint.maxWeightKg > 0 && (
                              <span className="ml-1.5 text-amber-700 dark:text-amber-300 font-bold">
                                · PR {kgToDisplay(hint.maxWeightKg, unit)}
                                {wLabel}
                              </span>
                            )}
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              const next = [...draftExercises];
                              next[exIdx] = {
                                ...ex,
                                sets: hint.lastSets.slice(0, 15).map((ls) => ({
                                  weight: String(kgToDisplay(ls.weightKg, unit)),
                                  reps: String(ls.reps),
                                })),
                              };
                              setDraftExercises(next);
                            }}
                            className="px-2 py-0.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[0.625rem] font-bold shrink-0 active:scale-95 transition"
                          >
                            Fill Last
                          </button>
                        </div>
                      )}

                      <div className="space-y-1.5">
                        {ex.sets.map((s, sIdx) => (
                          <div key={sIdx} className="grid grid-cols-12 gap-1.5 items-center">
                            <span className="col-span-2 text-[0.6875rem] font-bold text-slate-400 text-center">
                              S{sIdx + 1}
                            </span>
                            <input
                              type="number"
                              inputMode="decimal"
                              step="0.5"
                              min={0}
                              placeholder={wLabel}
                              value={s.weight}
                              onChange={(e) => {
                                const next = [...draftExercises];
                                const sets = [...ex.sets];
                                sets[sIdx] = { ...s, weight: e.target.value };
                                next[exIdx] = { ...ex, sets };
                                setDraftExercises(next);
                              }}
                              className="col-span-4 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-center tabular-nums text-slate-900 dark:text-white"
                            />
                            <input
                              type="number"
                              inputMode="numeric"
                              min={0}
                              placeholder="reps"
                              value={s.reps}
                              onChange={(e) => {
                                const next = [...draftExercises];
                                const sets = [...ex.sets];
                                sets[sIdx] = { ...s, reps: e.target.value };
                                next[exIdx] = { ...ex, sets };
                                setDraftExercises(next);
                              }}
                              className="col-span-4 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-center tabular-nums text-slate-900 dark:text-white"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (ex.sets.length <= 1) return;
                                const next = [...draftExercises];
                                next[exIdx] = {
                                  ...ex,
                                  sets: ex.sets.filter((_, i) => i !== sIdx),
                                };
                                setDraftExercises(next);
                              }}
                              className="col-span-2 p-1 text-slate-400 hover:text-rose-500 flex justify-center"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          const next = [...draftExercises];
                          const last = ex.sets[ex.sets.length - 1] || { weight: '', reps: '10' };
                          next[exIdx] = { ...ex, sets: [...ex.sets, { ...last }] };
                          setDraftExercises(next);
                        }}
                        className="w-full py-1.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-600 text-[0.6875rem] font-semibold text-sky-600 dark:text-sky-400"
                      >
                        + Add Set
                      </button>
                    </div>
                  );
                })}

                <button
                  type="button"
                  onClick={() =>
                    setDraftExercises([
                      ...draftExercises,
                      { name: '', sets: [{ weight: '', reps: '10' }] },
                    ])
                  }
                  className="w-full py-2.5 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  + Add Exercise
                </button>
              </div>

              <button
                type="submit"
                disabled={workoutSaving}
                className="w-full py-3 rounded-2xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                {workoutSaving ? 'Saving...' : editingWorkout ? 'Update Workout' : 'Finish & Save'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TEMPLATE MODAL */}
      {tplModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md glass-card rounded-3xl shadow-xl p-5 pb-safe max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {editingTpl ? 'Edit Template' : 'New Workout Template'}
              </h2>
              <button
                type="button"
                onClick={() => setTplModalOpen(false)}
                className="p-2 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTemplate} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Template Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  placeholder="e.g. Upper Body, Push Day"
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Exercises
                </label>
                {tplExercises.map((ex, i) => (
                  <div key={i} className="grid grid-cols-12 gap-1.5 items-center">
                    <input
                      type="text"
                      required
                      placeholder="Exercise"
                      value={ex.name}
                      onChange={(e) => {
                        const next = [...tplExercises];
                        next[i] = { ...ex, name: e.target.value };
                        setTplExercises(next);
                      }}
                      className="col-span-6 px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                    />
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={ex.defaultSets}
                      onChange={(e) => {
                        const next = [...tplExercises];
                        next[i] = { ...ex, defaultSets: Number(e.target.value) };
                        setTplExercises(next);
                      }}
                      className="col-span-2 px-2 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-center tabular-nums text-slate-900 dark:text-white"
                      title="Sets"
                    />
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={ex.defaultReps}
                      onChange={(e) => {
                        const next = [...tplExercises];
                        next[i] = { ...ex, defaultReps: Number(e.target.value) };
                        setTplExercises(next);
                      }}
                      className="col-span-2 px-2 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-center tabular-nums text-slate-900 dark:text-white"
                      title="Reps"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        tplExercises.length > 1 &&
                        setTplExercises(tplExercises.filter((_, idx) => idx !== i))
                      }
                      className="col-span-2 p-1.5 text-slate-400 hover:text-rose-600 flex justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setTplExercises([...tplExercises, { name: '', defaultSets: 3, defaultReps: 10 }])
                  }
                  className="w-full py-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs font-semibold text-sky-600 dark:text-sky-400"
                >
                  + Add Exercise
                </button>
              </div>

              <button
                type="submit"
                disabled={tplSaving}
                className="w-full py-3 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold"
              >
                {tplSaving ? 'Saving...' : editingTpl ? 'Save Template' : 'Create Template'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
