import React, { useMemo, useRef, useState } from 'react';
import { Lock, Send, Sparkles } from 'lucide-react';
import { usePulse } from '../context/PulseContext';
import { answerPulseQuestion, ASSISTANT_SUGGESTIONS } from '../lib/assistant';

interface ChatMessage {
  id: string;
  sender: 'assistant' | 'user';
  text: string;
  time: string;
}

export const AssistantView: React.FC = () => {
  const {
    settings,
    medItems,
    medLogs,
    bpLogs,
    sugarLogs,
    workoutTemplates,
    workoutLogs,
    activityLogs,
    foodLogs,
    savedMeals,
    waterLogs,
    sleepLogs,
    weightLogs,
    moodLogs,
  } = usePulse();

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: 'Hi! I am your private Pulse Assistant. Everything I say is computed locally from your own logs — zero external AI, 100% free and offline-ready. Ask me about your BP, meds, food, gym PRs, sleep, water, or weight!',
      time: new Date().toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }),
    },
  ]);
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  const bundle = useMemo(
    () => ({
      settings,
      medItems,
      medLogs,
      bpLogs,
      sugarLogs,
      workoutTemplates,
      workoutLogs,
      activityLogs,
      foodLogs,
      savedMeals,
      waterLogs,
      sleepLogs,
      weightLogs,
      moodLogs,
    }),
    [
      settings,
      medItems,
      medLogs,
      bpLogs,
      sugarLogs,
      workoutTemplates,
      workoutLogs,
      activityLogs,
      foodLogs,
      savedMeals,
      waterLogs,
      sleepLogs,
      weightLogs,
      moodLogs,
    ]
  );

  const ask = (question: string) => {
    const trimmed = question.trim();
    if (!trimmed) return;
    const nowTime = new Date().toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    });
    const reply = answerPulseQuestion(trimmed, bundle);
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: 'user', text: trimmed, time: nowTime },
      { id: `a-${Date.now() + 1}`, sender: 'assistant', text: reply, time: nowTime },
    ]);
    setInput('');
    window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    ask(input);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-rose-500" />
            Pulse Assistant
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Instant answers from your own health logs
          </p>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[0.625rem] font-bold shrink-0">
          <Lock className="w-3 h-3" />
          100% Private
        </span>
      </div>

      {/* Quick Suggestions */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {ASSISTANT_SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => ask(s)}
            className="shrink-0 px-3 py-1.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-rose-400 text-xs font-semibold text-slate-700 dark:text-slate-200 transition active:scale-95"
          >
            {s}
          </button>
        ))}
      </div>

      {/* Messages */}
      <div className="glass-card rounded-3xl p-4 space-y-3 min-h-[280px] max-h-[52dvh] overflow-y-auto shadow-2xs">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                m.sender === 'user'
                  ? 'bg-rose-600 text-white rounded-br-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-bl-sm'
              }`}
            >
              {m.text}
            </div>
            <span className="text-[0.625rem] text-slate-400 mt-1 px-1">{m.time}</span>
          </div>
        ))}
        <div ref={endRef} />
      </div>

      {/* Input */}
      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about your BP, meds, protein, bench press..."
          className="flex-1 min-w-0 px-4 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
        />
        <button
          type="submit"
          aria-label="Send"
          className="p-3 rounded-2xl bg-rose-600 hover:bg-rose-700 active:scale-95 text-white shrink-0 transition"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
