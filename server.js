import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const distDir = path.join(__dirname, 'dist');

app.disable('x-powered-by');

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

function roundOpt(val, decimals = 4) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return null;
  const f = Math.pow(10, decimals);
  return Math.round(Number(val) * f) / f;
}

function cleanOffProductName(rawName) {
  if (!rawName || typeof rawName !== 'string') return 'Packaged Food';
  const parts = rawName
    .split(/\s+-\s+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length <= 1) return rawName.trim();
  const seen = new Set();
  const deduped = [];
  for (const p of parts) {
    const k = p.toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      deduped.push(p);
    }
  }
  return deduped.join(' - ');
}

function cleanOffBrands(brands) {
  const list = Array.isArray(brands)
    ? brands
    : typeof brands === 'string'
    ? brands.split(',')
    : [];
  const seen = new Set();
  const out = [];
  for (const b of list) {
    const clean = String(b).replace(/^[a-z]{2}:/i, '').trim();
    if (!clean) continue;
    const k = clean.toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      out.push(clean);
    }
  }
  return out.join(', ');
}

function mapUsdaFood(f) {
  const map = new Map();
  for (const n of f.foodNutrients || []) {
    if (n.nutrientId !== undefined && n.value !== undefined && n.value !== null) {
      map.set(Number(n.nutrientId), {
        value: Number(n.value),
        unit: String(n.unitName || '').toUpperCase(),
      });
    }
  }
  const get = (...ids) => {
    for (const id of ids) {
      if (map.has(id)) return roundOpt(map.get(id).value);
    }
    return null;
  };
  const getKcal = () => {
    for (const id of [1008, 2047, 2048]) {
      const entry = map.get(id);
      if (entry && (!entry.unit || entry.unit === 'KCAL')) {
        return roundOpt(entry.value);
      }
    }
    return null;
  };
  const getVitDUg = () => {
    const ug = map.get(1114);
    if (ug) return roundOpt(ug.value);
    const iu = map.get(1110);
    if (iu) return roundOpt(iu.unit === 'UG' ? iu.value : iu.value / 40);
    return null;
  };

  const per100g = {
    calories: getKcal(),
    proteinG: get(1003),
    carbsG: get(1005),
    fatG: get(1004),
    fibreG: get(1079),
    sugarG: get(2000, 1063),
    satFatG: get(1258),
    sodiumMg: get(1093),
    calciumMg: get(1087),
    ironMg: get(1089),
    potassiumMg: get(1092),
    magnesiumMg: get(1090),
    zincMg: get(1095),
    vitAUg: get(1106),
    vitB1Mg: get(1165),
    vitB2Mg: get(1166),
    vitB3Mg: get(1167),
    vitB5Mg: get(1170),
    vitB6Mg: get(1175),
    vitB7Ug: get(1176),
    vitB9Ug: get(1177, 1190),
    vitB12Ug: get(1178),
    vitCMg: get(1162),
    vitDUg: getVitDUg(),
    vitEMg: get(1109),
    vitKUg: get(1185),
  };

  let servingUnit = f.householdServingFullText || null;
  let servingGrams =
    f.servingSize && f.servingSizeUnit && String(f.servingSizeUnit).toLowerCase() === 'g'
      ? roundOpt(f.servingSize, 1)
      : null;

  // Whole foods (Foundation / SR Legacy / Survey FNDDS) store portions in foodMeasures
  if (!servingGrams && Array.isArray(f.foodMeasures) && f.foodMeasures.length > 0) {
    const sortedMeasures = [...f.foodMeasures]
      .filter(
        (m) =>
          m &&
          Number(m.gramWeight) > 0 &&
          m.disseminationText &&
          !/quantity not specified/i.test(String(m.disseminationText))
      )
      .sort((a, b) => (Number(a.rank) || 999) - (Number(b.rank) || 999));
    if (sortedMeasures.length > 0) {
      servingUnit = String(sortedMeasures[0].disseminationText).trim();
      servingGrams = roundOpt(sortedMeasures[0].gramWeight, 1);
    }
  }

  return {
    id: `usda:${f.fdcId}`,
    code: `FDC:${f.fdcId}`,
    name: f.brandOwner ? `${f.description} (${f.brandOwner})` : f.description,
    source: `USDA FoodData Central (${f.dataType || 'FDC'})`,
    servingUnit,
    servingGrams,
    per100g,
  };
}

// Health check endpoint (Cloud Run reserves /healthz)
app.get('/api/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

// USDA FoodData Central search proxy (free public API)
app.get('/api/food/usda', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q || q.length > 100) {
    return res.status(400).json({ error: 'Query must be 1-100 characters.' });
  }
  const apiKey = process.env.USDA_API_KEY || 'DEMO_KEY';
  const endpoint = `https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${encodeURIComponent(apiKey)}`;

  const queryUsda = async (body) => {
    const r = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(9000),
    });
    if (!r.ok) {
      const err = new Error(`USDA FoodData Central returned ${r.status}`);
      err.status = r.status;
      throw err;
    }
    const data = await r.json();
    return Array.isArray(data.foods) ? data.foods : [];
  };

  try {
    // Prefer lab-analyzed reference foods (Foundation, SR Legacy, Survey FNDDS) for complete micronutrients
    const refFoods = await queryUsda({
      query: q,
      dataType: ['Foundation', 'SR Legacy', 'Survey (FNDDS)'],
      pageSize: 12,
    });

    const combined = [...refFoods];
    if (combined.length < 6) {
      try {
        const brandedFoods = await queryUsda({ query: q, pageSize: 12 });
        const seenIds = new Set(combined.map((f) => f.fdcId));
        for (const f of brandedFoods) {
          if (!seenIds.has(f.fdcId) && combined.length < 12) {
            seenIds.add(f.fdcId);
            combined.push(f);
          }
        }
      } catch {
        // Keep reference foods if fallback request fails or hits DEMO_KEY rate limit
      }
    }

    res.setHeader('Cache-Control', 'no-store');
    res.json({ items: combined.map(mapUsdaFood) });
  } catch (err) {
    const status = err && typeof err.status === 'number' ? err.status : 502;
    res.status(status).json({
      error: err instanceof Error ? err.message : 'Could not reach USDA FoodData Central',
    });
  }
});

function mapOffProduct(p) {
  const nut = p.nutriments || {};
  const num = (key, mult = 1) => {
    const v = nut[key];
    if (v === undefined || v === null || v === '') return null;
    const parsed = Number(v);
    return Number.isNaN(parsed) ? null : roundOpt(parsed * mult);
  };

  // Open Food Facts stores *_100g in grams for minerals/vitamins unless *_value/unit differs;
  // energy-kcal_100g is kcal; sodium_100g, calcium_100g, iron_100g, potassium_100g, magnesium_100g, zinc_100g are in grams.
  const per100g = {
    calories: num('energy-kcal_100g'),
    proteinG: num('proteins_100g'),
    carbsG: num('carbohydrates_100g'),
    fatG: num('fat_100g'),
    fibreG: num('fiber_100g'),
    sugarG: num('sugars_100g'),
    satFatG: num('saturated-fat_100g'),
    sodiumMg: num('sodium_100g', 1000),
    calciumMg: num('calcium_100g', 1000),
    ironMg: num('iron_100g', 1000),
    potassiumMg: num('potassium_100g', 1000),
    magnesiumMg: num('magnesium_100g', 1000),
    zincMg: num('zinc_100g', 1000),
    vitAUg: num('vitamin-a_100g', 1e6),
    vitB1Mg: num('vitamin-b1_100g', 1000),
    vitB2Mg: num('vitamin-b2_100g', 1000),
    vitB3Mg: num('vitamin-pp_100g', 1000),
    vitB5Mg: num('pantothenic-acid_100g', 1000),
    vitB6Mg: num('vitamin-b6_100g', 1000),
    vitB7Ug: num('biotin_100g', 1e6),
    vitB9Ug: num('vitamin-b9_100g', 1e6),
    vitB12Ug: num('vitamin-b12_100g', 1e6),
    vitCMg: num('vitamin-c_100g', 1000),
    vitDUg: num('vitamin-d_100g', 1e6),
    vitEMg: num('vitamin-e_100g', 1000),
    vitKUg: num('vitamin-k_100g', 1e6),
  };

  const brand = cleanOffBrands(p.brands);
  const rawName = cleanOffProductName(p.product_name || p.product_name_en);
  const name =
    brand && !rawName.toLowerCase().includes(brand.toLowerCase())
      ? `${rawName} (${brand})`
      : rawName;

  const servingGrams = p.serving_quantity ? roundOpt(p.serving_quantity, 1) : null;
  const code = String(p.code || '').trim();
  return {
    id: `off:${code}`,
    code: `OFF:${code}`,
    name: name.slice(0, 100),
    source: 'Open Food Facts',
    servingUnit: p.serving_size ? String(p.serving_size).slice(0, 60) : null,
    servingGrams,
    per100g,
  };
}

// Open Food Facts barcode lookup (100% free, no API key)
app.get('/api/food/barcode/:code', async (req, res) => {
  const code = String(req.params.code || '').trim().replace(/\D/g, '');
  if (code.length < 6 || code.length > 16) {
    return res.status(400).json({ error: 'Barcode must be 6–16 digits.' });
  }
  try {
    const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=code,product_name,product_name_en,brands,serving_size,serving_quantity,nutriments`;
    const r = await fetch(url, {
      headers: { 'User-Agent': 'PulseHealthTracker/1.0' },
      signal: AbortSignal.timeout(9000),
    });
    if (r.status === 404) {
      return res.status(404).json({ error: `No packaged product found for barcode ${code}.` });
    }
    if (!r.ok) {
      return res.status(r.status).json({ error: `Open Food Facts returned ${r.status}` });
    }
    const data = await r.json();
    if (!data || data.status !== 1 || !data.product) {
      return res.status(404).json({ error: `No packaged product found for barcode ${code}.` });
    }
    const item = mapOffProduct({ ...data.product, code: data.code || code });
    res.setHeader('Cache-Control', 'no-store');
    res.json({ item });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Could not reach Open Food Facts',
    });
  }
});

// Open Food Facts search proxy for packaged foods (100% free, no API key)
app.get('/api/food/off', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q || q.length > 100) {
    return res.status(400).json({ error: 'Query must be 1-100 characters.' });
  }
  try {
    const searchUrl = `https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&page_size=20&fields=code,product_name,brands,serving_size,serving_quantity,nutriments`;
    const r = await fetch(searchUrl, {
      headers: { 'User-Agent': 'PulseHealthTracker/1.0' },
      signal: AbortSignal.timeout(9000),
    });
    if (!r.ok) {
      return res.status(r.status).json({ error: `Open Food Facts returned ${r.status}` });
    }
    const data = await r.json();
    const hits = Array.isArray(data.hits) ? data.hits : [];

    const scoreNutrients = (item) => {
      const p = item.per100g;
      let score = 0;
      if (p.calories !== null) score += 10;
      if (p.proteinG !== null) score += 3;
      if (p.carbsG !== null) score += 3;
      if (p.fatG !== null) score += 3;
      if (item.servingGrams) score += 2;
      for (const v of Object.values(p)) {
        if (v !== null) score += 0.25;
      }
      return score;
    };

    const mapped = hits
      .filter((h) => h && h.code && h.product_name)
      .map(mapOffProduct)
      .sort((a, b) => scoreNutrients(b) - scoreNutrients(a));

    const withCalories = mapped.filter((item) => item.per100g.calories !== null);
    const items = (withCalories.length > 0 ? withCalories : mapped).slice(0, 12);

    res.setHeader('Cache-Control', 'no-store');
    res.json({ items });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Could not reach Open Food Facts',
    });
  }
});

// Service worker must never be aggressively cached
app.get('/sw.js', (_req, res) => {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.setHeader('Service-Worker-Allowed', '/');
  res.sendFile(path.join(distDir, 'sw.js'));
});

app.get('/manifest.webmanifest', (_req, res) => {
  res.setHeader('Content-Type', 'application/manifest+json');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.sendFile(path.join(distDir, 'manifest.webmanifest'));
});

app.use(
  express.static(distDir, {
    maxAge: '1d',
    index: false,
  })
);

app.get('/healthz', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.get('/{*splat}', (_req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(distDir, 'index.html'));
});

const port = Number(process.env.PORT || 8080);
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.listen(port, host, () => {
  console.log(`Pulse running at http://localhost:${port}`);
});
