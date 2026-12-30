import type {
  BpLog,
  MealSlot,
  MedItem,
  MedLog,
  MedSlot,
  MedTiming,
  UnitSystem,
  WorkoutLog,
  WorkoutSet,
} from '../types';

export function getDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayKey(): string {
  return getDateKey(new Date());
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1, d || 1, 12, 0, 0);
  dt.setDate(dt.getDate() + deltaDays);
  return getDateKey(dt);
}

export function formatFriendlyDateKey(dateKey: string): string {
  const today = getTodayKey();
  if (dateKey === today) return 'Today';
  if (dateKey === shiftDateKey(today, -1)) return 'Yesterday';
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1, d || 1, 12, 0, 0);
  return dt.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

export function getCurrentSlot(date: Date = new Date()): MedSlot {
  const h = date.getHours();
  if (h < 12) return 'morning';
  if (h < 18) return 'afternoon';
  return 'night';
}

export function getGreeting(date: Date = new Date()): string {
  const h = date.getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export function formatShortDate(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return `${formatShortDate(d)}, ${formatTime(iso)}`;
}

export function toLocalDateTimeInputValue(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  const safe = Number.isNaN(d.getTime()) ? new Date() : d;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${safe.getFullYear()}-${pad(safe.getMonth() + 1)}-${pad(safe.getDate())}T${pad(safe.getHours())}:${pad(safe.getMinutes())}`;
}

export function safeLocalDateTimeToIso(value: string): string {
  if (!value || !value.trim()) return new Date().toISOString();
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

export const SLOT_LABELS: Record<MedSlot, string> = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  night: 'Night',
};

export const TIMING_LABELS: Record<MedTiming, string> = {
  before_food: 'Before food',
  after_food: 'After food',
  with_food: 'With food',
  anytime: 'Anytime',
};

export const MEAL_SLOT_LABELS: Record<MealSlot, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snacks',
};

export interface BpCategory {
  label: string;
  tone: 'emerald' | 'amber' | 'orange' | 'rose' | 'sky';
}

export function getBpCategory(sys: number, dia: number): BpCategory {
  if (sys < 90 || dia < 60) return { label: 'Low', tone: 'sky' };
  if (sys >= 140 || dia >= 90) return { label: 'High (Stage 2)', tone: 'rose' };
  if (sys >= 130 || dia >= 80) return { label: 'High (Stage 1)', tone: 'orange' };
  if (sys >= 120 && dia < 80) return { label: 'Elevated', tone: 'amber' };
  return { label: 'Normal', tone: 'emerald' };
}

export function kgToDisplay(kg: number, unit: UnitSystem): number {
  if (unit === 'imperial') return Math.round(kg * 2.20462 * 10) / 10;
  return Math.round(kg * 10) / 10;
}

export function displayToKg(val: number, unit: UnitSystem): number {
  if (unit === 'imperial') return Math.round((val / 2.20462) * 100) / 100;
  return Math.round(val * 100) / 100;
}

export function kmToDisplay(km: number, unit: UnitSystem): number {
  if (unit === 'imperial') return Math.round(km * 0.621371 * 100) / 100;
  return Math.round(km * 100) / 100;
}

export function displayToKm(val: number, unit: UnitSystem): number {
  if (unit === 'imperial') return Math.round((val / 0.621371) * 100) / 100;
  return Math.round(val * 100) / 100;
}

export function weightUnitLabel(unit: UnitSystem): string {
  return unit === 'imperial' ? 'lb' : 'kg';
}

export function distanceUnitLabel(unit: UnitSystem): string {
  return unit === 'imperial' ? 'mi' : 'km';
}

export function mlToDisplay(ml: number, unit: UnitSystem): number {
  if (unit === 'imperial') return Math.round((ml / 29.5735) * 10) / 10;
  return Math.round(ml);
}

export function displayToMl(val: number, unit: UnitSystem): number {
  if (unit === 'imperial') return Math.round(val * 29.5735);
  return Math.round(val);
}

export function waterUnitLabel(unit: UnitSystem): string {
  return unit === 'imperial' ? 'oz' : 'ml';
}

export function formatWater(ml: number, unit: UnitSystem): string {
  if (unit === 'imperial') {
    const oz = Math.round(ml / 29.5735);
    return `${oz.toLocaleString()} oz`;
  }
  return `${Math.round(ml).toLocaleString()} ml`;
}

export function cmToDisplay(cm: number, unit: UnitSystem): number {
  if (unit === 'imperial') return Math.round((cm / 2.54) * 10) / 10;
  return Math.round(cm * 10) / 10;
}

export function displayToCm(val: number, unit: UnitSystem): number {
  if (unit === 'imperial') return Math.round(val * 2.54 * 10) / 10;
  return Math.round(val * 10) / 10;
}

export function lengthUnitLabel(unit: UnitSystem): string {
  return unit === 'imperial' ? 'in' : 'cm';
}

export function formatDuration(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export interface BmiResult {
  bmi: number;
  label: string;
  tone: 'sky' | 'emerald' | 'amber' | 'rose';
}

export function calcBmi(weightKg: number, heightCm?: number): BmiResult | null {
  if (!heightCm || heightCm < 80 || heightCm > 250 || weightKg <= 0) return null;
  const hM = heightCm / 100;
  const bmi = Math.round((weightKg / (hM * hM)) * 10) / 10;
  if (bmi < 18.5) return { bmi, label: 'Underweight', tone: 'sky' };
  if (bmi < 25) return { bmi, label: 'Healthy', tone: 'emerald' };
  if (bmi < 30) return { bmi, label: 'Overweight', tone: 'amber' };
  return { bmi, label: 'Obese', tone: 'rose' };
}

export function isWaterBehindPace(todayMl: number, goalMl: number, now: Date = new Date()): boolean {
  if (goalMl <= 0) return false;
  const h = now.getHours();
  if (h >= 20 && todayMl < goalMl * 0.9) return true;
  if (h >= 17 && todayMl < goalMl * 0.7) return true;
  if (h >= 12 && todayMl < goalMl * 0.35) return true;
  return false;
}

export function computeDurationFromTimes(bedTime: string, wakeTime: string): number | null {
  const parse = (t: string): number | null => {
    const m = /^(\d{1,2}):(\d{2})$/.exec(t.trim());
    if (!m) return null;
    const hh = Number(m[1]);
    const mm = Number(m[2]);
    if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
    return hh * 60 + mm;
  };
  const b = parse(bedTime);
  const w = parse(wakeTime);
  if (b === null || w === null) return null;
  let diff = w - b;
  if (diff <= 0) diff += 24 * 60;
  if (diff < 15 || diff > 24 * 60) return null;
  return diff;
}

export function sugarDisplay(mgDl: number, unit: UnitSystem): string {
  if (unit === 'imperial') {
    return `${(mgDl / 18.0182).toFixed(1)} mmol/L`;
  }
  return `${Math.round(mgDl)} mg/dL`;
}

export const MOOD_OPTIONS: Array<{ value: number; label: string; emoji: string }> = [
  { value: 1, label: 'Awful', emoji: '😞' },
  { value: 2, label: 'Low', emoji: '😕' },
  { value: 3, label: 'Okay', emoji: '😐' },
  { value: 4, label: 'Good', emoji: '🙂' },
  { value: 5, label: 'Great', emoji: '😄' },
];

export const ENERGY_OPTIONS: Array<{ value: number; label: string }> = [
  { value: 1, label: 'Drained' },
  { value: 2, label: 'Tired' },
  { value: 3, label: 'Steady' },
  { value: 4, label: 'Energized' },
  { value: 5, label: 'Peak' },
];

export const SLEEP_QUALITY_LABELS: Record<number, string> = {
  1: 'Poor',
  2: 'Fair',
  3: 'Okay',
  4: 'Good',
  5: 'Restful',
};

export const SYMPTOM_PRESETS: string[] = [
  'Headache',
  'Fatigue',
  'Soreness',
  'Stress',
  'Bloating',
  'Poor Sleep',
  'Dizziness',
  'Cold / Cough',
];

export const STARTER_SAVED_MEALS: Array<{
  name: string;
  defaultSlot: MealSlot;
  portion: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}> = [
  {
    name: 'Oats & Banana',
    defaultSlot: 'breakfast',
    portion: '1 bowl',
    calories: 340,
    proteinG: 12,
    carbsG: 58,
    fatG: 7,
  },
  {
    name: '3 Boiled Eggs & Toast',
    defaultSlot: 'breakfast',
    portion: '3 eggs + 2 slices',
    calories: 370,
    proteinG: 24,
    carbsG: 28,
    fatG: 17,
  },
  {
    name: 'Dal, Rice & Sabzi',
    defaultSlot: 'lunch',
    portion: '1 plate',
    calories: 480,
    proteinG: 17,
    carbsG: 76,
    fatG: 12,
  },
  {
    name: 'Grilled Chicken / Paneer Bowl',
    defaultSlot: 'dinner',
    portion: '1 bowl',
    calories: 520,
    proteinG: 38,
    carbsG: 42,
    fatG: 20,
  },
  {
    name: 'Whey Protein Shake',
    defaultSlot: 'snack',
    portion: '1 scoop + water/milk',
    calories: 140,
    proteinG: 24,
    carbsG: 4,
    fatG: 2,
  },
];

export function computeMedStats(medItems: MedItem[], medLogs: MedLog[]) {
  const activeItems = medItems.filter((m) => m.active);
  const todayKey = getTodayKey();
  const currentSlot = getCurrentSlot();
  const slotOrder: Record<MedSlot, number> = { morning: 0, afternoon: 1, night: 2 };

  const logMap = new Map<string, MedLog>();
  for (const log of medLogs) {
    logMap.set(`${log.dateKey}__${log.medItemId}__${log.slot}`, log);
  }

  let todayTotal = 0;
  let todayTaken = 0;
  let dueNowCount = 0;

  for (const item of activeItems) {
    for (const slot of item.slots) {
      todayTotal++;
      const log = logMap.get(`${todayKey}__${item.id}__${slot}`);
      if (log?.status === 'taken') {
        todayTaken++;
      } else if (!log && slotOrder[slot] <= slotOrder[currentSlot]) {
        dueNowCount++;
      }
    }
  }

  // Adherence streak (consecutive days with >= 80% taken, checking back up to 30 days)
  let streak = 0;
  if (todayTotal > 0) {
    const now = new Date();
    for (let offset = 0; offset < 30; offset++) {
      const d = new Date(now);
      d.setDate(now.getDate() - offset);
      const dk = getDateKey(d);
      let taken = 0;
      for (const item of activeItems) {
        for (const slot of item.slots) {
          if (logMap.get(`${dk}__${item.id}__${slot}`)?.status === 'taken') {
            taken++;
          }
        }
      }
      if (taken / todayTotal >= 0.8) {
        streak++;
      } else if (offset > 0) {
        break;
      }
    }
  }

  const adherencePct = todayTotal > 0 ? Math.round((todayTaken / todayTotal) * 100) : 0;

  return { todayTotal, todayTaken, dueNowCount, streak, adherencePct, logMap };
}

export const BP_TAG_PRESETS: string[] = [
  'Morning',
  'Evening',
  'Resting',
  'After Meds',
  'After Coffee',
  'Post-Workout',
  'Left Arm',
  'Right Arm',
];

export interface BpSplitGroup {
  count: number;
  avgSys: number | null;
  avgDia: number | null;
  avgPulse: number | null;
}

export function computeBpSplitStats(bpLogs: BpLog[], days?: number) {
  const cutoffMs = days ? Date.now() - days * 24 * 60 * 60 * 1000 : null;
  const filtered = cutoffMs
    ? bpLogs.filter((l) => new Date(l.recordedAt).getTime() >= cutoffMs)
    : bpLogs;

  const summarize = (list: BpLog[]): BpSplitGroup => {
    if (list.length === 0) return { count: 0, avgSys: null, avgDia: null, avgPulse: null };
    const sumS = list.reduce((a, b) => a + b.systolic, 0);
    const sumD = list.reduce((a, b) => a + b.diastolic, 0);
    const sumP = list.reduce((a, b) => a + b.pulse, 0);
    return {
      count: list.length,
      avgSys: Math.round(sumS / list.length),
      avgDia: Math.round(sumD / list.length),
      avgPulse: Math.round(sumP / list.length),
    };
  };

  const morningLogs: BpLog[] = [];
  const eveningLogs: BpLog[] = [];
  for (const log of filtered) {
    const tags = log.tags || [];
    if (tags.includes('Morning')) {
      morningLogs.push(log);
    } else if (tags.includes('Evening')) {
      eveningLogs.push(log);
    } else {
      const hr = new Date(log.recordedAt).getHours();
      if (hr < 12) morningLogs.push(log);
      else eveningLogs.push(log);
    }
  }

  return {
    overall: summarize(filtered),
    morning: summarize(morningLogs),
    evening: summarize(eveningLogs),
    minSys: filtered.length ? Math.min(...filtered.map((l) => l.systolic)) : null,
    maxSys: filtered.length ? Math.max(...filtered.map((l) => l.systolic)) : null,
    minDia: filtered.length ? Math.min(...filtered.map((l) => l.diastolic)) : null,
    maxDia: filtered.length ? Math.max(...filtered.map((l) => l.diastolic)) : null,
  };
}

export interface LowStockMedInfo {
  item: MedItem;
  stockCount: number;
  daysLeft: number;
  thresholdDays: number;
}

export function getLowStockMeds(medItems: MedItem[]): LowStockMedInfo[] {
  const out: LowStockMedInfo[] = [];
  for (const item of medItems) {
    if (!item.active || typeof item.stockCount !== 'number') continue;
    const dailyDoses = Math.max(1, item.slots.length);
    const daysLeft = Math.floor(item.stockCount / dailyDoses);
    const thresholdDays = item.refillThreshold ?? 5;
    if (daysLeft <= thresholdDays || item.stockCount <= thresholdDays) {
      out.push({ item, stockCount: item.stockCount, daysLeft, thresholdDays });
    }
  }
  return out.sort((a, b) => a.daysLeft - b.daysLeft);
}

export interface ExerciseHistoryHint {
  displayName: string;
  lastSets: WorkoutSet[];
  lastRecordedAt: string;
  maxWeightKg: number;
}

export function getExerciseHistoryMap(
  workouts: WorkoutLog[],
  excludeWorkoutId?: string
): Map<string, ExerciseHistoryHint> {
  const map = new Map<string, ExerciseHistoryHint>();
  // workouts are already sorted newest -> oldest by recordedAt
  for (const w of workouts) {
    if (excludeWorkoutId && w.id === excludeWorkoutId) continue;
    for (const ex of w.exercises) {
      const key = ex.name.trim().toLowerCase();
      if (!key) continue;
      let exMax = 0;
      for (const s of ex.sets) {
        if (s.weightKg > exMax) exMax = s.weightKg;
      }
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          displayName: ex.name.trim(),
          lastSets: ex.sets,
          lastRecordedAt: w.recordedAt,
          maxWeightKg: exMax,
        });
      } else if (exMax > existing.maxWeightKg) {
        existing.maxWeightKg = exMax;
      }
    }
  }
  return map;
}

export function getExerciseMaxWeightMap(workouts: WorkoutLog[], excludeWorkoutId?: string): Map<string, number> {
  const maxMap = new Map<string, number>();
  for (const w of workouts) {
    if (excludeWorkoutId && w.id === excludeWorkoutId) continue;
    for (const ex of w.exercises) {
      const key = ex.name.trim().toLowerCase();
      for (const s of ex.sets) {
        const prev = maxMap.get(key) ?? 0;
        if (s.weightKg > prev) {
          maxMap.set(key, s.weightKg);
        }
      }
    }
  }
  return maxMap;
}

export const STARTER_TEMPLATES = [
  {
    name: 'Push Day',
    exercises: [
      { name: 'Bench Press', defaultSets: 3, defaultReps: 8 },
      { name: 'Overhead Press', defaultSets: 3, defaultReps: 10 },
      { name: 'Incline Dumbbell Press', defaultSets: 3, defaultReps: 10 },
      { name: 'Tricep Pushdown', defaultSets: 3, defaultReps: 12 },
    ],
  },
  {
    name: 'Pull Day',
    exercises: [
      { name: 'Lat Pulldown', defaultSets: 3, defaultReps: 10 },
      { name: 'Barbell Row', defaultSets: 3, defaultReps: 8 },
      { name: 'Face Pulls', defaultSets: 3, defaultReps: 15 },
      { name: 'Dumbbell Bicep Curl', defaultSets: 3, defaultReps: 12 },
    ],
  },
  {
    name: 'Leg Day',
    exercises: [
      { name: 'Barbell Squat', defaultSets: 3, defaultReps: 8 },
      { name: 'Romanian Deadlift', defaultSets: 3, defaultReps: 10 },
      { name: 'Leg Press', defaultSets: 3, defaultReps: 12 },
      { name: 'Standing Calf Raise', defaultSets: 3, defaultReps: 15 },
    ],
  },
];

export function friendlyAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters long.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a minute and try again.';
    case 'auth/requires-recent-login':
      return 'For security, please enter your password again to confirm deletion.';
    case 'auth/network-request-failed':
      return 'You appear to be offline. Please check your internet connection.';
    default:
      return err instanceof Error ? err.message : 'Something went wrong. Please try again.';
  }
}
