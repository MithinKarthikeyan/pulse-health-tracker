import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Clock,
  Database,
  Loader2,
  Package,
  ScanLine,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  buildRecentFoodCatalogItems,
  getDefaultGramsPerUnit,
  getDefaultPortionUnit,
  loadIndbCatalog,
  PORTION_UNIT_LABELS,
  scaleNutrients,
  searchIndb,
  searchOpenFoodFacts,
  searchUsdaFoods,
} from '../lib/nutrition';
import { BarcodeScannerModal } from './BarcodeScannerModal';
import { NutrientPanel } from './NutrientPanel';
import type {
  FoodCatalogItem,
  FoodLog,
  NutrientProfile,
  PortionUnit,
  SavedMeal,
} from '../types';

export type SearchSourceTab = 'indb' | 'recipes' | 'usda' | 'off';

export interface PickedFoodResult {
  name: string;
  source: string;
  sourceCode?: string;
  portionLabel: string;
  grams: number;
  nutrients: NutrientProfile;
  per100g: NutrientProfile;
}

interface FoodSearchPickerProps {
  open: boolean;
  title?: string;
  confirmLabel?: string;
  savedMeals?: SavedMeal[];
  recentFoods?: FoodLog[];
  initialOpenScanner?: boolean;
  allowManualFallback?: boolean;
  onManualFallback?: () => void;
  onClose: () => void;
  onConfirm: (result: PickedFoodResult, alsoSaveFavorite: boolean) => Promise<void> | void;
  showSaveFavoriteOption?: boolean;
}

const PORTION_UNITS: PortionUnit[] = ['g', 'katori', 'cup', 'piece'];

export const FoodSearchPicker: React.FC<FoodSearchPickerProps> = ({
  open,
  title = 'Search Food & Portion',
  confirmLabel = 'Add Food',
  savedMeals = [],
  recentFoods = [],
  initialOpenScanner = false,
  allowManualFallback = false,
  onManualFallback,
  onClose,
  onConfirm,
  showSaveFavoriteOption = false,
}) => {
  const [sourceTab, setSourceTab] = useState<SearchSourceTab>('indb');
  const [query, setQuery] = useState('');
  const [indbItems, setIndbItems] = useState<FoodCatalogItem[]>([]);
  const [indbLoading, setIndbLoading] = useState(false);

  const [remoteResults, setRemoteResults] = useState<FoodCatalogItem[]>([]);
  const [remoteLoading, setRemoteLoading] = useState(false);
  const [remoteError, setRemoteError] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);

  const [selected, setSelected] = useState<FoodCatalogItem | null>(null);
  const [portionUnit, setPortionUnit] = useState<PortionUnit>('g');
  const [quantity, setQuantity] = useState('100');
  const [gramsPerUnit, setGramsPerUnit] = useState('1');
  const [alsoSaveFav, setAlsoSaveFav] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setScannerOpen(false);
      return;
    }
    setSubmitError(null);
    if (initialOpenScanner) {
      setSourceTab('off');
      setScannerOpen(true);
    }
    setIndbLoading(true);
    loadIndbCatalog()
      .then((items) => setIndbItems(items))
      .catch(() => {})
      .finally(() => setIndbLoading(false));
  }, [open, initialOpenScanner]);

  const recentCatalogItems = useMemo(
    () => buildRecentFoodCatalogItems(recentFoods, 8),
    [recentFoods]
  );

  // Convert savedMeals into searchable FoodCatalogItems
  const recipeCatalogItems: FoodCatalogItem[] = useMemo(() => {
    return savedMeals
      .filter((m) => m.nutrients && (m.servingGrams || 0) > 0)
      .map((m) => {
        const sg = m.servingGrams || 100;
        const per100g = scaleNutrients(m.nutrients!, (100 / sg) * 100);
        return {
          id: `saved:${m.id}`,
          code: m.sourceCode || 'RECIPE',
          name: m.name,
          source: m.source || 'My Recipe',
          servingUnit: m.portion || 'serving',
          servingGrams: sg,
          per100g,
        };
      });
  }, [savedMeals]);

  const localResults = useMemo(() => {
    if (sourceTab === 'indb') {
      return searchIndb(indbItems, query, 25);
    }
    if (sourceTab === 'recipes') {
      const q = query.trim().toLowerCase();
      if (!q) return recipeCatalogItems;
      return recipeCatalogItems.filter((it) => it.name.toLowerCase().includes(q));
    }
    return [];
  }, [sourceTab, indbItems, recipeCatalogItems, query]);

  const runRemoteSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = query.trim();
    if (!q) return;
    setRemoteLoading(true);
    setRemoteError(null);
    try {
      const items =
        sourceTab === 'usda' ? await searchUsdaFoods(q) : await searchOpenFoodFacts(q);
      setRemoteResults(items);
      if (items.length === 0) {
        setRemoteError('No matches found. Try a simpler search term.');
      }
    } catch (err) {
      setRemoteError(err instanceof Error ? err.message : 'Search failed. Check your connection.');
      setRemoteResults([]);
    } finally {
      setRemoteLoading(false);
    }
  };

  const handleSelectItem = (item: FoodCatalogItem) => {
    setSelected(item);
    setSubmitError(null);
    const defUnit = getDefaultPortionUnit(item);
    const defGrams = getDefaultGramsPerUnit(item, defUnit);
    setPortionUnit(defUnit);
    if (defUnit === 'g') {
      setQuantity('100');
      setGramsPerUnit('1');
    } else {
      setQuantity('1');
      setGramsPerUnit(String(defGrams));
    }
    setAlsoSaveFav(false);
  };

  const handleUnitChange = (nextUnit: PortionUnit) => {
    setPortionUnit(nextUnit);
    if (!selected) return;
    if (nextUnit === 'g') {
      const currentTotal = Math.max(1, Math.round((Number(quantity) || 1) * (Number(gramsPerUnit) || 100)));
      setQuantity(String(currentTotal));
      setGramsPerUnit('1');
    } else {
      const defGrams = getDefaultGramsPerUnit(selected, nextUnit);
      setQuantity('1');
      setGramsPerUnit(String(defGrams));
    }
  };

  const totalGrams = useMemo(() => {
    const q = Math.max(0, Number(quantity) || 0);
    if (portionUnit === 'g') return Math.round(q * 10) / 10;
    const gpu = Math.max(0, Number(gramsPerUnit) || 0);
    return Math.round(q * gpu * 10) / 10;
  }, [quantity, gramsPerUnit, portionUnit]);

  const scaledNutrients = useMemo(() => {
    if (!selected) return null;
    return scaleNutrients(selected.per100g, totalGrams);
  }, [selected, totalGrams]);

  const handleConfirm = async () => {
    if (!selected || !scaledNutrients || totalGrams <= 0 || submitting) return;
    if (totalGrams > 10000) {
      setSubmitError('Portion weight must be 10,000 g or less.');
      return;
    }
    const qNum = Number(quantity) || 1;
    const portionLabel =
      portionUnit === 'g'
        ? `${totalGrams} g`
        : `${qNum} ${PORTION_UNIT_LABELS[portionUnit].toLowerCase()}${qNum !== 1 ? 's' : ''} (${totalGrams} g)`;

    setSubmitting(true);
    setSubmitError(null);
    try {
      await onConfirm(
        {
          name: selected.name,
          source: selected.source,
          sourceCode: selected.code || undefined,
          portionLabel,
          grams: totalGrams,
          nutrients: scaledNutrients,
          per100g: selected.per100g,
        },
        alsoSaveFav
      );
      setSelected(null);
      setQuery('');
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Could not save food. Try logging out and signing back in.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  const activeList = sourceTab === 'indb' || sourceTab === 'recipes' ? localResults : remoteResults;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-3">
      <div className="w-full max-w-lg glass-card rounded-3xl shadow-2xl p-4 pb-safe max-h-[92dvh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
            {selected ? selected.name : title}
          </h2>
          <button
            type="button"
            onClick={() => {
              if (selected) setSelected(null);
              else onClose();
            }}
            aria-label="Close"
            className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto pt-3 space-y-3">
          {!selected ? (
            <>
              {/* Source Tabs */}
              <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800">
                {(
                  [
                    ['indb', 'INDB', <Sparkles key="i" className="w-3 h-3" />],
                    ['recipes', 'Recipes', <BookOpen key="r" className="w-3 h-3" />],
                    ['usda', 'USDA', <Database key="u" className="w-3 h-3" />],
                    ['off', 'Packaged', <Package key="o" className="w-3 h-3" />],
                  ] as const
                ).map(([id, label, icon]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setSourceTab(id);
                      setRemoteResults([]);
                      setRemoteError(null);
                    }}
                    className={`py-1.5 px-1 rounded-xl text-[0.6875rem] font-semibold flex items-center justify-center gap-1 transition ${
                      sourceTab === id
                        ? 'bg-white dark:bg-slate-900 text-amber-600 dark:text-amber-400 shadow-2xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {icon}
                    {label}
                  </button>
                ))}
              </div>

              {/* Search Input + Barcode Button */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (sourceTab === 'usda' || sourceTab === 'off') {
                    void runRemoteSearch();
                  }
                }}
                className="flex items-center gap-1.5"
              >
                <div className="relative flex-1 min-w-0">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={
                      sourceTab === 'indb'
                        ? 'Search idli, dosa, sambar, rice, chapati, curd...'
                        : sourceTab === 'recipes'
                        ? 'Search your saved home recipes...'
                        : sourceTab === 'usda'
                        ? 'Search USDA foods (e.g. chicken breast, Greek yogurt)...'
                        : 'Search packaged foods (e.g. Amul paneer, oats)...'
                    }
                    className="w-full pl-9 pr-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                {(sourceTab === 'usda' || sourceTab === 'off') && (
                  <button
                    type="submit"
                    disabled={remoteLoading || !query.trim()}
                    className="px-3 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-xs font-semibold shrink-0"
                  >
                    {remoteLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Search'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setScannerOpen(true)}
                  aria-label="Scan barcode"
                  title="Scan packaged food barcode"
                  className="px-3 py-2.5 rounded-2xl bg-slate-900 dark:bg-slate-800 hover:opacity-90 text-white text-xs font-semibold flex items-center gap-1 shrink-0"
                >
                  <ScanLine className="w-3.5 h-3.5 text-amber-400" />
                  Scan
                </button>
              </form>

              {/* Recent Foods Strip (shown when query is blank) */}
              {!query.trim() && recentCatalogItems.length > 0 && sourceTab === 'indb' && (
                <div className="space-y-1.5">
                  <p className="text-[0.625rem] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-1 px-0.5">
                    <Clock className="w-3 h-3" />
                    Recently Logged
                  </p>
                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    {recentCatalogItems.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectItem(item)}
                        className="shrink-0 px-3 py-2 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/50 hover:border-amber-400 text-left transition active:scale-95"
                      >
                        <p className="text-xs font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          {item.name}
                        </p>
                        <p className="text-[0.625rem] text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                          {item.per100g.calories !== null
                            ? `${Math.round(item.per100g.calories)} kcal/100g`
                            : item.source}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {remoteError && (
                <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 rounded-2xl px-3 py-2">
                  {remoteError}
                </p>
              )}

              {/* Results List */}
              {indbLoading && sourceTab === 'indb' ? (
                <div className="py-10 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" /> Loading Indian Nutrient Databank...
                </div>
              ) : activeList.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400 space-y-1.5">
                  {sourceTab === 'usda' || sourceTab === 'off' ? (
                    <p>Type a food name above and tap <strong>Search</strong>.</p>
                  ) : sourceTab === 'recipes' ? (
                    <p>No saved home recipes yet. Build one in the <strong>Build Recipe</strong> tab!</p>
                  ) : (
                    <p>No INDB matches for “{query}”. Try the <strong>USDA</strong> or <strong>Packaged</strong> tab!</p>
                  )}
                </div>
              ) : (
                <div className="space-y-1.5">
                  {activeList.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectItem(item)}
                      className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 hover:bg-amber-50/70 dark:hover:bg-amber-950/30 border border-slate-200/60 dark:border-slate-700/60 text-left transition flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                          {item.name}
                        </p>
                        <p className="text-[0.625rem] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                          {item.source}
                          {item.servingGrams && item.servingUnit
                            ? ` · ${/^\d/.test(item.servingUnit.trim()) ? item.servingUnit.trim() : `1 ${item.servingUnit.trim()}`} ≈ ${item.servingGrams}g`
                            : ''}
                        </p>
                      </div>
                      <div className="shrink-0 text-right tabular-nums">
                        <p className="text-xs font-bold text-amber-600 dark:text-amber-400">
                          {item.per100g.calories !== null
                            ? `${Math.round(item.per100g.calories)} kcal`
                            : 'N/A'}
                        </p>
                        <p className="text-[0.625rem] text-slate-400">per 100g</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {allowManualFallback && onManualFallback && (
                <button
                  type="button"
                  onClick={onManualFallback}
                  className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-amber-600 text-center"
                >
                  Can’t find it? Enter manually instead
                </button>
              )}
            </>
          ) : (
            /* PORTION & AUTO-NUTRITION PREVIEW */
            <div className="space-y-3.5">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="text-xs font-semibold text-amber-600 dark:text-amber-400"
              >
                ← Pick a different food
              </button>

              {/* Portion Unit Selector */}
              <div className="grid grid-cols-4 gap-1.5">
                {PORTION_UNITS.map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => handleUnitChange(u)}
                    className={`py-2 rounded-xl text-xs font-semibold border transition ${
                      portionUnit === u
                        ? 'bg-amber-500 text-white border-amber-500'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {PORTION_UNIT_LABELS[u]}
                  </button>
                ))}
              </div>

              {/* Quantity & Editable Grams per Portion */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">
                    {portionUnit === 'g' ? 'Weight (grams)' : `How many ${PORTION_UNIT_LABELS[portionUnit].toLowerCase()}s?`}
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min={0.1}
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base font-bold text-center tabular-nums text-slate-900 dark:text-white"
                  />
                </div>

                {portionUnit !== 'g' ? (
                  <div>
                    <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">
                      Grams per {PORTION_UNIT_LABELS[portionUnit].toLowerCase()} (editable)
                    </label>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.5"
                      min={1}
                      value={gramsPerUnit}
                      onChange={(e) => setGramsPerUnit(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base font-bold text-center tabular-nums text-slate-900 dark:text-white"
                    />
                  </div>
                ) : (
                  <div className="flex flex-col justify-end">
                    <div className="grid grid-cols-3 gap-1">
                      {[50, 100, 200].map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => setQuantity(String(g))}
                          className="py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 tabular-nums"
                        >
                          {g}g
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Full Auto-Calculated Nutrition Panel */}
              {scaledNutrients && (
                <NutrientPanel
                  nutrients={scaledNutrients}
                  source={selected.source}
                  sourceCode={selected.code}
                  gramsLabel={`Scaled to ${totalGrams} g`}
                />
              )}

              {showSaveFavoriteOption && (
                <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={alsoSaveFav}
                    onChange={(e) => setAlsoSaveFav(e.target.checked)}
                    className="rounded accent-amber-500 w-4 h-4"
                  />
                  Also save this portion to Saved Meals
                </label>
              )}

              {submitError && (
                <div
                  role="alert"
                  className="text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-2xl px-3 py-2 break-words"
                >
                  {submitError}
                </div>
              )}

              <button
                type="button"
                disabled={totalGrams <= 0 || submitting}
                onClick={handleConfirm}
                className="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-1.5"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    {confirmLabel} ({totalGrams} g)
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>

      <BarcodeScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetectedFood={(food) => {
          setScannerOpen(false);
          handleSelectItem(food);
        }}
      />
    </div>
  );
};
