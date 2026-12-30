import React, { useEffect, useId, useRef, useState } from 'react';

export interface SeriesPoint {
  label: string;
  value: number | null;
}

/** Count-up number that animates when the value changes. */
export const AnimatedNumber: React.FC<{
  value: number | null;
  decimals?: number;
  fallback?: string;
}> = ({ value, decimals = 0, fallback = '—' }) => {
  const [shown, setShown] = useState<number>(0);
  const fromRef = useRef(0);
  useEffect(() => {
    if (value === null || Number.isNaN(value)) return;
    const reduce =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setShown(value);
      return;
    }
    const from = fromRef.current;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 800);
      const eased = 1 - Math.pow(1 - t, 3);
      const v = from + (value - from) * eased;
      setShown(v);
      if (t < 1) raf = requestAnimationFrame(tick);
      else fromRef.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  if (value === null || Number.isNaN(value)) return <>{fallback}</>;
  return <>{shown.toFixed(decimals)}</>;
};

/** Animated circular progress ring (0..1). */
export const ProgressRing: React.FC<{
  progress: number;
  size?: number;
  stroke?: number;
  children?: React.ReactNode;
  color?: string;
}> = ({ progress, size = 72, stroke = 8, children, color = '#22c55e' }) => {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const [p, setP] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setP(Math.max(0, Math.min(1, progress))));
    return () => cancelAnimationFrame(id);
  }, [progress]);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-slate-200 dark:stroke-white/10" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          stroke={color}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - p)}
          className="ring-draw"
          style={{ filter: `drop-shadow(0 0 5px ${color}66)` }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-center">{children}</div>
    </div>
  );
};

/** Animated bar chart with optional goal line. */
export const BarChart: React.FC<{
  points: SeriesPoint[];
  goal?: number | null;
  height?: number;
  color?: string;
  formatValue?: (v: number) => string;
}> = ({ points, goal, height = 96, color = '#22c55e', formatValue }) => {
  const W = 300;
  const H = height;
  const pad = 14;
  const vals = points.map((p) => p.value ?? 0);
  const max = Math.max(1, goal ?? 0, ...vals) * 1.1;
  const n = points.length || 1;
  const slot = W / n;
  const bw = Math.min(26, slot * 0.58);
  const lastIdx = (() => {
    for (let i = points.length - 1; i >= 0; i--) if (points[i].value !== null) return i;
    return -1;
  })();
  const gid = useId();
  return (
    <svg viewBox={`0 0 ${W} ${H + pad + 10}`} className="w-full" role="img" aria-label="Bar chart">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} />
          <stop offset="100%" stopColor={color} stopOpacity="0.35" />
        </linearGradient>
      </defs>
      {goal ? (
        <line
          x1={0}
          x2={W}
          y1={pad + H - (goal / max) * H}
          y2={pad + H - (goal / max) * H}
          stroke={color}
          strokeOpacity="0.45"
          strokeDasharray="4 4"
        />
      ) : null}
      {points.map((p, i) => {
        const h = p.value === null ? 3 : Math.max(3, (p.value / max) * H);
        const x = i * slot + (slot - bw) / 2;
        const y = pad + H - h;
        const isLast = i === lastIdx;
        return (
          <g key={`${p.label}-${i}`}>
            <rect
              x={x}
              y={y}
              width={bw}
              height={h}
              rx={bw / 3}
              fill={p.value === null ? 'currentColor' : `url(#${gid})`}
              opacity={p.value === null ? 0.12 : isLast ? 1 : 0.75}
              className="bar-grow"
              style={{ animationDelay: `${i * 55}ms` }}
            />
            {isLast && p.value !== null && (
              <text x={x + bw / 2} y={y - 4} textAnchor="middle" fontSize="10" fontWeight="700" fill={color}>
                {formatValue ? formatValue(p.value) : Math.round(p.value)}
              </text>
            )}
            <text x={i * slot + slot / 2} y={H + pad + 9} textAnchor="middle" fontSize="9" fill="currentColor" opacity="0.5">
              {p.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

/** Animated line/area chart. Supports up to two series. */
export const LineChart: React.FC<{
  series: Array<{ values: Array<number | null>; color: string }>;
  labels: string[];
  height?: number;
  area?: boolean;
}> = ({ series, labels, height = 96, area = true }) => {
  const W = 300;
  const H = height;
  const pad = 12;
  const all = series.flatMap((s) => s.values.filter((v): v is number => v !== null));
  const gid = useId();
  if (all.length === 0) {
    return (
      <div className="h-20 flex items-center justify-center text-xs text-slate-400">
        No readings in this period yet
      </div>
    );
  }
  const min = Math.min(...all);
  const max = Math.max(...all);
  const span = Math.max(1, max - min);
  const lo = min - span * 0.15;
  const hi = max + span * 0.15;
  const n = Math.max(1, labels.length - 1);
  const X = (i: number) => (i / n) * (W - 16) + 8;
  const Y = (v: number) => pad + H - ((v - lo) / (hi - lo)) * H;
  const every = Math.ceil(labels.length / 7);
  return (
    <svg viewBox={`0 0 ${W} ${H + pad + 12}`} className="w-full" role="img" aria-label="Trend chart">
      <defs>
        {series.map((s, si) => (
          <linearGradient key={si} id={`${gid}-${si}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={s.color} stopOpacity="0.35" />
            <stop offset="100%" stopColor={s.color} stopOpacity="0" />
          </linearGradient>
        ))}
      </defs>
      {[0.25, 0.5, 0.75].map((f) => (
        <line key={f} x1={0} x2={W} y1={pad + H * f} y2={pad + H * f} stroke="currentColor" opacity="0.07" />
      ))}
      {series.map((s, si) => {
        const pts = s.values
          .map((v, i) => (v === null ? null : ([X(i), Y(v)] as [number, number])))
          .filter((p): p is [number, number] => p !== null);
        if (pts.length === 0) return null;
        const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
        const last = pts[pts.length - 1];
        return (
          <g key={si}>
            {area && si === 0 && pts.length > 1 && (
              <path
                d={`${d} L${last[0]} ${pad + H} L${pts[0][0]} ${pad + H} Z`}
                fill={`url(#${gid}-${si})`}
                className="area-fade"
              />
            )}
            <path d={d} pathLength={1} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="line-draw" style={{ filter: `drop-shadow(0 0 4px ${s.color}88)` }} />
            {pts.map((p, i) => (
              <circle key={i} cx={p[0]} cy={p[1]} r={i === pts.length - 1 ? 4 : 2.2} fill={s.color} className="area-fade" />
            ))}
          </g>
        );
      })}
      {labels.map((l, i) =>
        i % every === 0 || i === labels.length - 1 ? (
          <text key={i} x={X(i)} y={H + pad + 10} textAnchor="middle" fontSize="9" fill="currentColor" opacity="0.5">
            {l}
          </text>
        ) : null
      )}
    </svg>
  );
};

/** Card wrapper for a graph insight with a title, big headline and optional chips. */
export const InsightCard: React.FC<{
  title: string;
  headline?: React.ReactNode;
  sub?: React.ReactNode;
  icon?: React.ReactNode;
  chips?: Array<{ label: string; value: React.ReactNode }>;
  children: React.ReactNode;
}> = ({ title, headline, sub, icon, chips, children }) => (
  <section className="glass-card card-3d rounded-3xl p-4 relative overflow-hidden">
    <div className="absolute -top-16 -right-10 w-40 h-40 rounded-full bg-green-500/10 blur-3xl pointer-events-none" />
    <div className="relative flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 text-[0.6875rem] font-bold uppercase tracking-wider text-green-600 dark:text-green-400">
          {icon}
          {title}
        </p>
        {headline !== undefined && (
          <p className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white tabular-nums">
            {headline}
          </p>
        )}
        {sub && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{sub}</p>}
      </div>
      {chips && chips.length > 0 && (
        <div className="flex gap-1.5 shrink-0">
          {chips.map((c) => (
            <div key={c.label} className="rounded-2xl bg-green-500/10 px-2.5 py-1.5 text-center">
              <p className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">{c.value}</p>
              <p className="text-[0.5625rem] uppercase tracking-wide text-slate-500 dark:text-slate-400">{c.label}</p>
            </div>
          ))}
        </div>
      )}
    </div>
    <div className="relative mt-3 text-slate-500 dark:text-slate-400">{children}</div>
  </section>
);
