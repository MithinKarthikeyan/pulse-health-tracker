import { getDateKey, kgToDisplay } from './utils';
import type {
  ActivityLog,
  BpLog,
  FoodLog,
  MedItem,
  MedLog,
  SleepLog,
  UnitSystem,
  WaterLog,
  WeightLog,
  WorkoutLog,
} from '../types';

export type RangeDays = 7 | 30 | 90;

export interface ChartPoint {
  dateKey: string;
  label: string;
  value: number | null;
  secondary?: number | null;
  extra?: string;
}

export function getDateRangeKeys(days: RangeDays): string[] {
  const keys: string[] = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    keys.push(getDateKey(d));
  }
  return keys;
}

export function formatAxisLabel(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function buildBpSeries(bpLogs: BpLog[], days: RangeDays) {
  const keys = getDateRangeKeys(days);
  const byDay = new Map<string, BpLog[]>();
  for (const log of bpLogs) {
    const dk = getDateKey(new Date(log.recordedAt));
    const arr = byDay.get(dk) || [];
    arr.push(log);
    byDay.set(dk, arr);
  }

  let totalSys = 0;
  let totalDia = 0;
  let totalPulse = 0;
  let count = 0;

  const points: ChartPoint[] = keys.map((dk) => {
    const items = byDay.get(dk);
    if (!items || items.length === 0) {
      return { dateKey: dk, label: formatAxisLabel(dk), value: null, secondary: null };
    }
    const avgSys = Math.round(items.reduce((a, b) => a + b.systolic, 0) / items.length);
    const avgDia = Math.round(items.reduce((a, b) => a + b.diastolic, 0) / items.length);
    const avgPulse = Math.round(items.reduce((a, b) => a + b.pulse, 0) / items.length);
    for (const it of items) {
      totalSys += it.systolic;
      totalDia += it.diastolic;
      totalPulse += it.pulse;
      count++;
    }
    return {
      dateKey: dk,
      label: formatAxisLabel(dk),
      value: avgSys,
      secondary: avgDia,
      extra: `${avgPulse} bpm`,
    };
  });

  return {
    points,
    count,
    avgSys: count > 0 ? Math.round(totalSys / count) : null,
    avgDia: count > 0 ? Math.round(totalDia / count) : null,
    avgPulse: count > 0 ? Math.round(totalPulse / count) : null,
  };
}

export function buildWeightSeries(weightLogs: WeightLog[], days: RangeDays, unit: UnitSystem) {
  const keys = getDateRangeKeys(days);
  const byDay = new Map<string, WeightLog[]>();
  for (const log of weightLogs) {
    const dk = getDateKey(new Date(log.recordedAt));
    const arr = byDay.get(dk) || [];
    arr.push(log);
    byDay.set(dk, arr);
  }

  const values: number[] = [];
  const points: ChartPoint[] = keys.map((dk) => {
    const items = byDay.get(dk);
    if (!items || items.length === 0) {
      return { dateKey: dk, label: formatAxisLabel(dk), value: null };
    }
    const latestKg = items[0].weightKg;
    const displayVal = kgToDisplay(latestKg, unit);
    values.push(displayVal);
    return {
      dateKey: dk,
      label: formatAxisLabel(dk),
      value: displayVal,
    };
  });

  const first = values.length > 0 ? values[0] : null;
  const latest = values.length > 0 ? values[values.length - 1] : null;
  const delta =
    first !== null && latest !== null && values.length >= 2
      ? Math.round((latest - first) * 10) / 10
      : null;

  return {
    points,
    count: values.length,
    latest,
    delta,
    min: values.length > 0 ? Math.min(...values) : null,
    max: values.length > 0 ? Math.max(...values) : null,
  };
}

export function buildCalorieSeries(foodLogs: FoodLog[], days: RangeDays) {
  const keys = getDateRangeKeys(days);
  const byDay = new Map<
    string,
    { calories: number; proteinG: number; carbsG: number; fatG: number }
  >();
  for (const log of foodLogs) {
    const cur = byDay.get(log.dateKey) || { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 };
    cur.calories += log.calories;
    cur.proteinG += log.proteinG;
    cur.carbsG += log.carbsG;
    cur.fatG += log.fatG;
    byDay.set(log.dateKey, cur);
  }

  let loggedDays = 0;
  let sumCal = 0;
  let sumP = 0;
  let sumC = 0;
  let sumF = 0;

  const points: ChartPoint[] = keys.map((dk) => {
    const item = byDay.get(dk);
    if (!item || item.calories === 0) {
      return { dateKey: dk, label: formatAxisLabel(dk), value: null };
    }
    loggedDays++;
    sumCal += item.calories;
    sumP += item.proteinG;
    sumC += item.carbsG;
    sumF += item.fatG;
    return {
      dateKey: dk,
      label: formatAxisLabel(dk),
      value: Math.round(item.calories),
      extra: `P${Math.round(item.proteinG)}g · C${Math.round(item.carbsG)}g · F${Math.round(item.fatG)}g`,
    };
  });

  return {
    points,
    loggedDays,
    avgCal: loggedDays > 0 ? Math.round(sumCal / loggedDays) : null,
    avgProtein: loggedDays > 0 ? Math.round(sumP / loggedDays) : null,
    avgCarbs: loggedDays > 0 ? Math.round(sumC / loggedDays) : null,
    avgFat: loggedDays > 0 ? Math.round(sumF / loggedDays) : null,
  };
}

export function buildSleepSeries(sleepLogs: SleepLog[], days: RangeDays) {
  const keys = getDateRangeKeys(days);
  const byDay = new Map<string, SleepLog>();
  for (const log of sleepLogs) {
    if (!byDay.has(log.dateKey)) {
      byDay.set(log.dateKey, log);
    }
  }

  let count = 0;
  let sumMin = 0;
  let sumQuality = 0;

  const points: ChartPoint[] = keys.map((dk) => {
    const log = byDay.get(dk);
    if (!log) {
      return { dateKey: dk, label: formatAxisLabel(dk), value: null };
    }
    count++;
    sumMin += log.durationMin;
    sumQuality += log.quality;
    const hrs = Math.round((log.durationMin / 60) * 10) / 10;
    return {
      dateKey: dk,
      label: formatAxisLabel(dk),
      value: hrs,
      extra: `Quality ${log.quality}/5`,
    };
  });

  return {
    points,
    count,
    avgMin: count > 0 ? Math.round(sumMin / count) : null,
    avgQuality: count > 0 ? Math.round((sumQuality / count) * 10) / 10 : null,
  };
}

export function buildGymSeries(workoutLogs: WorkoutLog[], days: RangeDays, unit: UnitSystem) {
  const keys = getDateRangeKeys(days);
  const byDay = new Map<string, { volKg: number; sessions: number; prs: number }>();

  for (const w of workoutLogs) {
    const dk = getDateKey(new Date(w.recordedAt));
    const cur = byDay.get(dk) || { volKg: 0, sessions: 0, prs: 0 };
    cur.volKg += w.totalVolumeKg;
    cur.sessions += 1;
    cur.prs += w.exercises.reduce((acc, ex) => acc + ex.sets.filter((s) => s.isPr).length, 0);
    byDay.set(dk, cur);
  }

  let totalSessions = 0;
  let totalVolKg = 0;
  let totalPrs = 0;

  const points: ChartPoint[] = keys.map((dk) => {
    const item = byDay.get(dk);
    if (!item) {
      return { dateKey: dk, label: formatAxisLabel(dk), value: null };
    }
    totalSessions += item.sessions;
    totalVolKg += item.volKg;
    totalPrs += item.prs;
    return {
      dateKey: dk,
      label: formatAxisLabel(dk),
      value: Math.round(kgToDisplay(item.volKg, unit)),
      extra: `${item.sessions} session${item.sessions > 1 ? 's' : ''}${item.prs > 0 ? ` · ${item.prs} PR` : ''}`,
    };
  });

  return {
    points,
    totalSessions,
    totalVolumeDisplay: Math.round(kgToDisplay(totalVolKg, unit)),
    totalPrs,
  };
}

export function buildMedAdherenceSeries(medItems: MedItem[], medLogs: MedLog[], days: RangeDays) {
  const keys = getDateRangeKeys(days);
  const activeItems = medItems.filter((m) => m.active);
  const dailySlots = activeItems.reduce((acc, m) => acc + m.slots.length, 0);

  const takenByDay = new Map<string, number>();
  for (const log of medLogs) {
    if (log.status === 'taken') {
      takenByDay.set(log.dateKey, (takenByDay.get(log.dateKey) || 0) + 1);
    }
  }

  let totalExpected = 0;
  let totalTaken = 0;

  const points: ChartPoint[] = keys.map((dk) => {
    if (dailySlots === 0) {
      return { dateKey: dk, label: formatAxisLabel(dk), value: null };
    }
    const taken = Math.min(dailySlots, takenByDay.get(dk) || 0);
    totalExpected += dailySlots;
    totalTaken += taken;
    const pct = Math.round((taken / dailySlots) * 100);
    return {
      dateKey: dk,
      label: formatAxisLabel(dk),
      value: pct,
      extra: `${taken}/${dailySlots} doses`,
    };
  });

  return {
    points,
    dailySlots,
    overallPct: totalExpected > 0 ? Math.round((totalTaken / totalExpected) * 100) : null,
  };
}

export function buildQuickRangeSummary(
  waterLogs: WaterLog[],
  activityLogs: ActivityLog[],
  days: RangeDays
) {
  const keySet = new Set(getDateRangeKeys(days));

  const waterByDay = new Map<string, number>();
  for (const w of waterLogs) {
    if (keySet.has(w.dateKey)) {
      waterByDay.set(w.dateKey, (waterByDay.get(w.dateKey) || 0) + w.amountMl);
    }
  }

  const stepsByDay = new Map<string, number>();
  for (const a of activityLogs) {
    if (keySet.has(a.dateKey) && a.steps > 0) {
      stepsByDay.set(a.dateKey, (stepsByDay.get(a.dateKey) || 0) + a.steps);
    }
  }

  const waterDays = waterByDay.size;
  const avgWaterMl =
    waterDays > 0
      ? Math.round(Array.from(waterByDay.values()).reduce((a, b) => a + b, 0) / waterDays)
      : null;

  const stepDays = stepsByDay.size;
  const avgSteps =
    stepDays > 0
      ? Math.round(Array.from(stepsByDay.values()).reduce((a, b) => a + b, 0) / stepDays)
      : null;

  return { avgWaterMl, avgSteps };
}
