import {
  buildBpSeries,
  buildCalorieSeries,
  buildGymSeries,
  buildMedAdherenceSeries,
  buildQuickRangeSummary,
  buildSleepSeries,
  buildWeightSeries,
} from './analytics';
import {
  calcBmi,
  computeBpSplitStats,
  computeMedStats,
  ENERGY_OPTIONS,
  formatDateTime,
  formatDuration,
  formatWater,
  getBpCategory,
  getExerciseMaxWeightMap,
  getLowStockMeds,
  getTodayKey,
  kgToDisplay,
  MOOD_OPTIONS,
  SLEEP_QUALITY_LABELS,
  SLOT_LABELS,
  weightUnitLabel,
} from './utils';
import type { PulseExportBundle } from './exportData';

export const ASSISTANT_SUGGESTIONS: string[] = [
  'Give me a full today summary',
  'How is my blood pressure this week?',
  'Did I take my meds & supplements today?',
  'How much protein & calories did I eat today?',
  'What are my gym PRs & recent workouts?',
  'How is my sleep & hydration?',
  'How is my weight & BMI trending?',
];

export function answerPulseQuestion(rawQuestion: string, data: PulseExportBundle): string {
  const q = rawQuestion.trim().toLowerCase();
  const unit = data.settings.unitSystem;
  const wLabel = weightUnitLabel(unit);
  const todayKey = getTodayKey();

  // Check if the user asked about a specific exercise name from their workout logs
  const maxMap = getExerciseMaxWeightMap(data.workoutLogs);
  for (const [exKey, maxKg] of maxMap.entries()) {
    if (exKey.length >= 3 && q.includes(exKey)) {
      const displayMax = kgToDisplay(maxKg, unit);
      let sessions = 0;
      let displayName = exKey;
      let lastText = '';
      for (const w of data.workoutLogs) {
        const match = w.exercises.find((e) => e.name.trim().toLowerCase() === exKey);
        if (match) {
          sessions++;
          if (displayName === exKey) displayName = match.name.trim();
          if (!lastText && match.sets.length > 0) {
            const bestSet = match.sets.reduce((a, b) => (b.weightKg > a.weightKg ? b : a), match.sets[0]);
            lastText = `${kgToDisplay(bestSet.weightKg, unit)} ${wLabel} × ${bestSet.reps} on ${formatDateTime(w.recordedAt)}`;
          }
        }
      }
      return `Your all-time PR for ${displayName} is ${displayMax} ${wLabel} across ${sessions} logged session${sessions === 1 ? '' : 's'}.${lastText ? ` Most recent best set: ${lastText}.` : ''}`;
    }
  }

  // 1. Full Today Summary
  if (
    q.includes('summary') ||
    q.includes('overview') ||
    q.includes('how am i') ||
    q === 'today' ||
    q.includes('full today')
  ) {
    const medStats = computeMedStats(data.medItems, data.medLogs);
    const lowStock = getLowStockMeds(data.medItems);
    const latestBp = data.bpLogs[0];
    const todayFood = data.foodLogs
      .filter((f) => f.dateKey === todayKey)
      .reduce(
        (acc, f) => ({ cal: acc.cal + f.calories, p: acc.p + f.proteinG }),
        { cal: 0, p: 0 }
      );
    const todayWater = data.waterLogs
      .filter((w) => w.dateKey === todayKey)
      .reduce((acc, w) => acc + w.amountMl, 0);
    const todaySteps = data.activityLogs
      .filter((a) => a.dateKey === todayKey)
      .reduce((acc, a) => acc + (a.steps || 0), 0);
    const latestSleep = data.sleepLogs[0];

    const lines: string[] = ['Here is your Pulse snapshot for today:'];
    lines.push(
      `• Meds & Supplements: ${medStats.todayTaken}/${medStats.todayTotal} taken (${medStats.adherencePct}%)${
        medStats.dueNowCount > 0 ? ` — ${medStats.dueNowCount} due now` : ''
      }`
    );
    if (lowStock.length > 0) {
      lines.push(
        `• Refill Alert: ${lowStock.map((l) => `${l.item.name} (${l.stockCount} left)`).join(', ')}`
      );
    }
    lines.push(
      latestBp
        ? `• Latest BP: ${latestBp.systolic}/${latestBp.diastolic} mmHg (${latestBp.pulse} bpm · ${getBpCategory(latestBp.systolic, latestBp.diastolic).label})`
        : '• Blood Pressure: No reading logged yet'
    );
    lines.push(
      `• Food: ${Math.round(todayFood.cal)} / ${data.settings.calorieGoal || 2000} kcal (${Math.round(todayFood.p)}g protein)`
    );
    lines.push(
      `• Water: ${formatWater(todayWater, unit)} / ${formatWater(data.settings.waterGoalMl || 2500, unit)}`
    );
    lines.push(
      `• Steps: ${todaySteps.toLocaleString()} / ${(data.settings.stepGoal || 8000).toLocaleString()}`
    );
    if (latestSleep) {
      lines.push(
        `• Latest Sleep: ${formatDuration(latestSleep.durationMin)} (${SLEEP_QUALITY_LABELS[latestSleep.quality] || `${latestSleep.quality}/5`})`
      );
    }
    return lines.join('\n');
  }

  // 2. Blood Pressure
  if (
    q.includes('bp') ||
    q.includes('blood pressure') ||
    q.includes('systolic') ||
    q.includes('diastolic') ||
    q.includes('pulse') ||
    q.includes('heart')
  ) {
    if (data.bpLogs.length === 0) {
      return 'You have not logged any blood pressure readings yet. Open the Vitals tab to add your first Sys / Dia / Pulse reading.';
    }
    const latest = data.bpLogs[0];
    const latestCat = getBpCategory(latest.systolic, latest.diastolic);
    const bp7 = buildBpSeries(data.bpLogs, 7);
    const bp30 = buildBpSeries(data.bpLogs, 30);
    const split30 = computeBpSplitStats(data.bpLogs, 30);

    const lines = [
      `Latest BP: ${latest.systolic}/${latest.diastolic} mmHg (${latest.pulse} bpm · ${latestCat.label})${
        latest.tags && latest.tags.length > 0 ? ` [${latest.tags.join(', ')}]` : ''
      } on ${formatDateTime(latest.recordedAt)}.`,
    ];
    if (bp7.avgSys !== null && bp7.avgDia !== null) {
      lines.push(
        `• 7-day average (${bp7.count} reading${bp7.count === 1 ? '' : 's'}): ${bp7.avgSys}/${bp7.avgDia} mmHg, ${bp7.avgPulse} bpm.`
      );
    }
    if (bp30.avgSys !== null && bp30.avgDia !== null && bp30.count > bp7.count) {
      lines.push(
        `• 30-day average (${bp30.count} readings): ${bp30.avgSys}/${bp30.avgDia} mmHg, ${bp30.avgPulse} bpm.`
      );
    }
    if (split30.morning.avgSys !== null || split30.evening.avgSys !== null) {
      const mPart =
        split30.morning.avgSys !== null
          ? `Morning ${split30.morning.avgSys}/${split30.morning.avgDia} (${split30.morning.count})`
          : null;
      const ePart =
        split30.evening.avgSys !== null
          ? `Evening ${split30.evening.avgSys}/${split30.evening.avgDia} (${split30.evening.count})`
          : null;
      lines.push(`• 30-day split: ${[mPart, ePart].filter(Boolean).join(' · ')}.`);
    }
    return lines.join('\n');
  }

  // 3. Meds & Supplements
  if (
    q.includes('med') ||
    q.includes('tablet') ||
    q.includes('pill') ||
    q.includes('supplement') ||
    q.includes('dose') ||
    q.includes('streak') ||
    q.includes('adherence') ||
    q.includes('refill') ||
    q.includes('stock')
  ) {
    const active = data.medItems.filter((m) => m.active);
    if (active.length === 0) {
      return 'You have no tablets or supplements scheduled yet. Add them in the Meds tab.';
    }
    const stats = computeMedStats(data.medItems, data.medLogs);
    const adh7 = buildMedAdherenceSeries(data.medItems, data.medLogs, 7);
    const lowStock = getLowStockMeds(data.medItems);

    const dueNames: string[] = [];
    for (const item of active) {
      for (const slot of item.slots) {
        if (!stats.logMap.get(`${todayKey}__${item.id}__${slot}`)) {
          dueNames.push(`${item.name} (${SLOT_LABELS[slot]})`);
        }
      }
    }

    const lines = [
      `Today: ${stats.todayTaken} of ${stats.todayTotal} doses taken (${stats.adherencePct}%). Current streak: ${stats.streak} day${stats.streak === 1 ? '' : 's'}.`,
    ];
    if (adh7.overallPct !== null) {
      lines.push(`• 7-day adherence: ${adh7.overallPct}%.`);
    }
    if (dueNames.length > 0) {
      lines.push(`• Remaining today: ${dueNames.slice(0, 6).join(', ')}.`);
    } else {
      lines.push('• You have completed every scheduled tablet and supplement for today!');
    }
    if (lowStock.length > 0) {
      lines.push(
        `• Refill soon: ${lowStock.map((l) => `${l.item.name} (${l.stockCount} left)`).join(', ')}.`
      );
    }
    return lines.join('\n');
  }

  // 4. Food, Calories & Macros
  if (
    q.includes('food') ||
    q.includes('calorie') ||
    q.includes('kcal') ||
    q.includes('protein') ||
    q.includes('carb') ||
    q.includes('fat') ||
    q.includes('macro') ||
    q.includes('meal') ||
    q.includes('eat') ||
    q.includes('ate') ||
    q.includes('nutrition') ||
    q.includes('diet') ||
    q.includes('breakfast') ||
    q.includes('lunch') ||
    q.includes('dinner') ||
    q.includes('fibre') ||
    q.includes('fiber') ||
    q.includes('sodium') ||
    q.includes('vitamin')
  ) {
    const todayLogs = data.foodLogs.filter((f) => f.dateKey === todayKey);
    const calGoal = data.settings.calorieGoal || 2000;
    const pGoal = data.settings.proteinGoalG || 120;
    const cGoal = data.settings.carbsGoalG || 220;
    const fGoal = data.settings.fatGoalG || 65;

    const totals = todayLogs.reduce(
      (acc, f) => ({
        cal: acc.cal + f.calories,
        p: acc.p + f.proteinG,
        c: acc.c + f.carbsG,
        f: acc.f + f.fatG,
      }),
      { cal: 0, p: 0, c: 0, f: 0 }
    );
    const cal7 = buildCalorieSeries(data.foodLogs, 7);

    const remCal = Math.round(calGoal - totals.cal);
    const remP = Math.max(0, Math.round(pGoal - totals.p));

    const lines = [
      `Today's Nutrition (${todayLogs.length} item${todayLogs.length === 1 ? '' : 's'}):`,
      `• Calories: ${Math.round(totals.cal)} / ${calGoal} kcal (${remCal >= 0 ? `${remCal} left` : `${Math.abs(remCal)} over`})`,
      `• Protein: ${Math.round(totals.p)} / ${pGoal}g (${remP}g left) · Carbs: ${Math.round(totals.c)}/${cGoal}g · Fat: ${Math.round(totals.f)}/${fGoal}g`,
    ];
    if (cal7.avgCal !== null) {
      lines.push(`• 7-day average: ${cal7.avgCal} kcal/day, ${cal7.avgProtein}g protein/day.`);
    }
    return lines.join('\n');
  }

  // 5. Gym & Workouts
  if (
    q.includes('gym') ||
    q.includes('workout') ||
    q.includes('lift') ||
    q.includes('pr') ||
    q.includes('record') ||
    q.includes('volume') ||
    q.includes('exercise')
  ) {
    if (data.workoutLogs.length === 0) {
      return 'No gym workouts logged yet. Start a session in the Gym tab to track sets, volume, and PRs.';
    }
    const latest = data.workoutLogs[0];
    const gym30 = buildGymSeries(data.workoutLogs, 30, unit);
    const topPrs = Array.from(maxMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([name, kg]) => `${name}: ${kgToDisplay(kg, unit)} ${wLabel}`);

    const lines = [
      `Last workout: ${latest.name} (${latest.durationMin}m, ${kgToDisplay(latest.totalVolumeKg, unit).toLocaleString()} ${wLabel}) on ${formatDateTime(latest.recordedAt)}.`,
      `• Last 30 days: ${gym30.totalSessions} session${gym30.totalSessions === 1 ? '' : 's'}, ${gym30.totalVolumeDisplay.toLocaleString()} ${wLabel} total volume${gym30.totalPrs > 0 ? `, ${gym30.totalPrs} PRs` : ''}.`,
    ];
    if (topPrs.length > 0) {
      lines.push(`• Top lifts: ${topPrs.join(' · ')}.`);
    }
    return lines.join('\n');
  }

  // 6. Sleep & Water / Hydration
  if (q.includes('sleep') || q.includes('slept') || q.includes('water') || q.includes('hydrat') || q.includes('drink')) {
    const todayWater = data.waterLogs
      .filter((w) => w.dateKey === todayKey)
      .reduce((acc, w) => acc + w.amountMl, 0);
    const waterGoal = data.settings.waterGoalMl || 2500;
    const sleep7 = buildSleepSeries(data.sleepLogs, 7);
    const quick7 = buildQuickRangeSummary(data.waterLogs, data.activityLogs, 7);
    const latestSleep = data.sleepLogs[0];

    const lines: string[] = [];
    if (q.includes('sleep') || q.includes('slept') || q.includes('hydrat')) {
      if (latestSleep) {
        lines.push(
          `• Latest Sleep (${latestSleep.dateKey}): ${formatDuration(latestSleep.durationMin)} · Quality ${latestSleep.quality}/5 (${SLEEP_QUALITY_LABELS[latestSleep.quality] || 'Rated'}).`
        );
      } else {
        lines.push('• Sleep: No sleep logs recorded yet.');
      }
      if (sleep7.avgMin !== null) {
        lines.push(
          `• 7-day Sleep avg: ${formatDuration(sleep7.avgMin)} (Goal: ${formatDuration(data.settings.sleepGoalMin || 480)}) · Avg quality ${sleep7.avgQuality}/5.`
        );
      }
    }
    if (q.includes('water') || q.includes('hydrat') || q.includes('drink')) {
      lines.push(
        `• Water Today: ${formatWater(todayWater, unit)} / ${formatWater(waterGoal, unit)} (${Math.round((todayWater / Math.max(1, waterGoal)) * 100)}%).`
      );
      if (quick7.avgWaterMl !== null) {
        lines.push(`• 7-day Water avg: ${formatWater(quick7.avgWaterMl, unit)}/day.`);
      }
    }
    return lines.join('\n');
  }

  // 7. Weight & BMI
  if (q.includes('weight') || q.includes('bmi') || q.includes('waist') || q.includes('body fat')) {
    if (data.weightLogs.length === 0) {
      return 'No weigh-ins logged yet. Open More → Weight & Body to log your first weigh-in.';
    }
    const latest = data.weightLogs[0];
    const bmi = calcBmi(latest.weightKg, data.settings.heightCm);
    const w30 = buildWeightSeries(data.weightLogs, 30, unit);

    const lines = [
      `Latest Weight: ${kgToDisplay(latest.weightKg, unit)} ${wLabel} on ${formatDateTime(latest.recordedAt)}.`,
    ];
    if (bmi) {
      lines.push(`• BMI: ${bmi.bmi} (${bmi.label}).`);
    } else {
      lines.push('• Set your height in Weight & Body or Settings to calculate BMI.');
    }
    if (w30.delta !== null) {
      lines.push(`• 30-day change: ${w30.delta > 0 ? '+' : ''}${w30.delta} ${wLabel}.`);
    }
    return lines.join('\n');
  }

  // 8. Steps & Cardio
  if (q.includes('step') || q.includes('walk') || q.includes('run') || q.includes('cardio')) {
    const todaySteps = data.activityLogs
      .filter((a) => a.dateKey === todayKey)
      .reduce((acc, a) => acc + (a.steps || 0), 0);
    const quick7 = buildQuickRangeSummary(data.waterLogs, data.activityLogs, 7);
    const lines = [
      `Steps today: ${todaySteps.toLocaleString()} / ${(data.settings.stepGoal || 8000).toLocaleString()}.`,
    ];
    if (quick7.avgSteps !== null) {
      lines.push(`• 7-day average: ${quick7.avgSteps.toLocaleString()} steps/day.`);
    }
    return lines.join('\n');
  }

  // 9. Mood & Symptoms
  if (q.includes('mood') || q.includes('energy') || q.includes('symptom') || q.includes('feel')) {
    if (data.moodLogs.length === 0) {
      return 'No mood check-ins logged yet. Open More → Mood & Symptoms to log how you feel.';
    }
    const latest = data.moodLogs[0];
    const mOpt = MOOD_OPTIONS.find((m) => m.value === latest.mood);
    const eOpt = ENERGY_OPTIONS.find((e) => e.value === latest.energy);
    const symCounts = new Map<string, number>();
    for (const log of data.moodLogs.slice(0, 30)) {
      for (const s of log.symptoms || []) {
        symCounts.set(s, (symCounts.get(s) || 0) + 1);
      }
    }
    const topSyms = Array.from(symCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([s, c]) => `${s} (${c}×)`);

    const lines = [
      `Latest check-in (${latest.dateKey}): Mood ${mOpt ? `${mOpt.emoji} ${mOpt.label}` : latest.mood}, Energy ${eOpt ? eOpt.label : latest.energy}.`,
    ];
    if (topSyms.length > 0) {
      lines.push(`• Recent frequent symptoms: ${topSyms.join(', ')}.`);
    }
    return lines.join('\n');
  }

  return 'I can answer questions strictly from your Pulse logs — try asking about your Blood Pressure, Meds & Supplements, Food & Protein, Gym PRs (or any exercise name), Sleep, Water, Weight & BMI, Steps, or Today’s Summary!';
}
