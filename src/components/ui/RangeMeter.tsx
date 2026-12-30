import React from 'react';

interface RangeMeterProps {
  value: number;
  min: number;
  max: number;
  safeMin: number;
  safeMax: number;
  refLabel?: string;
  compact?: boolean;
  tone?: 'normal' | 'warning' | 'danger' | 'info';
}

/**
 * Reference-range bar modeled on the airy clinical health UI:
 * soft track, colored healthy zone, black vertical "You" marker, and min/max reference labels.
 */
export const RangeMeter: React.FC<RangeMeterProps> = ({
  value,
  min,
  max,
  safeMin,
  safeMax,
  refLabel,
  compact = false,
  tone = 'info',
}) => {
  const span = Math.max(0.0001, max - min);
  const clampPct = (v: number) => Math.max(0, Math.min(100, ((v - min) / span) * 100));

  const safeStartPct = clampPct(safeMin);
  const safeWidthPct = Math.max(4, clampPct(safeMax) - safeStartPct);
  const markerPct = clampPct(value);

  const zoneColor =
    tone === 'normal'
      ? 'bg-emerald-400/75 dark:bg-emerald-400/65'
      : tone === 'warning'
      ? 'bg-amber-400/80 dark:bg-amber-400/70'
      : tone === 'danger'
      ? 'bg-rose-400/80 dark:bg-rose-400/70'
      : 'bg-blue-400/75 dark:bg-blue-400/70';

  return (
    <div className={compact ? 'space-y-1 pt-2' : 'space-y-1.5 pt-3'}>
      <div className="relative h-5 flex items-end">
        {/* "You" floating label above marker */}
        <span
          className="absolute -top-0.5 text-[0.625rem] font-semibold text-slate-600 dark:text-slate-300 -translate-x-1/2 pointer-events-none select-none"
          style={{ left: `${Math.max(10, Math.min(90, markerPct))}%` }}
        >
          You
        </span>

        {/* Track */}
        <div className="relative w-full h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-700/70 overflow-visible">
          {/* Healthy / target range segment */}
          <div
            className={`absolute top-0 h-full rounded-full ${zoneColor}`}
            style={{
              left: `${safeStartPct}%`,
              width: `${safeWidthPct}%`,
            }}
          />
          {/* User vertical tick marker */}
          <div
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-[3px] h-3.5 rounded-full bg-slate-900 dark:bg-white shadow-xs"
            style={{ left: `${markerPct}%` }}
          />
        </div>
      </div>

      <div className="flex items-center justify-between text-[0.625rem] font-medium text-slate-400 dark:text-slate-500 tabular-nums">
        <span>{min}</span>
        <span>{refLabel || `Ref: ${safeMin}–${safeMax}`}</span>
      </div>
    </div>
  );
};
