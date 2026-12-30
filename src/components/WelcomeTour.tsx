import React, { useState } from 'react';
import { Activity, BarChart3, ChevronRight, Pill, Utensils } from 'lucide-react';

const STEPS = [
  { icon: <Activity className="w-8 h-8" />, title: 'Welcome to Pulse', text: 'Your private health tracker. Everything you log stays in your own account.' },
  { icon: <Pill className="w-8 h-8" />, title: 'Log in one tap', text: 'Use the green + button to log meds, water, BP, weight, sleep, mood or food in seconds.' },
  { icon: <Utensils className="w-8 h-8" />, title: 'Food fills itself', text: 'Pick a food and portion — calories and nutrients auto-fill from Indian, USDA and packaged-food data.' },
  { icon: <BarChart3 className="w-8 h-8" />, title: 'See your progress', text: 'Every section opens with a graph. Use the gear button for Insights, reminders and your Doctor report.' },
];

export const WelcomeTour: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const [i, setI] = useState(0);
  const step = STEPS[i];
  const last = i === STEPS.length - 1;
  return (
    <div className="no-print fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-4" role="dialog" aria-modal="true">
      <div key={i} className="glass-card w-full max-w-sm rounded-[28px] p-6 text-center animate-slide-up">
        <div className="w-16 h-16 mx-auto rounded-full orb-3d float-3d text-slate-950 flex items-center justify-center mb-4">
          {step.icon}
        </div>
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">{step.title}</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 min-h-[60px]">{step.text}</p>
        <div className="flex justify-center gap-1.5 my-4">
          {STEPS.map((_, n) => (
            <span key={n} className={`h-1.5 rounded-full transition-all ${n === i ? 'w-6 bg-green-500' : 'w-1.5 bg-slate-300 dark:bg-white/20'}`} />
          ))}
        </div>
        <button
          type="button"
          onClick={() => (last ? onDone() : setI(i + 1))}
          className="w-full py-3.5 rounded-2xl accent-btn text-slate-950 font-semibold text-sm flex items-center justify-center gap-1.5 active:scale-[0.99] transition"
        >
          {last ? 'Get started' : 'Next'}
          <ChevronRight className="w-4 h-4" />
        </button>
        {!last && (
          <button type="button" onClick={onDone} className="mt-2 text-xs font-semibold text-slate-500 min-h-[36px]">
            Skip
          </button>
        )}
      </div>
    </div>
  );
};
