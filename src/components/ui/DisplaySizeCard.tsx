import React, { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { applyScale, DEFAULT_SCALE, getScale, MAX_SCALE, MIN_SCALE } from '../../lib/displayScale';

const PRESETS: Array<[string, number]> = [
  ['Small', 100],
  ['Normal', DEFAULT_SCALE],
  ['Large', 128],
  ['Extra large', 145],
];

export const DisplaySizeCard: React.FC = () => {
  const [scale, setScale] = useState(getScale());
  const set = (v: number) => {
    const c = Math.max(MIN_SCALE, Math.min(MAX_SCALE, v));
    setScale(c);
    applyScale(c);
  };
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">Text & icon size</p>
      <div className="flex items-center gap-3">
        <button type="button" aria-label="Smaller" onClick={() => set(scale - 5)} className="w-11 h-11 rounded-2xl glass-icon-btn flex items-center justify-center active:scale-95 transition">
          <Minus className="w-5 h-5" />
        </button>
        <input
          type="range"
          min={MIN_SCALE}
          max={MAX_SCALE}
          step={1}
          value={scale}
          onChange={(e) => set(Number(e.target.value))}
          aria-label="Text and icon size"
          className="flex-1 accent-green-500 h-2"
        />
        <button type="button" aria-label="Larger" onClick={() => set(scale + 5)} className="w-11 h-11 rounded-2xl glass-icon-btn flex items-center justify-center active:scale-95 transition">
          <Plus className="w-5 h-5" />
        </button>
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {PRESETS.map(([label, v]) => (
          <button
            key={label}
            type="button"
            onClick={() => set(v)}
            className={`py-2 rounded-xl text-xs font-semibold transition ${
              Math.abs(scale - v) < 3
                ? 'bg-green-500 text-slate-950'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="text-slate-500 dark:text-slate-400">The quick brown fox — preview text at {scale}%</p>
    </div>
  );
};
