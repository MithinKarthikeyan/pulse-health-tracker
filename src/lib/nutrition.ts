import type { FoodCatalogItem, FoodLog, NutrientProfile, PortionUnit } from '../types';

export const NUTRIENT_KEYS: Array<keyof NutrientProfile> = [
  'calories',
  'proteinG',
  'carbsG',
  'fatG',
  'fibreG',
  'sugarG',
  'satFatG',
  'sodiumMg',
  'calciumMg',
  'ironMg',
  'potassiumMg',
  'magnesiumMg',
  'zincMg',
  'vitAUg',
  'vitB1Mg',
  'vitB2Mg',
  'vitB3Mg',
  'vitB5Mg',
  'vitB6Mg',
  'vitB7Ug',
  'vitB9Ug',
  'vitB12Ug',
  'vitCMg',
  'vitDUg',
  'vitEMg',
  'vitKUg',
];

export interface NutrientMeta {
  key: keyof NutrientProfile;
  label: string;
  unit: string;
  decimals: number;
}

export const NUTRIENT_GROUPS: Array<{ title: string; items: NutrientMeta[] }> = [
  {
    title: 'Macros & Fats',
    items: [
      { key: 'calories', label: 'Calories', unit: 'kcal', decimals: 0 },
      { key: 'proteinG', label: 'Protein', unit: 'g', decimals: 1 },
      { key: 'carbsG', label: 'Carbs', unit: 'g', decimals: 1 },
      { key: 'fatG', label: 'Fat', unit: 'g', decimals: 1 },
      { key: 'fibreG', label: 'Fibre', unit: 'g', decimals: 1 },
      { key: 'sugarG', label: 'Sugar', unit: 'g', decimals: 1 },
      { key: 'satFatG', label: 'Saturated Fat', unit: 'g', decimals: 2 },
    ],
  },
  {
    title: 'Minerals',
    items: [
      { key: 'sodiumMg', label: 'Sodium', unit: 'mg', decimals: 1 },
      { key: 'calciumMg', label: 'Calcium', unit: 'mg', decimals: 1 },
      { key: 'ironMg', label: 'Iron', unit: 'mg', decimals: 2 },
      { key: 'potassiumMg', label: 'Potassium', unit: 'mg', decimals: 1 },
      { key: 'magnesiumMg', label: 'Magnesium', unit: 'mg', decimals: 1 },
      { key: 'zincMg', label: 'Zinc', unit: 'mg', decimals: 2 },
    ],
  },
  {
    title: 'Vitamins',
    items: [
      { key: 'vitAUg', label: 'Vitamin A', unit: 'µg', decimals: 1 },
      { key: 'vitB1Mg', label: 'Vitamin B1 (Thiamine)', unit: 'mg', decimals: 2 },
      { key: 'vitB2Mg', label: 'Vitamin B2 (Riboflavin)', unit: 'mg', decimals: 2 },
      { key: 'vitB3Mg', label: 'Vitamin B3 (Niacin)', unit: 'mg', decimals: 2 },
      { key: 'vitB5Mg', label: 'Vitamin B5', unit: 'mg', decimals: 2 },
      { key: 'vitB6Mg', label: 'Vitamin B6', unit: 'mg', decimals: 2 },
      { key: 'vitB7Ug', label: 'Vitamin B7 (Biotin)', unit: 'µg', decimals: 1 },
      { key: 'vitB9Ug', label: 'Vitamin B9 (Folate)', unit: 'µg', decimals: 1 },
      { key: 'vitB12Ug', label: 'Vitamin B12', unit: 'µg', decimals: 2 },
      { key: 'vitCMg', label: 'Vitamin C', unit: 'mg', decimals: 1 },
      { key: 'vitDUg', label: 'Vitamin D', unit: 'µg', decimals: 2 },
      { key: 'vitEMg', label: 'Vitamin E', unit: 'mg', decimals: 2 },
      { key: 'vitKUg', label: 'Vitamin K', unit: 'µg', decimals: 1 },
    ],
  },
];

export function emptyNutrients(): NutrientProfile {
  return {
    calories: null,
    proteinG: null,
    carbsG: null,
    fatG: null,
    fibreG: null,
    sugarG: null,
    satFatG: null,
    sodiumMg: null,
    calciumMg: null,
    ironMg: null,
    potassiumMg: null,
    magnesiumMg: null,
    zincMg: null,
    vitAUg: null,
    vitB1Mg: null,
    vitB2Mg: null,
    vitB3Mg: null,
    vitB5Mg: null,
    vitB6Mg: null,
    vitB7Ug: null,
    vitB9Ug: null,
    vitB12Ug: null,
    vitCMg: null,
    vitDUg: null,
    vitEMg: null,
    vitKUg: null,
  };
}

export function scaleNutrients(per100g: NutrientProfile, grams: number): NutrientProfile {
  const factor = Math.max(0, grams) / 100;
  const out = emptyNutrients();
  for (const key of NUTRIENT_KEYS) {
    const v = per100g[key];
    out[key] = v === null || v === undefined ? null : Math.round(v * factor * 1000) / 1000;
  }
  return out;
}

export function sumNutrientsList(list: Array<NutrientProfile | undefined | null>): NutrientProfile {
  const out = emptyNutrients();
  for (const key of NUTRIENT_KEYS) {
    let sum = 0;
    let hasAny = false;
    for (const p of list) {
      if (!p) continue;
      const v = p[key];
      if (v !== null && v !== undefined && !Number.isNaN(v)) {
        sum += v;
        hasAny = true;
      }
    }
    out[key] = hasAny ? Math.round(sum * 1000) / 1000 : null;
  }
  return out;
}

export function formatNutrient(val: number | null | undefined, unit: string, decimals = 1): string {
  if (val === null || val === undefined || Number.isNaN(val)) {
    return 'not available';
  }
  const rounded = decimals === 0 ? Math.round(val) : Number(val.toFixed(decimals));
  return `${rounded.toLocaleString()} ${unit}`;
}

export const PORTION_UNIT_LABELS: Record<PortionUnit, string> = {
  g: 'Grams',
  katori: 'Katori',
  cup: 'Cup',
  piece: 'Piece',
};

export function getDefaultGramsPerUnit(
  item: { servingUnit?: string | null; servingGrams?: number | null },
  unit: PortionUnit
): number {
  if (unit === 'g') return 1;
  const su = (item.servingUnit || '').toLowerCase();
  const sg = item.servingGrams && item.servingGrams > 0 ? Math.round(item.servingGrams * 10) / 10 : null;

  if (unit === 'katori') {
    if (sg && (su.includes('katori') || su.includes('bowl'))) return sg;
    return 150;
  }
  if (unit === 'cup') {
    if (sg && (su.includes('cup') || su.includes('glass'))) return sg;
    return 240;
  }
  // piece
  if (
    sg &&
    (su.includes('idli') ||
      su.includes('dosa') ||
      su.includes('chapati') ||
      su.includes('roti') ||
      su.includes('piece') ||
      su.includes('vada') ||
      su.includes('paratha') ||
      su.includes('puri') ||
      su.includes('slice'))
  ) {
    return sg;
  }
  return sg || 50;
}

export function getDefaultPortionUnit(item: { servingUnit?: string | null }): PortionUnit {
  const su = (item.servingUnit || '').toLowerCase();
  if (
    su.includes('idli') ||
    su.includes('dosa') ||
    su.includes('chapati') ||
    su.includes('roti') ||
    su.includes('piece') ||
    su.includes('vada') ||
    su.includes('paratha') ||
    su.includes('puri') ||
    su.includes('slice')
  ) {
    return 'piece';
  }
  if (su.includes('katori') || su.includes('bowl')) return 'katori';
  if (su.includes('cup') || su.includes('glass')) return 'cup';
  return 'g';
}

// In-memory cache for offline INDB catalog
let indbCache: FoodCatalogItem[] | null = null;
let indbPromise: Promise<FoodCatalogItem[]> | null = null;

export async function loadIndbCatalog(): Promise<FoodCatalogItem[]> {
  if (indbCache) return indbCache;
  if (!indbPromise) {
    indbPromise = fetch('/data/indb.json')
      .then((r) => {
        if (!r.ok) throw new Error('Could not load Indian Nutrient Databank');
        return r.json();
      })
      .then((d) => {
        indbCache = Array.isArray(d.items) ? (d.items as FoodCatalogItem[]) : [];
        return indbCache;
      })
      .catch((err) => {
        indbPromise = null;
        throw err;
      });
  }
  return indbPromise;
}

const INDIAN_SYNONYMS: Record<string, string[]> = {
  curd: ['curd', 'dahi', 'yogurt', 'yoghurt'],
  dahi: ['dahi', 'curd', 'yogurt', 'yoghurt'],
  yogurt: ['yogurt', 'yoghurt', 'curd', 'dahi'],
  roti: ['roti', 'chapati', 'phulka'],
  chapati: ['chapati', 'roti', 'phulka'],
  chawal: ['chawal', 'rice'],
  rice: ['rice', 'chawal', 'bhaat'],
  idly: ['idli', 'idly'],
  dosai: ['dosa', 'dosai'],
  sambhar: ['sambar', 'sambhar'],
  dhal: ['dal', 'dhal', 'lentil'],
  dal: ['dal', 'dhal', 'lentil'],
  aloo: ['aloo', 'potato'],
  palak: ['palak', 'spinach'],
  ghee: ['ghee', 'clarified butter'],
};

export function searchIndb(items: FoodCatalogItem[], rawQuery: string, limit = 25): FoodCatalogItem[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return items.slice(0, limit);

  const tokens = q.split(/\s+/).filter(Boolean);
  const expandedGroups = tokens.map((tok) => INDIAN_SYNONYMS[tok] || [tok]);

  const scored: Array<{ item: FoodCatalogItem; score: number }> = [];
  for (const item of items) {
    const nl = item.name.toLowerCase();
    const cl = item.code.toLowerCase();
    const matchesAll = expandedGroups.every((alts) => alts.some((a) => nl.includes(a) || cl.includes(a)));
    if (!matchesAll) continue;

    let score = 0;
    if (nl === q) score += 100;
    else if (nl.startsWith(q)) score += 60;
    else if (nl.includes(q)) score += 35;
    else score += 15;
    if (item.source === 'INDB (Recipes)') score += 5;
    // Prefer shorter, cleaner primary matches (e.g. "Idli" over "Instant idli...")
    score -= Math.min(20, nl.length * 0.25);

    scored.push({ item, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.item);
}

async function parseJsonSafe(res: Response): Promise<Record<string, unknown>> {
  try {
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export async function searchUsdaFoods(query: string): Promise<FoodCatalogItem[]> {
  const res = await fetch(`/api/food/usda?q=${encodeURIComponent(query.trim())}`);
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'USDA search failed. Please try again.');
  }
  return Array.isArray(data.items) ? (data.items as FoodCatalogItem[]) : [];
}

export async function searchOpenFoodFacts(query: string): Promise<FoodCatalogItem[]> {
  const res = await fetch(`/api/food/off?q=${encodeURIComponent(query.trim())}`);
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error(
      typeof data.error === 'string' ? data.error : 'Open Food Facts search failed. Please try again.'
    );
  }
  return Array.isArray(data.items) ? (data.items as FoodCatalogItem[]) : [];
}

export async function lookupBarcodeFood(barcode: string): Promise<FoodCatalogItem> {
  const clean = barcode.trim().replace(/\D/g, '');
  if (clean.length < 6 || clean.length > 16) {
    throw new Error('Please enter or scan a valid 6–16 digit barcode.');
  }
  const res = await fetch(`/api/food/barcode/${encodeURIComponent(clean)}`);
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.item) {
    throw new Error(
      typeof data.error === 'string'
        ? data.error
        : `No product found on Open Food Facts for barcode ${clean}.`
    );
  }
  return data.item as FoodCatalogItem;
}

export interface MicronutrientTarget {
  key: keyof NutrientProfile;
  label: string;
  target: number;
  unit: string;
  decimals: number;
  kind: 'min' | 'max'; // 'max' for Sodium (< 2000 mg BP-aware cap), 'min' for beneficial nutrients
}

// Standard Indian ICMR-NIN adult daily reference targets (with WHO/ICMR 2,000 mg sodium cap for BP health)
export const ICMR_RDA_TARGETS: MicronutrientTarget[] = [
  { key: 'fibreG', label: 'Dietary Fibre', target: 30, unit: 'g', decimals: 1, kind: 'min' },
  { key: 'sodiumMg', label: 'Sodium (BP Limit)', target: 2000, unit: 'mg', decimals: 0, kind: 'max' },
  { key: 'calciumMg', label: 'Calcium', target: 1000, unit: 'mg', decimals: 0, kind: 'min' },
  { key: 'ironMg', label: 'Iron', target: 19, unit: 'mg', decimals: 1, kind: 'min' },
  { key: 'potassiumMg', label: 'Potassium', target: 3500, unit: 'mg', decimals: 0, kind: 'min' },
  { key: 'magnesiumMg', label: 'Magnesium', target: 440, unit: 'mg', decimals: 0, kind: 'min' },
  { key: 'zincMg', label: 'Zinc', target: 17, unit: 'mg', decimals: 1, kind: 'min' },
  { key: 'vitCMg', label: 'Vitamin C', target: 80, unit: 'mg', decimals: 1, kind: 'min' },
  { key: 'vitDUg', label: 'Vitamin D', target: 15, unit: 'µg', decimals: 1, kind: 'min' },
  { key: 'vitB12Ug', label: 'Vitamin B12', target: 2.2, unit: 'µg', decimals: 2, kind: 'min' },
  { key: 'vitB9Ug', label: 'Folate (Vit B9)', target: 300, unit: 'µg', decimals: 0, kind: 'min' },
  { key: 'vitAUg', label: 'Vitamin A', target: 1000, unit: 'µg', decimals: 0, kind: 'min' },
];

export function buildRecentFoodCatalogItems(foodLogs: FoodLog[], limit = 8): FoodCatalogItem[] {
  const seen = new Set<string>();
  const out: FoodCatalogItem[] = [];
  for (const log of foodLogs) {
    const key = log.name.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    const grams = log.grams && log.grams > 0 ? log.grams : 100;
    const baseNutrients: NutrientProfile = log.nutrients
      ? log.nutrients
      : {
          ...emptyNutrients(),
          calories: log.calories,
          proteinG: log.proteinG,
          carbsG: log.carbsG,
          fatG: log.fatG,
        };
    const per100g = scaleNutrients(baseNutrients, (100 / grams) * 100);
    seen.add(key);
    out.push({
      id: `recent:${log.id}`,
      code: log.sourceCode || 'RECENT',
      name: log.name,
      source: log.source || 'Recent Log',
      servingUnit: log.portion || null,
      servingGrams: log.grams && log.grams > 0 ? log.grams : null,
      per100g,
    });
    if (out.length >= limit) break;
  }
  return out;
}
