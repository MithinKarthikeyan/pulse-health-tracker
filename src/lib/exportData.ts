import { getDateKey, getTodayKey } from './utils';
import type {
  ActivityLog,
  BpLog,
  FoodLog,
  MedItem,
  MedLog,
  MoodLog,
  SavedMeal,
  SleepLog,
  SugarLog,
  UserSettings,
  WaterLog,
  WeightLog,
  WorkoutLog,
  WorkoutTemplate,
} from '../types';

export interface PulseExportBundle {
  settings: UserSettings;
  medItems: MedItem[];
  medLogs: MedLog[];
  bpLogs: BpLog[];
  sugarLogs: SugarLog[];
  workoutTemplates: WorkoutTemplate[];
  workoutLogs: WorkoutLog[];
  activityLogs: ActivityLog[];
  foodLogs: FoodLog[];
  savedMeals: SavedMeal[];
  waterLogs: WaterLog[];
  sleepLogs: SleepLog[];
  weightLogs: WeightLog[];
  moodLogs: MoodLog[];
}

function escapeCsvCell(val: unknown): string {
  if (val === null || val === undefined) return '';
  const str = String(val);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  return lines.join('\n') + '\n';
}

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadFullJsonBackup(data: PulseExportBundle) {
  const payload = {
    app: 'Pulse',
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    ...data,
  };
  triggerDownload(
    `pulse-backup-${getTodayKey()}.json`,
    JSON.stringify(payload, null, 2),
    'application/json;charset=utf-8'
  );
}

export interface ParsedPulseBackup {
  exportedAt?: string;
  settings?: Partial<UserSettings>;
  medItems: MedItem[];
  medLogs: MedLog[];
  bpLogs: BpLog[];
  sugarLogs: SugarLog[];
  workoutTemplates: WorkoutTemplate[];
  workoutLogs: WorkoutLog[];
  activityLogs: ActivityLog[];
  foodLogs: FoodLog[];
  savedMeals: SavedMeal[];
  waterLogs: WaterLog[];
  sleepLogs: SleepLog[];
  weightLogs: WeightLog[];
  moodLogs: MoodLog[];
  totalRecords: number;
}

function asArray<T>(val: unknown): T[] {
  return Array.isArray(val) ? (val as T[]) : [];
}

export function parsePulseBackupJson(rawText: string): ParsedPulseBackup {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('This file is not valid JSON.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid backup file format.');
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.app !== 'Pulse') {
    throw new Error('This JSON file is not a Pulse backup.');
  }

  const medItems = asArray<MedItem>(obj.medItems);
  const medLogs = asArray<MedLog>(obj.medLogs);
  const bpLogs = asArray<BpLog>(obj.bpLogs);
  const sugarLogs = asArray<SugarLog>(obj.sugarLogs);
  const workoutTemplates = asArray<WorkoutTemplate>(obj.workoutTemplates);
  const workoutLogs = asArray<WorkoutLog>(obj.workoutLogs);
  const activityLogs = asArray<ActivityLog>(obj.activityLogs);
  const foodLogs = asArray<FoodLog>(obj.foodLogs);
  const savedMeals = asArray<SavedMeal>(obj.savedMeals);
  const waterLogs = asArray<WaterLog>(obj.waterLogs);
  const sleepLogs = asArray<SleepLog>(obj.sleepLogs);
  const weightLogs = asArray<WeightLog>(obj.weightLogs);
  const moodLogs = asArray<MoodLog>(obj.moodLogs);

  const totalRecords =
    medItems.length +
    medLogs.length +
    bpLogs.length +
    sugarLogs.length +
    workoutTemplates.length +
    workoutLogs.length +
    activityLogs.length +
    foodLogs.length +
    savedMeals.length +
    waterLogs.length +
    sleepLogs.length +
    weightLogs.length +
    moodLogs.length;

  return {
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : undefined,
    settings:
      obj.settings && typeof obj.settings === 'object'
        ? (obj.settings as Partial<UserSettings>)
        : undefined,
    medItems,
    medLogs,
    bpLogs,
    sugarLogs,
    workoutTemplates,
    workoutLogs,
    activityLogs,
    foodLogs,
    savedMeals,
    waterLogs,
    sleepLogs,
    weightLogs,
    moodLogs,
    totalRecords,
  };
}

export type CsvExportKind =
  | 'daily_summary'
  | 'bp'
  | 'meds'
  | 'food'
  | 'gym'
  | 'activity'
  | 'water'
  | 'sleep'
  | 'weight'
  | 'mood'
  | 'sugar';

export function downloadCsvExport(kind: CsvExportKind, data: PulseExportBundle) {
  const today = getTodayKey();

  switch (kind) {
    case 'bp': {
      const csv = toCsv(
        ['recordedAt', 'systolic_mmHg', 'diastolic_mmHg', 'pulse_bpm'],
        data.bpLogs.map((l) => [l.recordedAt, l.systolic, l.diastolic, l.pulse])
      );
      triggerDownload(`pulse-bp-${today}.csv`, csv, 'text/csv;charset=utf-8');
      return;
    }
    case 'meds': {
      const csv = toCsv(
        ['date', 'slot', 'name', 'category', 'status', 'loggedAt'],
        data.medLogs.map((l) => [l.dateKey, l.slot, l.medName, l.category, l.status, l.loggedAt])
      );
      triggerDownload(`pulse-meds-${today}.csv`, csv, 'text/csv;charset=utf-8');
      return;
    }
    case 'food': {
      const csv = toCsv(
        [
          'date',
          'mealSlot',
          'name',
          'portion',
          'grams',
          'source',
          'calories_kcal',
          'protein_g',
          'carbs_g',
          'fat_g',
          'fibre_g',
          'sugar_g',
          'sat_fat_g',
          'sodium_mg',
          'calcium_mg',
          'iron_mg',
          'potassium_mg',
          'recordedAt',
        ],
        data.foodLogs.map((l) => [
          l.dateKey,
          l.mealSlot,
          l.name,
          l.portion || '',
          l.grams ?? '',
          l.source || '',
          l.calories,
          l.proteinG,
          l.carbsG,
          l.fatG,
          l.nutrients?.fibreG ?? '',
          l.nutrients?.sugarG ?? '',
          l.nutrients?.satFatG ?? '',
          l.nutrients?.sodiumMg ?? '',
          l.nutrients?.calciumMg ?? '',
          l.nutrients?.ironMg ?? '',
          l.nutrients?.potassiumMg ?? '',
          l.recordedAt,
        ])
      );
      triggerDownload(`pulse-food-${today}.csv`, csv, 'text/csv;charset=utf-8');
      return;
    }
    case 'gym': {
      const csv = toCsv(
        ['recordedAt', 'workoutName', 'durationMin', 'totalVolumeKg', 'exerciseCount', 'exercisesSummary'],
        data.workoutLogs.map((w) => [
          w.recordedAt,
          w.name,
          w.durationMin,
          w.totalVolumeKg,
          w.exercises.length,
          w.exercises
            .map(
              (ex) =>
                `${ex.name}: ${ex.sets.map((s) => `${s.weightKg}kgx${s.reps}${s.isPr ? '(PR)' : ''}`).join(' / ')}`
            )
            .join('; '),
        ])
      );
      triggerDownload(`pulse-gym-${today}.csv`, csv, 'text/csv;charset=utf-8');
      return;
    }
    case 'activity': {
      const csv = toCsv(
        ['date', 'steps', 'cardioType', 'cardioMinutes', 'distanceKm', 'recordedAt'],
        data.activityLogs.map((a) => [
          a.dateKey,
          a.steps,
          a.cardioType || '',
          a.cardioMinutes,
          a.distanceKm ?? '',
          a.recordedAt,
        ])
      );
      triggerDownload(`pulse-steps-cardio-${today}.csv`, csv, 'text/csv;charset=utf-8');
      return;
    }
    case 'water': {
      const csv = toCsv(
        ['date', 'amount_ml', 'recordedAt'],
        data.waterLogs.map((w) => [w.dateKey, w.amountMl, w.recordedAt])
      );
      triggerDownload(`pulse-water-${today}.csv`, csv, 'text/csv;charset=utf-8');
      return;
    }
    case 'sleep': {
      const csv = toCsv(
        ['date', 'durationMin', 'hours', 'quality_1to5', 'bedTime', 'wakeTime', 'notes', 'recordedAt'],
        data.sleepLogs.map((s) => [
          s.dateKey,
          s.durationMin,
          (s.durationMin / 60).toFixed(2),
          s.quality,
          s.bedTime || '',
          s.wakeTime || '',
          s.notes || '',
          s.recordedAt,
        ])
      );
      triggerDownload(`pulse-sleep-${today}.csv`, csv, 'text/csv;charset=utf-8');
      return;
    }
    case 'weight': {
      const csv = toCsv(
        ['recordedAt', 'weight_kg', 'waist_cm', 'bodyFat_pct'],
        data.weightLogs.map((w) => [w.recordedAt, w.weightKg, w.waistCm ?? '', w.bodyFatPct ?? ''])
      );
      triggerDownload(`pulse-weight-${today}.csv`, csv, 'text/csv;charset=utf-8');
      return;
    }
    case 'mood': {
      const csv = toCsv(
        ['date', 'mood_1to5', 'energy_1to5', 'symptoms', 'notes', 'recordedAt'],
        data.moodLogs.map((m) => [
          m.dateKey,
          m.mood,
          m.energy,
          (m.symptoms || []).join('; '),
          m.notes || '',
          m.recordedAt,
        ])
      );
      triggerDownload(`pulse-mood-${today}.csv`, csv, 'text/csv;charset=utf-8');
      return;
    }
    case 'sugar': {
      const csv = toCsv(
        ['recordedAt', 'value_mgDl', 'context'],
        data.sugarLogs.map((s) => [s.recordedAt, s.valueMgDl, s.context])
      );
      triggerDownload(`pulse-blood-sugar-${today}.csv`, csv, 'text/csv;charset=utf-8');
      return;
    }
    case 'daily_summary': {
      // Collect all unique dateKeys across all logs
      const dates = new Set<string>();
      data.bpLogs.forEach((l) => dates.add(getDateKey(new Date(l.recordedAt))));
      data.medLogs.forEach((l) => dates.add(l.dateKey));
      data.foodLogs.forEach((l) => dates.add(l.dateKey));
      data.waterLogs.forEach((l) => dates.add(l.dateKey));
      data.sleepLogs.forEach((l) => dates.add(l.dateKey));
      data.weightLogs.forEach((l) => dates.add(getDateKey(new Date(l.recordedAt))));
      data.workoutLogs.forEach((l) => dates.add(getDateKey(new Date(l.recordedAt))));
      data.activityLogs.forEach((l) => dates.add(l.dateKey));
      data.moodLogs.forEach((l) => dates.add(l.dateKey));

      const sortedDates = Array.from(dates).sort((a, b) => b.localeCompare(a));
      const rows = sortedDates.map((dk) => {
        const bps = data.bpLogs.filter((l) => getDateKey(new Date(l.recordedAt)) === dk);
        const avgSys = bps.length
          ? Math.round(bps.reduce((a, b) => a + b.systolic, 0) / bps.length)
          : '';
        const avgDia = bps.length
          ? Math.round(bps.reduce((a, b) => a + b.diastolic, 0) / bps.length)
          : '';
        const avgPulse = bps.length
          ? Math.round(bps.reduce((a, b) => a + b.pulse, 0) / bps.length)
          : '';
        const medsTaken = data.medLogs.filter((l) => l.dateKey === dk && l.status === 'taken').length;
        const foods = data.foodLogs.filter((l) => l.dateKey === dk);
        const calories = foods.length ? Math.round(foods.reduce((a, b) => a + b.calories, 0)) : '';
        const proteinG = foods.length
          ? Math.round(foods.reduce((a, b) => a + b.proteinG, 0) * 10) / 10
          : '';
        const waterMl = data.waterLogs
          .filter((l) => l.dateKey === dk)
          .reduce((a, b) => a + b.amountMl, 0);
        const sleep = data.sleepLogs.find((l) => l.dateKey === dk);
        const weight = data.weightLogs.find((l) => getDateKey(new Date(l.recordedAt)) === dk);
        const workouts = data.workoutLogs.filter((l) => getDateKey(new Date(l.recordedAt)) === dk);
        const gymVolKg = workouts.length
          ? Math.round(workouts.reduce((a, b) => a + b.totalVolumeKg, 0))
          : '';
        const steps = data.activityLogs
          .filter((l) => l.dateKey === dk)
          .reduce((a, b) => a + (b.steps || 0), 0);
        const mood = data.moodLogs.find((l) => l.dateKey === dk);

        return [
          dk,
          avgSys,
          avgDia,
          avgPulse,
          medsTaken || '',
          calories,
          proteinG,
          waterMl || '',
          sleep ? (sleep.durationMin / 60).toFixed(2) : '',
          sleep ? sleep.quality : '',
          weight ? weight.weightKg : '',
          workouts.length || '',
          gymVolKg,
          steps || '',
          mood ? mood.mood : '',
          mood ? mood.energy : '',
        ];
      });

      const csv = toCsv(
        [
          'date',
          'bp_sys_avg',
          'bp_dia_avg',
          'bp_pulse_avg',
          'meds_taken',
          'calories_kcal',
          'protein_g',
          'water_ml',
          'sleep_hours',
          'sleep_quality',
          'weight_kg',
          'workouts_count',
          'gym_volume_kg',
          'steps',
          'mood_1to5',
          'energy_1to5',
        ],
        rows
      );
      triggerDownload(`pulse-daily-summary-${today}.csv`, csv, 'text/csv;charset=utf-8');
      return;
    }
  }
}
