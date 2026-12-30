import React, { useMemo } from 'react';
import { Activity, Droplets, Dumbbell, Flame, HeartPulse, Moon, Pill, Scale, Smile } from 'lucide-react';
import { usePulse } from '../context/PulseContext';
import { computeMedStats, getTodayKey } from '../lib/utils';
import {
  buildBpSeries,
  buildCalorieSeries,
  buildGymSeries,
  buildMedAdherenceSeries,
  buildSleepSeries,
  buildWeightSeries,
  formatAxisLabel,
  getDateRangeKeys,
} from '../lib/analytics';
import { AnimatedNumber, BarChart, InsightCard, LineChart, ProgressRing } from './ui/Charts';

const ic = 'w-3.5 h-3.5';
const GREEN = '#22c55e';
const LIME = '#a3e635';

export const MedsInsight: React.FC = () => {
  const { medItems, medLogs } = usePulse();
  const s = useMemo(() => buildMedAdherenceSeries(medItems, medLogs, 7), [medItems, medLogs]);
  return (
    <InsightCard
      title="7-day adherence"
      icon={<Pill className={ic} />}
      headline={s.overallPct === null ? '—' : <><AnimatedNumber value={s.overallPct} />%</>}
      sub="Doses taken vs scheduled"
    >
      <BarChart points={s.points} goal={100} formatValue={(v) => `${v}%`} />
    </InsightCard>
  );
};

export const VitalsInsight: React.FC = () => {
  const { bpLogs } = usePulse();
  const s = useMemo(() => buildBpSeries(bpLogs, 7), [bpLogs]);
  return (
    <InsightCard
      title="Blood pressure · 7 days"
      icon={<HeartPulse className={ic} />}
      headline={s.avgSys === null ? '—' : `${s.avgSys}/${s.avgDia}`}
      sub={s.count ? `${s.count} readings · avg pulse ${s.avgPulse}` : 'Log a reading to see your trend'}
      chips={[
        { label: 'Sys', value: s.avgSys ?? '—' },
        { label: 'Dia', value: s.avgDia ?? '—' },
      ]}
    >
      <LineChart
        labels={s.points.map((p) => p.label)}
        series={[
          { values: s.points.map((p) => p.value), color: GREEN },
          { values: s.points.map((p) => p.secondary ?? null), color: LIME },
        ]}
      />
    </InsightCard>
  );
};

export const GymInsight: React.FC = () => {
  const { workoutLogs, settings } = usePulse();
  const s = useMemo(() => buildGymSeries(workoutLogs, 7, settings.unitSystem), [workoutLogs, settings.unitSystem]);
  const u = settings.unitSystem === 'imperial' ? 'lb' : 'kg';
  return (
    <InsightCard
      title="Training volume · 7 days"
      icon={<Dumbbell className={ic} />}
      headline={<><AnimatedNumber value={s.totalVolumeDisplay} /><span className="text-base font-semibold ml-1">{u}</span></>}
      sub={`${s.totalSessions} session${s.totalSessions === 1 ? '' : 's'}`}
      chips={[{ label: 'PRs', value: s.totalPrs }]}
    >
      <BarChart points={s.points} />
    </InsightCard>
  );
};

export const FoodInsight: React.FC = () => {
  const { foodLogs, settings } = usePulse();
  const s = useMemo(() => buildCalorieSeries(foodLogs, 7), [foodLogs]);
  const goal = settings.calorieGoal || 2000;
  const todayCal = s.points[s.points.length - 1]?.value ?? null;
  return (
    <InsightCard
      title="Calories · 7 days"
      icon={<Flame className={ic} />}
      headline={s.avgCal === null ? '—' : <><AnimatedNumber value={s.avgCal} /><span className="text-base font-semibold ml-1">kcal/day</span></>}
      sub={`Goal ${goal} kcal · ${s.loggedDays} day${s.loggedDays === 1 ? '' : 's'} logged`}
      chips={[
        { label: 'Protein', value: s.avgProtein === null ? '—' : `${s.avgProtein}g` },
        { label: 'Today', value: todayCal === null ? '—' : todayCal },
      ]}
    >
      <BarChart points={s.points} goal={goal} />
    </InsightCard>
  );
};

export const WaterInsight: React.FC = () => {
  const { waterLogs, settings } = usePulse();
  const goal = settings.waterGoalMl || 2500;
  const { points, avg, todayMl } = useMemo(() => {
    const keys = getDateRangeKeys(7);
    const totals = new Map<string, number>();
    for (const w of waterLogs) totals.set(w.dateKey, (totals.get(w.dateKey) || 0) + w.amountMl);
    const pts = keys.map((k) => ({ label: formatAxisLabel(k), value: totals.has(k) ? totals.get(k)! : null }));
    const logged = pts.filter((p) => p.value !== null) as Array<{ value: number }>;
    return {
      points: pts,
      avg: logged.length ? Math.round(logged.reduce((a, b) => a + b.value, 0) / logged.length) : null,
      todayMl: pts[pts.length - 1].value ?? 0,
    };
  }, [waterLogs]);
  return (
    <InsightCard
      title="Hydration · 7 days"
      icon={<Droplets className={ic} />}
      headline={avg === null ? '—' : <><AnimatedNumber value={avg} /><span className="text-base font-semibold ml-1">ml/day</span></>}
      sub={`Goal ${goal} ml`}
    >
      <div className="flex items-center gap-3">
        <ProgressRing progress={todayMl / goal} size={64} stroke={7}>
          <span className="text-[0.6875rem] font-bold text-slate-900 dark:text-white tabular-nums">{Math.round((todayMl / goal) * 100)}%</span>
        </ProgressRing>
        <div className="flex-1"><BarChart points={points} goal={goal} height={70} /></div>
      </div>
    </InsightCard>
  );
};

export const SleepInsight: React.FC = () => {
  const { sleepLogs } = usePulse();
  const s = useMemo(() => buildSleepSeries(sleepLogs, 7), [sleepLogs]);
  return (
    <InsightCard
      title="Sleep · 7 days"
      icon={<Moon className={ic} />}
      headline={s.avgMin === null ? '—' : <><AnimatedNumber value={Math.round((s.avgMin / 60) * 10) / 10} decimals={1} /><span className="text-base font-semibold ml-1">h avg</span></>}
      sub={s.count ? `${s.count} nights logged` : 'Log a night to see your trend'}
      chips={[{ label: 'Quality', value: s.avgQuality ?? '—' }]}
    >
      <BarChart points={s.points} goal={8} formatValue={(v) => `${v}h`} />
    </InsightCard>
  );
};

export const WeightInsight: React.FC = () => {
  const { weightLogs, settings } = usePulse();
  const s = useMemo(() => buildWeightSeries(weightLogs, 30, settings.unitSystem), [weightLogs, settings.unitSystem]);
  const u = settings.unitSystem === 'imperial' ? 'lb' : 'kg';
  const delta = s.delta;
  return (
    <InsightCard
      title="Weight · 30 days"
      icon={<Scale className={ic} />}
      headline={s.latest === null ? '—' : <><AnimatedNumber value={s.latest} decimals={1} /><span className="text-base font-semibold ml-1">{u}</span></>}
      sub={delta === null || delta === undefined ? 'Log weight to see your trend' : `${delta > 0 ? '+' : ''}${(Math.round(delta * 10) / 10)} ${u} over period`}
      chips={[
        { label: 'Min', value: s.min ?? '—' },
        { label: 'Max', value: s.max ?? '—' },
      ]}
    >
      <LineChart labels={s.points.map((p) => p.label)} series={[{ values: s.points.map((p) => p.value), color: GREEN }]} />
    </InsightCard>
  );
};

export const MoodInsight: React.FC = () => {
  const { moodLogs } = usePulse();
  const { labels, mood, energy, avg } = useMemo(() => {
    const keys = getDateRangeKeys(7);
    const by = new Map<string, { m: number[]; e: number[] }>();
    for (const l of moodLogs) {
      const b = by.get(l.dateKey) || { m: [], e: [] };
      b.m.push(l.mood);
      b.e.push(l.energy);
      by.set(l.dateKey, b);
    }
    const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
    const m = keys.map((k) => (by.has(k) ? mean(by.get(k)!.m) : null));
    const e = keys.map((k) => (by.has(k) ? mean(by.get(k)!.e) : null));
    const mm = m.filter((v): v is number => v !== null);
    return {
      labels: keys.map(formatAxisLabel),
      mood: m,
      energy: e,
      avg: mm.length ? Math.round(mean(mm) * 10) / 10 : null,
    };
  }, [moodLogs]);
  return (
    <InsightCard
      title="Mood & energy · 7 days"
      icon={<Smile className={ic} />}
      headline={avg === null ? '—' : <><AnimatedNumber value={avg} decimals={1} /><span className="text-base font-semibold ml-1">/ 5</span></>}
      sub="Green = mood · Lime = energy"
    >
      <LineChart labels={labels} series={[{ values: mood, color: GREEN }, { values: energy, color: LIME }]} />
    </InsightCard>
  );
};


/** Home: three animated progress rings for today. */
export const TodayInsight: React.FC = () => {
  const { medItems, medLogs, waterLogs, foodLogs, settings } = usePulse();
  const today = useMemo(() => {
    const key = getTodayKey();
    const m = computeMedStats(medItems, medLogs);
    const water = waterLogs.filter((w) => w.dateKey === key).reduce((a, b) => a + b.amountMl, 0);
    const cal = foodLogs.filter((f) => f.dateKey === key).reduce((a, b) => a + (b.calories || 0), 0);
    return { m, water, cal };
  }, [medItems, medLogs, waterLogs, foodLogs]);
  const waterGoal = settings.waterGoalMl || 2500;
  const calGoal = settings.calorieGoal || 2000;
  const rings = [
    { label: 'Meds', color: '#22c55e', p: today.m.todayTotal ? today.m.todayTaken / today.m.todayTotal : 0, text: `${today.m.todayTaken}/${today.m.todayTotal}` },
    { label: 'Water', color: '#34d399', p: today.water / waterGoal, text: `${Math.round((today.water / waterGoal) * 100)}%` },
    { label: 'Calories', color: '#a3e635', p: today.cal / calGoal, text: `${Math.round(today.cal)}` },
  ];
  return (
    <InsightCard title="Today's progress" icon={<Activity className={ic} />}>
      <div className="grid grid-cols-3 gap-2">
        {rings.map((r) => (
          <div key={r.label} className="flex flex-col items-center gap-1.5">
            <ProgressRing progress={r.p} color={r.color} size={78} stroke={8}>
              <span className="text-xs font-extrabold text-slate-900 dark:text-white tabular-nums">{r.text}</span>
            </ProgressRing>
            <span className="text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400">{r.label}</span>
          </div>
        ))}
      </div>
    </InsightCard>
  );
};
