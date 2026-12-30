import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Edit2,
  Flame,
  PackagePlus,
  Pill,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { usePulse } from '../context/PulseContext';
import { MedsInsight } from './SectionInsights';
import {
  computeMedStats,
  getCurrentSlot,
  getTodayKey,
  SLOT_LABELS,
  TIMING_LABELS,
} from '../lib/utils';
import { DateNavigator } from './DateNavigator';
import type { MedCategory, MedItem, MedSlot, MedTiming } from '../types';

const ALL_SLOTS: MedSlot[] = ['morning', 'afternoon', 'night'];
const ALL_TIMINGS: MedTiming[] = ['before_food', 'after_food', 'with_food', 'anytime'];

export const MedsView: React.FC = () => {
  const { medItems, medLogs, addMedItem, updateMedItem, deleteMedItem, setMedSlotStatus } =
    usePulse();

  const [filter, setFilter] = useState<'all' | MedCategory>('all');
  const [selectedDate, setSelectedDate] = useState(getTodayKey());
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MedItem | null>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<MedCategory>('tablet');
  const [dosage, setDosage] = useState('');
  const [slots, setSlots] = useState<MedSlot[]>(['morning']);
  const [timing, setTiming] = useState<MedTiming>('after_food');
  const [stockCountStr, setStockCountStr] = useState('');
  const [refillThresholdStr, setRefillThresholdStr] = useState('5');
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const todayKey = getTodayKey();
  const currentSlot = getCurrentSlot();
  const stats = useMemo(() => computeMedStats(medItems, medLogs), [medItems, medLogs]);

  const filteredItems = useMemo(
    () =>
      medItems.filter(
        (m) => m.active && (filter === 'all' || m.category === filter)
      ),
    [medItems, filter]
  );

  const openAdd = () => {
    setActionError(null);
    setEditing(null);
    setName('');
    setCategory(filter === 'supplement' ? 'supplement' : 'tablet');
    setDosage('');
    setSlots(['morning']);
    setTiming('after_food');
    setStockCountStr('');
    setRefillThresholdStr('5');
    setModalOpen(true);
  };

  const openEdit = (item: MedItem) => {
    setActionError(null);
    setEditing(item);
    setName(item.name);
    setCategory(item.category);
    setDosage(item.dosage);
    setSlots(item.slots);
    setTiming(item.timing);
    setStockCountStr(typeof item.stockCount === 'number' ? String(item.stockCount) : '');
    setRefillThresholdStr(
      typeof item.refillThreshold === 'number' ? String(item.refillThreshold) : '5'
    );
    setModalOpen(true);
  };

  const toggleSlot = (s: MedSlot) => {
    setSlots((prev) =>
      prev.includes(s) ? (prev.length > 1 ? prev.filter((x) => x !== s) : prev) : [...prev, s]
    );
  };

  const handleQuickRefill = async (item: MedItem, addPills = 30) => {
    setActionError(null);
    try {
      const current = typeof item.stockCount === 'number' ? item.stockCount : 0;
      await updateMedItem(item.id, {
        stockCount: Math.min(5000, Math.max(0, Math.round(current + addPills))),
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update pill stock.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || slots.length === 0) return;
    setSaving(true);
    setActionError(null);
    try {
      const hasStock = stockCountStr.trim() !== '';
      const parsedStock = hasStock
        ? Math.max(0, Math.min(5000, Math.round(Number(stockCountStr) || 0)))
        : undefined;
      const parsedThreshold = hasStock
        ? Math.max(1, Math.min(365, Math.round(Number(refillThresholdStr) || 5)))
        : undefined;

      const payload = {
        name: name.trim().slice(0, 100),
        category,
        dosage: (dosage.trim() || '1 dose').slice(0, 60),
        slots,
        timing,
        active: true,
        stockCount: parsedStock,
        refillThreshold: parsedThreshold,
      };
      if (editing) {
        await updateMedItem(editing.id, payload);
      } else {
        await addMedItem(payload);
      }
      setModalOpen(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not save medication.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: MedItem) => {
    if (confirmDeleteId !== item.id) {
      setConfirmDeleteId(item.id);
      return;
    }
    setActionError(null);
    try {
      await deleteMedItem(item.id);
      setConfirmDeleteId(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not delete medication.');
    }
  };

  const handleSlotStatus = async (
    item: MedItem,
    dateKey: string,
    slot: MedSlot,
    status: 'taken' | 'skipped' | null
  ) => {
    setActionError(null);
    try {
      await setMedSlotStatus(item, dateKey, slot, status);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update dose status.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Meds & Supplements
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            1-tap daily check-ins for tablets & supplements
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="px-3.5 py-2 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs active:scale-95 transition"
        >
          <Plus className="w-4 h-4" />
          Add
        </button>
      </div>

      <MedsInsight />

      {actionError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-2xl px-3.5 py-2.5"
        >
          <span className="break-words">{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-rose-500 font-bold shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Adherence Summary */}
      <div className="grid grid-cols-2 gap-3">
        <div className="glass-card rounded-3xl p-3.5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Today’s Adherence</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
            {stats.adherencePct}%
          </p>
          <p className="text-[0.6875rem] text-slate-400 dark:text-slate-500 tabular-nums">
            {stats.todayTaken} / {stats.todayTotal} doses
          </p>
        </div>
        <div className="glass-card rounded-3xl p-3.5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Streak</p>
          <p className="text-2xl font-bold text-amber-600 dark:text-amber-400 tabular-nums mt-0.5 flex items-center gap-1">
            <Flame className="w-5 h-5" />
            {stats.streak}d
          </p>
          <p className="text-[0.6875rem] text-slate-400 dark:text-slate-500">
            {stats.dueNowCount > 0 ? `${stats.dueNowCount} due now` : 'On track'}
          </p>
        </div>
      </div>

      {/* Filter & Date Row */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="inline-flex p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-800/80">
          {(['all', 'tablet', 'supplement'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                filter === f
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {f === 'all' ? 'All' : f === 'tablet' ? 'Tablets' : 'Supplements'}
            </button>
          ))}
        </div>

        <DateNavigator value={selectedDate} onChange={setSelectedDate} maxDateKey={todayKey} />
      </div>

      {/* Schedule by Slot — Clean Timeline + Royal-Blue Square Checkboxes */}
      {filteredItems.length === 0 ? (
        <div className="glass-card rounded-[28px] p-8 text-center">
          <div className="w-12 h-12 rounded-2xl bg-blue-500/12 text-blue-600 dark:text-blue-400 mx-auto flex items-center justify-center mb-3">
            <Pill className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            No {filter === 'supplement' ? 'supplements' : filter === 'tablet' ? 'tablets' : 'items'} yet
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Add your daily tablets or supplements (like Vitamin D, Creatine, or BP meds) to start tracking.
          </p>
          <button
            type="button"
            onClick={openAdd}
            className="mt-4 px-5 py-2.5 rounded-full bg-blue-500 hover:bg-blue-600 text-white text-xs font-semibold shadow-sm shadow-blue-500/30"
          >
            + Add First Item
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {ALL_SLOTS.map((slot) => {
            const slotItems = filteredItems.filter((m) => m.slots.includes(slot));
            if (slotItems.length === 0) return null;
            const isDueSlot = selectedDate === todayKey && slot === currentSlot;
            const slotHint =
              slot === 'morning' ? '8:00 AM' : slot === 'afternoon' ? '1:00 PM' : '9:00 PM';
            return (
              <section key={slot} className="space-y-2.5">
                <div className="flex items-center gap-2 px-1">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    {SLOT_LABELS[slot]}
                  </h2>
                  <span className="text-[0.6875rem] font-medium text-slate-400 tabular-nums">
                    {slotHint}
                  </span>
                  {isDueSlot && (
                    <span className="px-2 py-0.5 rounded-full bg-blue-500 text-white text-[0.625rem] font-bold">
                      Now
                    </span>
                  )}
                </div>

                <div className="space-y-2">
                  {slotItems.map((item) => {
                    const log = stats.logMap.get(`${selectedDate}__${item.id}__${slot}`);
                    const taken = log?.status === 'taken';
                    const skipped = log?.status === 'skipped';
                    const hasStock = typeof item.stockCount === 'number';
                    const stockCount = hasStock ? (item.stockCount as number) : null;
                    const dailyDoses = Math.max(1, item.slots.length);
                    const daysLeft = stockCount !== null ? Math.floor(stockCount / dailyDoses) : null;
                    const threshold = item.refillThreshold ?? 5;
                    const isLowStock =
                      stockCount !== null &&
                      daysLeft !== null &&
                      (daysLeft <= threshold || stockCount <= threshold);

                    return (
                      <div key={`${item.id}-${slot}`} className="flex items-stretch gap-2.5">
                        {/* Subtle left time gutter matching reference */}
                        <div className="hidden sm:flex w-14 pt-3.5 text-[0.625rem] font-semibold text-slate-400 tabular-nums shrink-0 justify-end">
                          {slotHint}
                        </div>

                        <div
                          className={`flex-1 min-w-0 glass-card rounded-[24px] p-3.5 transition ${
                            skipped ? 'opacity-65' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2.5">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span
                                  className={`text-sm font-bold ${
                                    taken
                                      ? 'text-slate-500 dark:text-slate-400 line-through decoration-blue-400/70'
                                      : 'text-slate-900 dark:text-white'
                                  }`}
                                >
                                  {item.name}
                                </span>
                                <span
                                  className={`inline-flex items-center gap-0.5 text-[0.625rem] font-semibold px-2 py-0.5 rounded-full ${
                                    item.category === 'supplement'
                                      ? 'bg-teal-100/80 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300'
                                      : 'bg-blue-100/80 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                                  }`}
                                >
                                  {item.category === 'supplement' && <Sparkles className="w-2.5 h-2.5" />}
                                  {item.category === 'supplement' ? 'Supp' : 'Med'}
                                </span>
                                {stockCount !== null && (
                                  <span
                                    className={`inline-flex items-center gap-1 text-[0.625rem] font-bold px-2 py-0.5 rounded-full tabular-nums ${
                                      isLowStock
                                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                                    }`}
                                  >
                                    {isLowStock && <AlertTriangle className="w-2.5 h-2.5" />}
                                    {stockCount} left
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 flex-wrap mt-0.5">
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                  {item.dosage} · {TIMING_LABELS[item.timing]}
                                </p>
                                {isLowStock && (
                                  <button
                                    type="button"
                                    onClick={() => handleQuickRefill(item, 30)}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-300 text-[0.625rem] font-bold hover:bg-blue-500/20 transition"
                                  >
                                    <PackagePlus className="w-2.5 h-2.5" />
                                    +30
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Signature Royal-Blue Rounded Square Checkbox */}
                            <button
                              type="button"
                              onClick={() =>
                                handleSlotStatus(item, selectedDate, slot, taken ? null : 'taken')
                              }
                              aria-label={taken ? `Undo ${item.name}` : `Mark ${item.name} taken`}
                              className={`w-10 h-10 rounded-[14px] flex items-center justify-center shrink-0 transition active:scale-90 ${
                                taken
                                  ? 'bg-blue-500 text-white shadow-md shadow-blue-500/35'
                                  : 'bg-white/80 dark:bg-slate-800/80 border-2 border-slate-300/90 dark:border-slate-600 text-transparent hover:border-blue-400'
                              }`}
                            >
                              <Check className="w-5 h-5 stroke-[2.75]" />
                            </button>
                          </div>

                          <div className="flex items-center justify-between gap-2 mt-2.5 pt-2 border-t border-slate-200/50 dark:border-slate-700/40">
                            <div className="flex items-center gap-1.5">
                              {!taken && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleSlotStatus(
                                      item,
                                      selectedDate,
                                      slot,
                                      skipped ? null : 'skipped'
                                    )
                                  }
                                  className={`px-2.5 py-1 rounded-full text-[0.6875rem] font-semibold flex items-center gap-1 transition ${
                                    skipped
                                      ? 'bg-slate-800 text-white dark:bg-slate-600'
                                      : 'bg-slate-100/90 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400'
                                  }`}
                                >
                                  {skipped ? (
                                    <>
                                      <RotateCcw className="w-3 h-3" /> Undo Skip
                                    </>
                                  ) : (
                                    'Skip'
                                  )}
                                </button>
                              )}
                              {taken && (
                                <span className="text-[0.6875rem] font-semibold text-blue-600 dark:text-blue-400">
                                  Completed
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => openEdit(item)}
                                aria-label="Edit"
                                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              {confirmDeleteId === item.id ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleDelete(item)}
                                    className="px-2 py-1 rounded-xl bg-rose-600 text-white text-[0.6875rem] font-semibold"
                                  >
                                    Delete?
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    aria-label="Cancel delete"
                                    className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleDelete(item)}
                                  aria-label="Delete"
                                  className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md glass-card rounded-3xl shadow-xl p-5 pb-safe max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {editing ? 'Edit Item' : 'Add Tablet or Supplement'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                {(['tablet', 'supplement'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`py-2.5 rounded-2xl text-xs font-semibold border transition ${
                      category === cat
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {cat === 'tablet' ? 'Tablet / Med' : 'Supplement'}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={category === 'supplement' ? 'e.g. Vitamin D3, Creatine' : 'e.g. Amlodipine'}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Dosage
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={dosage}
                  onChange={(e) => setDosage(e.target.value)}
                  placeholder="e.g. 5 mg, 1 tablet, 5 g"
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Schedule
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {ALL_SLOTS.map((s) => {
                    const active = slots.includes(s);
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => toggleSlot(s)}
                        className={`py-2 rounded-xl text-xs font-semibold border transition ${
                          active
                            ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-500 text-indigo-700 dark:text-indigo-300'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500'
                        }`}
                      >
                        {SLOT_LABELS[s]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Food Timing
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {ALL_TIMINGS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTiming(t)}
                      className={`py-2 rounded-xl text-xs font-semibold border transition ${
                        timing === t
                          ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-500 text-indigo-700 dark:text-indigo-300'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500'
                      }`}
                    >
                      {TIMING_LABELS[t]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Optional Pill Stock & Refill Alert */}
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 space-y-2">
                <p className="text-[0.6875rem] font-bold text-slate-700 dark:text-slate-200">
                  Refill Counter (Optional)
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[0.625rem] font-medium text-slate-500 mb-1">
                      Pills / Doses in Stock
                    </label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={5000}
                      value={stockCountStr}
                      onChange={(e) => setStockCountStr(e.target.value)}
                      placeholder="Leave blank if off"
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold tabular-nums text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[0.625rem] font-medium text-slate-500 mb-1">
                      Alert When ≤ Days Left
                    </label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={365}
                      disabled={stockCountStr.trim() === ''}
                      value={refillThresholdStr}
                      onChange={(e) => setRefillThresholdStr(e.target.value)}
                      placeholder="5"
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold tabular-nums text-slate-900 dark:text-white disabled:opacity-40"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold"
              >
                {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add to Schedule'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
