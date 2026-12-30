import React, { useRef } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatFriendlyDateKey, getTodayKey, shiftDateKey } from '../lib/utils';

interface DateNavigatorProps {
  value: string;
  onChange: (nextDateKey: string) => void;
  maxDateKey?: string;
}

export const DateNavigator: React.FC<DateNavigatorProps> = ({
  value,
  onChange,
  maxDateKey,
}) => {
  const todayKey = getTodayKey();
  const max = maxDateKey || todayKey;
  const inputRef = useRef<HTMLInputElement | null>(null);

  const canGoForward = value < max;
  const isToday = value === todayKey;

  const goPrev = () => onChange(shiftDateKey(value, -1));
  const goNext = () => {
    if (!canGoForward) return;
    const next = shiftDateKey(value, 1);
    onChange(next > max ? max : next);
  };

  return (
    <div className="inline-flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-1 shadow-2xs">
      <button
        type="button"
        onClick={goPrev}
        aria-label="Previous day"
        className="p-1.5 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 transition"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      <label className="relative cursor-pointer px-2 py-1 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/70 flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100 select-none">
        <Calendar className="w-3.5 h-3.5 text-rose-500 shrink-0" />
        <span className="tabular-nums whitespace-nowrap">{formatFriendlyDateKey(value)}</span>
        <input
          ref={inputRef}
          type="date"
          value={value}
          max={max}
          aria-label="Pick date"
          onChange={(e) => onChange(e.target.value || todayKey)}
          className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
        />
      </label>

      <button
        type="button"
        onClick={goNext}
        disabled={!canGoForward}
        aria-label="Next day"
        className="p-1.5 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none active:scale-95 transition"
      >
        <ChevronRight className="w-4 h-4" />
      </button>

      {!isToday && (
        <button
          type="button"
          onClick={() => onChange(todayKey)}
          className="px-2 py-1 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 text-[0.6875rem] font-bold hover:bg-rose-100 transition"
        >
          Today
        </button>
      )}
    </div>
  );
};
