import React from 'react';

interface SparklineProps {
  values: number[];
  stroke?: string;
  height?: number;
}

export const MiniSparkline: React.FC<SparklineProps> = ({
  values,
  stroke = '#22c55e',
  height = 44,
}) => {
  if (values.length === 0) {
    return (
      <div
        className="w-full flex items-center justify-center rounded-xl bg-slate-100/70 dark:bg-slate-800/50 text-[0.625rem] text-slate-400"
        style={{ height }}
      >
        No trend yet
      </div>
    );
  }

  const pts = values.length === 1 ? [values[0], values[0]] : values;
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = Math.max(0.5, max - min);
  const W = 120;
  const H = height;
  const padY = 6;
  const usableH = H - padY * 2;

  const coords = pts.map((v, i) => {
    const x = (i / Math.max(1, pts.length - 1)) * W;
    const y = padY + usableH - ((v - min) / span) * usableH;
    return { x, y };
  });

  const linePath = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${W} ${H} L 0 ${H} Z`;
  const gradId = `spark-grad-${stroke.replace('#', '')}`;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full overflow-visible"
      style={{ height }}
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.22" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0.01" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={stroke}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

interface BpRangeBarsProps {
  readings: Array<{ systolic: number; diastolic: number }>;
  height?: number;
}

/**
 * Signature vertical systolic-to-diastolic range bars (oldest -> newest)
 * matching the Blood Pressure card in the reference design.
 */
export const BpRangeBars: React.FC<BpRangeBarsProps> = ({ readings, height = 44 }) => {
  if (readings.length === 0) {
    return (
      <div
        className="w-full flex items-center justify-center rounded-xl bg-slate-100/70 dark:bg-slate-800/50 text-[0.625rem] text-slate-400"
        style={{ height }}
      >
        No readings yet
      </div>
    );
  }

  const ordered = readings.slice(0, 8).reverse();
  const minVal = Math.min(55, ...ordered.map((r) => r.diastolic - 8));
  const maxVal = Math.max(155, ...ordered.map((r) => r.systolic + 8));
  const span = Math.max(1, maxVal - minVal);
  const yPct = (v: number) => Math.max(4, Math.min(96, ((v - minVal) / span) * 100));

  return (
    <div
      className="w-full flex items-stretch justify-between gap-1.5 px-1"
      style={{ height }}
      aria-hidden="true"
    >
      {ordered.map((r, idx) => {
        const bot = yPct(r.diastolic);
        const top = yPct(r.systolic);
        const segH = Math.max(14, top - bot);
        const isLatest = idx === ordered.length - 1;
        return (
          <div key={idx} className="relative flex-1 flex justify-center h-full">
            {/* Subtle full vertical guide line */}
            <div className="w-[2px] h-full rounded-full bg-slate-200/80 dark:bg-slate-700/60" />
            {/* Systolic-to-Diastolic segment bar */}
            <div
              className={`absolute w-[4px] rounded-full transition-all ${
                isLatest
                  ? 'bg-blue-600 dark:bg-blue-400 shadow-[0_0_8px_rgba(59,130,246,0.45)]'
                  : r.systolic >= 140 || r.diastolic >= 90
                  ? 'bg-rose-400 dark:bg-rose-400/90'
                  : 'bg-blue-400/80 dark:bg-blue-500/75'
              }`}
              style={{
                bottom: `${bot}%`,
                height: `${segH}%`,
              }}
            />
          </div>
        );
      })}
    </div>
  );
};
