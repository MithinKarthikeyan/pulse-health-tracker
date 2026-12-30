const KEY = 'pulse-ui-scale';
export const DEFAULT_SCALE = 112; // % of browser default — slightly larger than normal
export const MIN_SCALE = 90;
export const MAX_SCALE = 150;

export function getScale(): number {
  try {
    const n = Number(localStorage.getItem(KEY));
    if (n >= MIN_SCALE && n <= MAX_SCALE) return n;
  } catch {
    /* storage blocked */
  }
  return DEFAULT_SCALE;
}

export function applyScale(pct: number): void {
  const v = Math.max(MIN_SCALE, Math.min(MAX_SCALE, Math.round(pct)));
  document.documentElement.style.fontSize = `${v}%`;
  try {
    localStorage.setItem(KEY, String(v));
  } catch {
    /* storage blocked */
  }
}

export function initScale(): void {
  document.documentElement.style.fontSize = `${getScale()}%`;
}
