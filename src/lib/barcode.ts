// Zero-dependency 1D EAN-13 / UPC-A / EAN-8 barcode decoder + native BarcodeDetector fast-path.
// Works on both Android Chrome (native BarcodeDetector) and iPhone Safari (pure-TS multi-scanline GS1 decoder).

const L_CODES: Record<string, number> = {
  '3211': 0,
  '2221': 1,
  '2122': 2,
  '1411': 3,
  '1132': 4,
  '1231': 5,
  '1114': 6,
  '1312': 7,
  '1213': 8,
  '3112': 9,
};

const G_CODES: Record<string, number> = {
  '1123': 0,
  '1222': 1,
  '2212': 2,
  '1141': 3,
  '2311': 4,
  '1321': 5,
  '4111': 6,
  '2131': 7,
  '3121': 8,
  '2113': 9,
};

// R-codes have identical run-length ratios to L-codes (inverted bars/spaces)
const R_CODES = L_CODES;

const FIRST_DIGIT_PARITY: Record<string, number> = {
  LLLLLL: 0,
  LLGLGG: 1,
  LLGGLG: 2,
  LLGGGL: 3,
  LGLLGG: 4,
  LGGLLG: 5,
  LGGGLL: 6,
  LGLGLG: 7,
  LGLGGL: 8,
  LGGLGL: 9,
};

export function isValidGs1Checksum(digits: string): boolean {
  if (!/^\d{8,14}$/.test(digits)) return false;
  const nums = digits.split('').map(Number);
  const check = nums.pop()!;
  let sum = 0;
  // From rightmost payload digit moving left: weights alternate 3, 1, 3, 1...
  for (let i = nums.length - 1, pos = 0; i >= 0; i--, pos++) {
    sum += nums[i] * (pos % 2 === 0 ? 3 : 1);
  }
  const expected = (10 - (sum % 10)) % 10;
  return check === expected;
}

function quantizeFourRuns(runs: number[]): string | null {
  const total = runs[0] + runs[1] + runs[2] + runs[3];
  if (total <= 0) return null;
  const q = runs.map((r) => Math.max(1, Math.min(4, Math.round((r * 7) / total))));
  let sum = q[0] + q[1] + q[2] + q[3];
  // Adjust rounding drift so the 4 modules sum to 7
  while (sum !== 7) {
    if (sum < 7) {
      let bestIdx = 0;
      let bestDiff = -Infinity;
      for (let i = 0; i < 4; i++) {
        const diff = (runs[i] * 7) / total - q[i];
        if (diff > bestDiff && q[i] < 4) {
          bestDiff = diff;
          bestIdx = i;
        }
      }
      if (bestDiff === -Infinity) return null;
      q[bestIdx]++;
      sum++;
    } else {
      let bestIdx = 0;
      let bestDiff = Infinity;
      for (let i = 0; i < 4; i++) {
        const diff = (runs[i] * 7) / total - q[i];
        if (diff < bestDiff && q[i] > 1) {
          bestDiff = diff;
          bestIdx = i;
        }
      }
      if (bestDiff === Infinity) return null;
      q[bestIdx]--;
      sum--;
    }
  }
  return q.join('');
}

function tryForwardEan13(win: number[]): string | null {
  let parity = '';
  const leftDigits: number[] = [];
  for (let d = 0; d < 6; d++) {
    const base = 3 + d * 4;
    const key = quantizeFourRuns([win[base], win[base + 1], win[base + 2], win[base + 3]]);
    if (!key) return null;
    if (key in L_CODES) {
      parity += 'L';
      leftDigits.push(L_CODES[key]);
    } else if (key in G_CODES) {
      parity += 'G';
      leftDigits.push(G_CODES[key]);
    } else {
      return null;
    }
  }
  if (!(parity in FIRST_DIGIT_PARITY)) return null;

  const rightDigits: number[] = [];
  for (let d = 0; d < 6; d++) {
    const base = 32 + d * 4;
    const key = quantizeFourRuns([win[base], win[base + 1], win[base + 2], win[base + 3]]);
    if (!key || !(key in R_CODES)) return null;
    rightDigits.push(R_CODES[key]);
  }

  const code = `${FIRST_DIGIT_PARITY[parity]}${leftDigits.join('')}${rightDigits.join('')}`;
  return isValidGs1Checksum(code) ? code : null;
}

function tryForwardEan8(win: number[]): string | null {
  const digits: number[] = [];
  for (let d = 0; d < 4; d++) {
    const base = 3 + d * 4;
    const key = quantizeFourRuns([win[base], win[base + 1], win[base + 2], win[base + 3]]);
    if (!key || !(key in L_CODES)) return null;
    digits.push(L_CODES[key]);
  }
  for (let d = 0; d < 4; d++) {
    const base = 24 + d * 4;
    const key = quantizeFourRuns([win[base], win[base + 1], win[base + 2], win[base + 3]]);
    if (!key || !(key in R_CODES)) return null;
    digits.push(R_CODES[key]);
  }
  const code = digits.join('');
  return isValidGs1Checksum(code) ? code : null;
}

// Decode an array of alternating binary runs [bar, space, bar, space, ...], supporting normal & 180° upside-down barcodes
export function decodeEanRuns(runs: number[], startsWithDark: boolean): string | null {
  const startOffset = startsWithDark ? 0 : 1;

  // Try EAN-13 / UPC-A (59 runs: 3 start + 24 left + 5 center + 24 right + 3 end)
  for (let i = startOffset; i + 59 <= runs.length; i += 2) {
    const u = (runs[i] + runs[i + 1] + runs[i + 2]) / 3;
    if (u <= 0.4) continue;
    if (
      Math.abs(runs[i] - u) > u * 0.75 ||
      Math.abs(runs[i + 1] - u) > u * 0.75 ||
      Math.abs(runs[i + 2] - u) > u * 0.75
    ) {
      continue;
    }
    const c = i + 27;
    const cu = (runs[c] + runs[c + 1] + runs[c + 2] + runs[c + 3] + runs[c + 4]) / 5;
    if (
      Math.abs(cu - u) > u * 0.6 ||
      Math.abs(runs[c + 1] - cu) > cu * 0.8 ||
      Math.abs(runs[c + 2] - cu) > cu * 0.8 ||
      Math.abs(runs[c + 3] - cu) > cu * 0.8
    ) {
      continue;
    }
    const e = i + 56;
    if (
      Math.abs(runs[e] - u) > u * 0.85 ||
      Math.abs(runs[e + 1] - u) > u * 0.85 ||
      Math.abs(runs[e + 2] - u) > u * 0.85
    ) {
      continue;
    }

    const win = runs.slice(i, i + 59);
    const hit = tryForwardEan13(win) ?? tryForwardEan13([...win].reverse());
    if (hit) return hit;
  }

  // Try EAN-8 (43 runs: 3 start + 16 left + 5 center + 16 right + 3 end)
  for (let i = startOffset; i + 43 <= runs.length; i += 2) {
    const u = (runs[i] + runs[i + 1] + runs[i + 2]) / 3;
    if (u <= 0.4) continue;
    if (
      Math.abs(runs[i] - u) > u * 0.75 ||
      Math.abs(runs[i + 1] - u) > u * 0.75 ||
      Math.abs(runs[i + 2] - u) > u * 0.75
    ) {
      continue;
    }
    const c = i + 19;
    const cu = (runs[c] + runs[c + 1] + runs[c + 2] + runs[c + 3] + runs[c + 4]) / 5;
    if (Math.abs(cu - u) > u * 0.6) continue;
    const e = i + 40;
    if (
      Math.abs(runs[e] - u) > u * 0.85 ||
      Math.abs(runs[e + 1] - u) > u * 0.85 ||
      Math.abs(runs[e + 2] - u) > u * 0.85
    ) {
      continue;
    }

    const win8 = runs.slice(i, i + 43);
    const hit8 = tryForwardEan8(win8) ?? tryForwardEan8([...win8].reverse());
    if (hit8) return hit8;
  }

  return null;
}

function grayscaleRowToRuns(luma: Uint8Array): { runs: number[]; startsWithDark: boolean } {
  const n = luma.length;
  const win = Math.max(12, Math.floor(n / 18));
  const prefix = new Int32Array(n + 1);
  for (let i = 0; i < n; i++) prefix[i + 1] = prefix[i] + luma[i];

  const runs: number[] = [];
  let prevDark: boolean | null = null;
  let startsWithDark = false;
  let count = 0;

  for (let i = 0; i < n; i++) {
    const lo = Math.max(0, i - win);
    const hi = Math.min(n, i + win);
    const localMean = (prefix[hi] - prefix[lo]) / Math.max(1, hi - lo);
    const isDark = luma[i] < localMean - 6;
    if (prevDark === null) {
      prevDark = isDark;
      startsWithDark = isDark;
      count = 1;
    } else if (isDark === prevDark) {
      count++;
    } else {
      runs.push(count);
      prevDark = isDark;
      count = 1;
    }
  }
  if (count > 0) runs.push(count);
  return { runs, startsWithDark };
}

export function decodeBarcodeFromImageData(imageData: ImageData): string | null {
  const { data, width, height } = imageData;
  if (width < 95 || height < 10) return null;

  const sampleFractions = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74];
  const votes = new Map<string, number>();
  const rowBuf = new Uint8Array(width);

  for (const frac of sampleFractions) {
    const y = Math.min(height - 1, Math.max(0, Math.floor(height * frac)));
    const rowStart = y * width * 4;
    for (let x = 0; x < width; x++) {
      const idx = rowStart + x * 4;
      rowBuf[x] = (data[idx] * 77 + data[idx + 1] * 150 + data[idx + 2] * 29) >> 8;
    }
    const { runs, startsWithDark } = grayscaleRowToRuns(rowBuf);
    const code = decodeEanRuns(runs, startsWithDark);
    if (code) {
      const next = (votes.get(code) || 0) + 1;
      if (next >= 2) return code;
      votes.set(code, next);
    }
  }

  // Return single strong GS1-checksummed match if found
  for (const [code] of votes.entries()) {
    return code;
  }
  return null;
}

interface NativeBarcodeDetector {
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
}

export async function detectBarcodeFromSource(
  source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
  scratchCanvas: HTMLCanvasElement
): Promise<string | null> {
  // 1. Native BarcodeDetector fast-path (Android Chrome / supported browsers)
  const DetectorCtor = (
    window as unknown as {
      BarcodeDetector?: new (opts: { formats: string[] }) => NativeBarcodeDetector;
    }
  ).BarcodeDetector;

  if (DetectorCtor) {
    try {
      const detector = new DetectorCtor({
        formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'],
      });
      const hits = await detector.detect(source);
      for (const hit of hits) {
        const digits = (hit.rawValue || '').replace(/\D/g, '');
        if (digits.length >= 6 && digits.length <= 16) {
          return digits;
        }
      }
    } catch {
      // Fall through to pure-TS scanline decoder
    }
  }

  // 2. Pure-TS multi-scanline EAN-13 / UPC-A / EAN-8 decoder (iPhone Safari & fallback)
  const w =
    source instanceof HTMLVideoElement
      ? source.videoWidth
      : source instanceof HTMLImageElement
      ? source.naturalWidth
      : source.width;
  const h =
    source instanceof HTMLVideoElement
      ? source.videoHeight
      : source instanceof HTMLImageElement
      ? source.naturalHeight
      : source.height;
  if (!w || !h) return null;

  const targetW = Math.min(960, w);
  const targetH = Math.max(40, Math.round((h / w) * targetW));
  scratchCanvas.width = targetW;
  scratchCanvas.height = targetH;
  const ctx = scratchCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(source, 0, 0, targetW, targetH);
  const imgData = ctx.getImageData(0, 0, targetW, targetH);
  return decodeBarcodeFromImageData(imgData);
}
