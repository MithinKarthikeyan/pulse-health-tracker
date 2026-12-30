import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

/** Hides secondary detail behind one tap so screens stay simple. */
export const Collapsible: React.FC<{
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}> = ({ title, defaultOpen = false, children }) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full glass-card rounded-2xl px-4 py-3 flex items-center justify-between text-sm font-bold text-slate-800 dark:text-slate-100 active:scale-[0.99] transition"
      >
        {title}
        <ChevronDown className={`w-5 h-5 text-green-500 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="space-y-3 animate-fade-up">{children}</div>}
    </div>
  );
};

/** Shows the first few items of a long list with a "Show all" button. */
export const ShowMore: React.FC<{ limit?: number; children: React.ReactNode }> = ({
  limit = 5,
  children,
}) => {
  const [all, setAll] = useState(false);
  const items = React.Children.toArray(children).flatMap((c) =>
    Array.isArray(c) ? c : [c]
  );
  const shown = all ? items : items.slice(0, limit);
  return (
    <>
      {shown}
      {items.length > limit && (
        <button
          type="button"
          onClick={() => setAll((v) => !v)}
          className="w-full py-3 rounded-2xl text-sm font-semibold text-green-600 dark:text-green-400 glass-icon-btn active:scale-[0.99] transition"
        >
          {all ? 'Show less' : `Show all ${items.length}`}
        </button>
      )}
    </>
  );
};
