import { describe, expect, test } from 'bun:test';
import fs from 'fs';
import path from 'path';
import {
  calcBmi,
  computeBpSplitStats,
  computeDurationFromTimes,
  computeMedStats,
  displayToCm,
  displayToKg,
  displayToMl,
  formatDuration,
  formatFriendlyDateKey,
  formatWater,
  getBpCategory,
  getDateKey,
  getExerciseHistoryMap,
  getExerciseMaxWeightMap,
  getLowStockMeds,
  getTodayKey,
  isWaterBehindPace,
  kgToDisplay,
  mlToDisplay,
  shiftDateKey,
  sugarDisplay,
} from '../src/lib/utils';
import {
  buildRecentFoodCatalogItems,
  emptyNutrients,
  formatNutrient,
  getDefaultGramsPerUnit,
  getDefaultPortionUnit,
  ICMR_RDA_TARGETS,
  scaleNutrients,
  searchIndb,
  sumNutrientsList,
} from '../src/lib/nutrition';
import {
  decodeBarcodeFromImageData,
  decodeEanRuns,
  isValidGs1Checksum,
} from '../src/lib/barcode';
import {
  buildBpSeries,
  buildCalorieSeries,
  buildGymSeries,
  buildMedAdherenceSeries,
  buildQuickRangeSummary,
  buildSleepSeries,
  buildWeightSeries,
} from '../src/lib/analytics';
import { parsePulseBackupJson } from '../src/lib/exportData';
import { buildPulseIcsContent } from '../src/lib/reminders';
import { answerPulseQuestion } from '../src/lib/assistant';
import type {
  BpLog,
  FoodCatalogItem,
  MedItem,
  MedLog,
  UserSettings,
  WorkoutLog,
} from '../src/types';

const baseSettings: UserSettings = {
  ownerId: 'uid1',
  theme: 'light',
  unitSystem: 'metric',
  showBloodSugar: false,
  stepGoal: 8000,
  calorieGoal: 2000,
  proteinGoalG: 120,
  carbsGoalG: 220,
  fatGoalG: 65,
  waterGoalMl: 2500,
  sleepGoalMin: 480,
  heightCm: 175,
  updatedAt: '2026-12-29T10:00:00.000Z',
};

// Helper to synthesize EAN-13 run-lengths for testing the 1D barcode engine
function encodeEan13Runs(code13: string, scale = 3): number[] {
  const L: Record<number, number[]> = {
    0: [3, 2, 1, 1],
    1: [2, 2, 2, 1],
    2: [2, 1, 2, 2],
    3: [1, 4, 1, 1],
    4: [1, 1, 3, 2],
    5: [1, 2, 3, 1],
    6: [1, 1, 1, 4],
    7: [1, 3, 1, 2],
    8: [1, 2, 1, 3],
    9: [3, 1, 1, 2],
  };
  const G: Record<number, number[]> = {
    0: [1, 1, 2, 3],
    1: [1, 2, 2, 2],
    2: [2, 2, 1, 2],
    3: [1, 1, 4, 1],
    4: [2, 3, 1, 1],
    5: [1, 3, 2, 1],
    6: [4, 1, 1, 1],
    7: [2, 1, 3, 1],
    8: [3, 1, 2, 1],
    9: [2, 1, 1, 3],
  };
  const PARITY: Record<number, string> = {
    0: 'LLLLLL',
    1: 'LLGLGG',
    2: 'LLGGLG',
    3: 'LLGGGL',
    4: 'LGLLGG',
    5: 'LGGLLG',
    6: 'LGGGLL',
    7: 'LGLGLG',
    8: 'LGLGGL',
    9: 'LGGLGL',
  };
  const digits = code13.split('').map(Number);
  const first = digits[0];
  const pat = PARITY[first];
  const runs: number[] = [10, 1, 1, 1]; // leading quiet zone (white=10) + start guard 1-1-1
  for (let i = 0; i < 6; i++) {
    const d = digits[i + 1];
    runs.push(...(pat[i] === 'L' ? L[d] : G[d]));
  }
  runs.push(1, 1, 1, 1, 1); // center guard
  for (let i = 0; i < 6; i++) {
    const d = digits[i + 7];
    runs.push(...L[d]); // R-codes have same run-lengths as L-codes
  }
  runs.push(1, 1, 1, 10); // end guard + trailing quiet zone
  return runs.map((r) => r * scale);
}

describe('utils.ts core calculations & new improvements', () => {
  test('BP categories match AHA ranges', () => {
    expect(getBpCategory(85, 55).label).toBe('Low');
    expect(getBpCategory(115, 75).label).toBe('Normal');
    expect(getBpCategory(125, 78).label).toBe('Elevated');
    expect(getBpCategory(135, 82).label).toBe('High (Stage 1)');
    expect(getBpCategory(145, 95).label).toBe('High (Stage 2)');
  });

  test('Date navigation shifts across month/year boundaries & formats friendly labels', () => {
    expect(shiftDateKey('2026-01-01', -1)).toBe('2025-12-31');
    expect(shiftDateKey('2026-02-28', 1)).toBe('2026-03-01');
    const today = getTodayKey();
    expect(formatFriendlyDateKey(today)).toBe('Today');
    expect(formatFriendlyDateKey(shiftDateKey(today, -1))).toBe('Yesterday');
  });

  test('BP Morning vs Evening split respects explicit tags and time-of-day fallback', () => {
    const now = new Date();
    const morningIso = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 8, 15).toISOString();
    const eveningIso = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 20, 30).toISOString();
    const logs: BpLog[] = [
      { id: '1', ownerId: 'u', systolic: 118, diastolic: 76, pulse: 66, recordedAt: morningIso },
      { id: '2', ownerId: 'u', systolic: 132, diastolic: 84, pulse: 74, recordedAt: eveningIso },
      // Explicit Morning tag on a 13:00 reading overrides hour >= 12
      {
        id: '3',
        ownerId: 'u',
        systolic: 122,
        diastolic: 78,
        pulse: 68,
        tags: ['Morning', 'After Meds'],
        recordedAt: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 13, 0).toISOString(),
      },
    ];
    const split = computeBpSplitStats(logs, 30);
    expect(split.overall.count).toBe(3);
    expect(split.morning.count).toBe(2);
    expect(split.morning.avgSys).toBe(120);
    expect(split.evening.count).toBe(1);
    expect(split.evening.avgSys).toBe(132);
    expect(split.minSys).toBe(118);
    expect(split.maxSys).toBe(132);
  });

  test('Low-stock medication detector flags items near depletion', () => {
    const meds: MedItem[] = [
      {
        id: 'm1',
        ownerId: 'u',
        name: 'Amlodipine',
        category: 'tablet',
        dosage: '5 mg',
        slots: ['morning'],
        timing: 'after_food',
        active: true,
        stockCount: 4,
        refillThreshold: 5,
        createdAt: '2026-12-01T00:00:00.000Z',
      },
      {
        id: 'm2',
        ownerId: 'u',
        name: 'Omega 3',
        category: 'supplement',
        dosage: '1 cap',
        slots: ['morning', 'night'],
        timing: 'with_food',
        active: true,
        stockCount: 40, // 20 days left -> plenty
        refillThreshold: 5,
        createdAt: '2026-12-01T00:00:00.000Z',
      },
    ];
    const low = getLowStockMeds(meds);
    expect(low.length).toBe(1);
    expect(low[0].item.name).toBe('Amlodipine');
    expect(low[0].daysLeft).toBe(4);
  });

  test('Gym progressive overload history map tracks last session sets and all-time PR', () => {
    const workouts: WorkoutLog[] = [
      // Sorted newest -> oldest
      {
        id: 'w2',
        ownerId: 'u',
        name: 'Push B',
        durationMin: 45,
        totalVolumeKg: 1000,
        recordedAt: '2026-12-28T10:00:00.000Z',
        exercises: [
          {
            name: 'Bench Press',
            sets: [
              { weightKg: 60, reps: 10 },
              { weightKg: 60, reps: 9 },
            ],
          },
        ],
      },
      {
        id: 'w1',
        ownerId: 'u',
        name: 'Push A',
        durationMin: 45,
        totalVolumeKg: 1000,
        recordedAt: '2026-12-20T10:00:00.000Z',
        exercises: [
          {
            name: 'bench press',
            sets: [{ weightKg: 67.5, reps: 5, isPr: true }],
          },
        ],
      },
    ];
    const map = getExerciseHistoryMap(workouts);
    const bench = map.get('bench press')!;
    expect(bench).toBeDefined();
    expect(bench.lastSets.length).toBe(2);
    expect(bench.lastSets[0].weightKg).toBe(60);
    expect(bench.maxWeightKg).toBe(67.5);
  });

  test('BMI, Sleep duration, Unit conversions, Water pace & Med stats', () => {
    expect(calcBmi(70, 175)?.bmi).toBe(22.9);
    expect(calcBmi(70, undefined)).toBeNull();
    expect(computeDurationFromTimes('23:00', '07:00')).toBe(480);
    expect(kgToDisplay(100, 'imperial')).toBe(220.5);
    expect(displayToKg(220.462, 'imperial')).toBe(100);
    expect(mlToDisplay(2500, 'metric')).toBe(2500);
    expect(displayToMl(8, 'imperial')).toBe(237);
    expect(formatWater(2500, 'metric')).toBe('2,500 ml');
    expect(displayToCm(70, 'imperial')).toBe(177.8);
    expect(sugarDisplay(108, 'imperial')).toBe('6.0 mmol/L');
    expect(formatDuration(455)).toBe('7h 35m');
    expect(isWaterBehindPace(500, 2500, new Date('2026-12-29T13:00:00'))).toBe(true);

    const today = getDateKey();
    const items: MedItem[] = [
      {
        id: 'm1',
        ownerId: 'u',
        name: 'Vit D3',
        category: 'supplement',
        dosage: '1000 IU',
        slots: ['morning'],
        timing: 'after_food',
        active: true,
        createdAt: '2026-12-01T00:00:00.000Z',
      },
    ];
    const logs: MedLog[] = [
      {
        id: 'l1',
        ownerId: 'u',
        medItemId: 'm1',
        medName: 'Vit D3',
        category: 'supplement',
        dateKey: today,
        slot: 'morning',
        status: 'taken',
        loggedAt: new Date().toISOString(),
      },
    ];
    expect(computeMedStats(items, logs).adherencePct).toBe(100);
  });
});

describe('barcode.ts 1D GS1 EAN-13 / UPC-A / EAN-8 decoder', () => {
  test('Validates GS1 checksums accurately and rejects corrupted digits', () => {
    expect(isValidGs1Checksum('3017620422003')).toBe(true); // EAN-13 (Nutella)
    expect(isValidGs1Checksum('8901063092617')).toBe(true); // Indian GS1 890 prefix
    expect(isValidGs1Checksum('036000291452')).toBe(true); // 12-digit UPC-A
    expect(isValidGs1Checksum('96385074')).toBe(true); // 8-digit EAN-8
    expect(isValidGs1Checksum('3017620422004')).toBe(false);
    expect(isValidGs1Checksum('12345')).toBe(false);
  });

  test('Decodes normal AND upside-down EAN-13 run-lengths + synthetic RGBA ImageData', () => {
    const runs = encodeEan13Runs('8901063092617', 4);
    // Starts with white quiet zone -> startsWithDark = false
    expect(decodeEanRuns(runs, false)).toBe('8901063092617');
    // Upside-down (180° rotated) scanline!
    const reversed = [...runs].reverse();
    expect(decodeEanRuns(reversed, false)).toBe('8901063092617');

    // Render synthetic barcode into RGBA ImageData (height 40) and decode end-to-end
    const totalWidth = runs.reduce((a, b) => a + b, 0);
    const height = 40;
    const rgba = new Uint8ClampedArray(totalWidth * height * 4);
    for (let y = 0; y < height; y++) {
      let x = 0;
      let isDark = false; // starts with white quiet zone
      for (const len of runs) {
        const val = isDark ? 15 : 245;
        for (let k = 0; k < len; k++) {
          const idx = (y * totalWidth + x) * 4;
          rgba[idx] = val;
          rgba[idx + 1] = val;
          rgba[idx + 2] = val;
          rgba[idx + 3] = 255;
          x++;
        }
        isDark = !isDark;
      }
    }
    const decoded = decodeBarcodeFromImageData({
      data: rgba,
      width: totalWidth,
      height,
    } as ImageData);
    expect(decoded).toBe('8901063092617');
  });
});

describe('nutrition.ts, ICMR-NIN RDA targets & INDB dataset', () => {
  const rawIndb = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), 'public/data/indb.json'), 'utf8')
  );
  const items: FoodCatalogItem[] = rawIndb.items;

  test('INDB loads all 1,212 foods & recipes with valid structure', () => {
    expect(items.length).toBeGreaterThan(1200);
    for (const keyFood of ['idli', 'dosa', 'sambar', 'rice', 'chapati', 'curd']) {
      const hits = searchIndb(items, keyFood, 5);
      expect(hits.length).toBeGreaterThan(0);
      expect(hits[0].source.startsWith('INDB')).toBe(true);
    }
  });

  test('Never turns null nutrients into zero on scale, sum, or recent-food conversion', () => {
    const p = emptyNutrients();
    p.calories = 150;
    p.proteinG = 5;
    p.vitB12Ug = null;
    const scaled = scaleNutrients(p, 50);
    expect(scaled.calories).toBe(75);
    expect(scaled.vitB12Ug).toBeNull();
    expect(formatNutrient(scaled.vitB12Ug, 'µg', 2)).toBe('not available');

    const summed = sumNutrientsList([scaled, emptyNutrients()]);
    expect(summed.calories).toBe(75);
    expect(summed.vitB12Ug).toBeNull();

    const recents = buildRecentFoodCatalogItems([
      {
        id: 'f1',
        ownerId: 'u',
        dateKey: '2026-12-29',
        mealSlot: 'breakfast',
        name: 'Idli',
        grams: 50,
        calories: 75,
        proteinG: 2.5,
        carbsG: 15,
        fatG: 0.5,
        nutrients: scaled,
        recordedAt: '2026-12-29T08:00:00.000Z',
      },
      // Duplicate name should deduplicate
      {
        id: 'f2',
        ownerId: 'u',
        dateKey: '2026-12-28',
        mealSlot: 'breakfast',
        name: 'idli',
        grams: 50,
        calories: 75,
        proteinG: 2.5,
        carbsG: 15,
        fatG: 0.5,
        nutrients: scaled,
        recordedAt: '2026-12-28T08:00:00.000Z',
      },
    ]);
    expect(recents.length).toBe(1);
    expect(recents[0].per100g.calories).toBe(150);
    expect(recents[0].per100g.vitB12Ug).toBeNull();
    expect(ICMR_RDA_TARGETS.find((t) => t.key === 'sodiumMg')?.kind).toBe('max');
    expect(ICMR_RDA_TARGETS.find((t) => t.key === 'sodiumMg')?.target).toBe(2000);
  });

  test('Default portion units & serving weights work for Indian staples', () => {
    const idli = searchIndb(items, 'idli', 5).find((i) => i.name.toLowerCase() === 'idli')!;
    expect(idli).toBeDefined();
    expect(getDefaultPortionUnit(idli)).toBe('piece');
    expect(getDefaultGramsPerUnit(idli, 'piece')).toBeCloseTo(25.1, 0);
  });
});

describe('reminders.ts (.ics RFC 5545 edge cases)', () => {
  test('Generates valid VCALENDAR with CRLF and handles midnight/late-night times', () => {
    const ics = buildPulseIcsContent(
      [],
      {
        ...baseSettings,
        morningMedTime: '00:15',
        nightMedTime: '23:50',
        bpReminderTime: '08:30',
        waterReminderTimes: ['11:00', '15:00'],
      },
      ['meds', 'bp', 'water']
    );
    expect(ics.includes('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics).toContain('T001500');
    const nightBlock = ics.split('BEGIN:VEVENT').find((b) => b.includes('T235000')) || '';
    const startMatch = /DTSTART:(\d{8})T(\d{6})/.exec(nightBlock);
    const endMatch = /DTEND:(\d{8})T(\d{6})/.exec(nightBlock);
    expect(Number(endMatch![1])).toBeGreaterThan(Number(startMatch![1]));
  });
});

describe('analytics.ts, exportData.ts & assistant.ts', () => {
  const today = getDateKey();
  const nowIso = new Date().toISOString();
  const bundle = {
    settings: baseSettings,
    medItems: [
      {
        id: 'm1',
        ownerId: 'u',
        name: 'Amlodipine',
        category: 'tablet' as const,
        dosage: '5mg',
        slots: ['morning' as const],
        timing: 'after_food' as const,
        active: true,
        stockCount: 3,
        refillThreshold: 5,
        createdAt: nowIso,
      },
    ],
    medLogs: [],
    bpLogs: [
      {
        id: 'b1',
        ownerId: 'u',
        systolic: 118,
        diastolic: 76,
        pulse: 68,
        tags: ['Morning'],
        recordedAt: nowIso,
      },
    ],
    sugarLogs: [],
    workoutTemplates: [],
    workoutLogs: [
      {
        id: 'w1',
        ownerId: 'u',
        name: 'Push Day',
        durationMin: 45,
        totalVolumeKg: 2400,
        recordedAt: nowIso,
        exercises: [{ name: 'Bench Press', sets: [{ weightKg: 80, reps: 8, isPr: true }] }],
      },
    ],
    activityLogs: [{ id: 'a1', ownerId: 'u', dateKey: today, steps: 6500, cardioMinutes: 0, recordedAt: nowIso }],
    foodLogs: [
      {
        id: 'f1',
        ownerId: 'u',
        dateKey: today,
        mealSlot: 'breakfast' as const,
        name: 'Idli',
        calories: 200,
        proteinG: 8,
        carbsG: 36,
        fatG: 2,
        recordedAt: nowIso,
      },
    ],
    savedMeals: [],
    waterLogs: [{ id: 'wa1', ownerId: 'u', dateKey: today, amountMl: 1500, recordedAt: nowIso }],
    sleepLogs: [{ id: 's1', ownerId: 'u', dateKey: today, durationMin: 450, quality: 4, recordedAt: nowIso }],
    weightLogs: [{ id: 'we1', ownerId: 'u', weightKg: 72.5, recordedAt: nowIso }],
    moodLogs: [{ id: 'mo1', ownerId: 'u', dateKey: today, mood: 4, energy: 4, symptoms: ['Fatigue'], recordedAt: nowIso }],
  };

  test('Analytics builders & Backup JSON parser', () => {
    expect(buildBpSeries(bundle.bpLogs, 7).avgSys).toBe(118);
    expect(buildWeightSeries(bundle.weightLogs, 30, 'metric').latest).toBe(72.5);
    expect(buildCalorieSeries(bundle.foodLogs, 7).avgCal).toBe(200);
    expect(buildSleepSeries(bundle.sleepLogs, 7).avgMin).toBe(450);
    expect(buildGymSeries(bundle.workoutLogs, 30, 'metric').totalSessions).toBe(1);
    expect(buildQuickRangeSummary(bundle.waterLogs, bundle.activityLogs, 7).avgSteps).toBe(6500);
    expect(getExerciseMaxWeightMap(bundle.workoutLogs).get('bench press')).toBe(80);

    const valid = parsePulseBackupJson(JSON.stringify({ app: 'Pulse', ...bundle }));
    expect(valid.totalRecords).toBe(9);
  });

  test('Assistant includes BP split, refill alerts, and clean PR answers', () => {
    const todayReply = answerPulseQuestion('Give me a full today summary', bundle);
    expect(todayReply).toContain('118/76');
    expect(todayReply).toContain('Amlodipine (3 left)');

    const bpReply = answerPulseQuestion('How is my blood pressure?', bundle);
    expect(bpReply).toContain('Morning 118/76');

    const medReply = answerPulseQuestion('Do I need any med refill?', bundle);
    expect(medReply).toContain('Refill soon: Amlodipine (3 left)');

    const prReply = answerPulseQuestion('What is my bench press PR?', bundle);
    expect(prReply).toContain('80 kg');
    expect(prReply).not.toContain('**');
  });
});
