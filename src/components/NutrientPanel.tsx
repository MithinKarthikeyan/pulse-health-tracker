import React from 'react';
import { formatNutrient, NUTRIENT_GROUPS } from '../lib/nutrition';
import type { NutrientProfile } from '../types';

interface NutrientPanelProps {
  nutrients: NutrientProfile;
  source?: string;
  sourceCode?: string;
  gramsLabel?: string;
}

export const NutrientPanel: React.FC<NutrientPanelProps> = ({
  nutrients,
  source,
  sourceCode,
  gramsLabel,
}) => {
  return (
    <div className="space-y-3">
      {(source || gramsLabel) && (
        <div className="flex items-center justify-between gap-2 flex-wrap text-[0.6875rem]">
          {source && (
            <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
              Source: {source}
              {sourceCode ? ` (${sourceCode})` : ''}
            </span>
          )}
          {gramsLabel && (
            <span className="text-slate-400 font-medium tabular-nums">{gramsLabel}</span>
          )}
        </div>
      )}

      {NUTRIENT_GROUPS.map((group) => (
        <div key={group.title} className="space-y-1">
          <h4 className="text-[0.625rem] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            {group.title}
          </h4>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1 bg-slate-50 dark:bg-slate-800/60 rounded-2xl p-2.5">
            {group.items.map((meta) => {
              const raw = nutrients[meta.key];
              const isMissing = raw === null || raw === undefined;
              return (
                <div
                  key={meta.key}
                  className="flex items-baseline justify-between gap-1 text-[0.6875rem] py-0.5 border-b border-slate-200/40 dark:border-slate-700/40 last:border-0"
                >
                  <span className="text-slate-600 dark:text-slate-300 truncate">{meta.label}</span>
                  <span
                    className={`shrink-0 tabular-nums ${
                      isMissing
                        ? 'italic text-slate-400 dark:text-slate-500 text-[0.625rem]'
                        : 'font-semibold text-slate-900 dark:text-white'
                    }`}
                  >
                    {formatNutrient(raw, meta.unit, meta.decimals)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
};
