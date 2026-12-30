import React, { useMemo, useState } from 'react';
import {
  Heart,
  AlertTriangle,
  Bookmark,
  Check,
  ChefHat,
  ChevronDown,
  ChevronUp,
  Copy,
  Edit2,
  Plus,
  ScanLine,
  Search,
  Sparkles,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import { usePulse } from '../context/PulseContext';
import { FoodInsight } from './SectionInsights';
import {
  ICMR_RDA_TARGETS,
  PORTION_UNIT_LABELS,
  scaleNutrients,
  sumNutrientsList,
} from '../lib/nutrition';
import {
  formatFriendlyDateKey,
  getTodayKey,
  MEAL_SLOT_LABELS,
  shiftDateKey,
} from '../lib/utils';
import { DateNavigator } from './DateNavigator';
import { FoodSearchPicker, type PickedFoodResult } from './FoodSearchPicker';
import { NutrientPanel } from './NutrientPanel';
import type {
  FoodLog,
  MealSlot,
  NutrientProfile,
  PortionUnit,
  RecipeIngredient,
  SavedMeal,
} from '../types';

const MEAL_SLOTS: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snack'];
const RECIPE_UNITS: PortionUnit[] = ['katori', 'cup', 'piece', 'g'];

interface DraftRecipeIngredient extends RecipeIngredient {
  nutrients: NutrientProfile;
}

export const FoodView: React.FC = () => {
  const {
    settings,
    foodLogs,
    savedMeals,
    addFoodLog,
    updateFoodLog,
    deleteFoodLog,
    copyMealsFromDate,
    addSavedMeal,
    deleteSavedMeal,
    loadStarterSavedMeals,
  } = usePulse();

  const [subTab, setSubTab] = useState<'daily' | 'saved' | 'recipe'>('daily');
  const [selectedDate, setSelectedDate] = useState(getTodayKey());
  const [toast, setToast] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showDailyMicros, setShowDailyMicros] = useState(false);
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  // Search-first picker for logging food
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSlot, setPickerSlot] = useState<MealSlot>('breakfast');
  const [pickerInitialScan, setPickerInitialScan] = useState(false);
  const [copyBusy, setCopyBusy] = useState(false);

  // Manual edit / fallback modal
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [editingFood, setEditingFood] = useState<FoodLog | null>(null);
  const [foodSlot, setFoodSlot] = useState<MealSlot>('breakfast');
  const [foodName, setFoodName] = useState('');
  const [foodPortion, setFoodPortion] = useState('');
  const [foodCalories, setFoodCalories] = useState('');
  const [foodProtein, setFoodProtein] = useState('');
  const [foodCarbs, setFoodCarbs] = useState('');
  const [foodFat, setFoodFat] = useState('');
  const [foodSaving, setFoodSaving] = useState(false);

  // Quick-log slot picker for saved meal / home recipe
  const [quickMeal, setQuickMeal] = useState<SavedMeal | null>(null);
  const [quickQty, setQuickQty] = useState('1');

  // Home Dish Recipe Builder state
  const [recipeName, setRecipeName] = useState('');
  const [recipeSlot, setRecipeSlot] = useState<MealSlot>('lunch');
  const [recipeUnit, setRecipeUnit] = useState<PortionUnit>('katori');
  const [recipeServings, setRecipeServings] = useState('4');
  const [recipeIngredients, setRecipeIngredients] = useState<DraftRecipeIngredient[]>([]);
  const [ingredientPickerOpen, setIngredientPickerOpen] = useState(false);
  const [recipeSaving, setRecipeSaving] = useState(false);

  const todayKey = getTodayKey();
  const calGoal = settings.calorieGoal || 2000;
  const pGoal = settings.proteinGoalG || 120;
  const cGoal = settings.carbsGoalG || 220;
  const fGoal = settings.fatGoalG || 65;

  const showToast = (msg: string) => {
    setActionError(null);
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2500);
  };

  const requestDeleteConfirm = (id: string) => {
    setConfirmDeleteId(id);
    window.setTimeout(() => {
      setConfirmDeleteId((prev) => (prev === id ? null : prev));
    }, 4000);
  };

  const findFav = (item: FoodLog) =>
    savedMeals.find(
      (m) =>
        m.name === item.name &&
        (m.sourceCode ?? '') === (item.sourceCode ?? '') &&
        (m.servingGrams ?? 0) === (item.grams ?? 0)
    );

  const toggleFavourite = async (item: FoodLog) => {
    setActionError(null);
    try {
      const existing = findFav(item);
      if (existing) {
        await deleteSavedMeal(existing.id);
        showToast(`Removed ${item.name} from favourites`);
        return;
      }
      await addSavedMeal({
        name: item.name,
        defaultSlot: item.mealSlot,
        portion: item.portion,
        servingGrams: item.grams,
        source: item.source,
        sourceCode: item.sourceCode,
        calories: item.calories,
        proteinG: item.proteinG,
        carbsG: item.carbsG,
        fatG: item.fatG,
        nutrients: item.nutrients,
      });
      showToast(`Saved ${item.name} to favourites`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update favourites.');
    }
  };

  const handleConfirmDeleteFood = async (id: string) => {
    setActionError(null);
    setConfirmDeleteId(null);
    try {
      await deleteFoodLog(id);
      showToast('Food entry deleted.');
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Could not delete food entry.'
      );
    }
  };

  const handleConfirmDeleteSaved = async (id: string) => {
    setActionError(null);
    setConfirmDeleteId(null);
    try {
      await deleteSavedMeal(id);
      showToast('Saved meal deleted.');
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Could not delete saved meal.'
      );
    }
  };

  const dayLogs = useMemo(
    () => foodLogs.filter((l) => l.dateKey === selectedDate),
    [foodLogs, selectedDate]
  );

  const prevDateKey = useMemo(() => shiftDateKey(selectedDate, -1), [selectedDate]);
  const prevDayLogs = useMemo(
    () => foodLogs.filter((l) => l.dateKey === prevDateKey),
    [foodLogs, prevDateKey]
  );
  const prevDateLabel = useMemo(() => {
    const label = formatFriendlyDateKey(prevDateKey);
    return label === 'Yesterday' ? 'Yesterday' : label;
  }, [prevDateKey]);

  const totals = useMemo(() => {
    return dayLogs.reduce(
      (acc, l) => ({
        calories: acc.calories + l.calories,
        proteinG: acc.proteinG + l.proteinG,
        carbsG: acc.carbsG + l.carbsG,
        fatG: acc.fatG + l.fatG,
      }),
      { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 }
    );
  }, [dayLogs]);

  const dailyFullNutrients = useMemo(
    () => sumNutrientsList(dayLogs.map((l) => l.nutrients)),
    [dayLogs]
  );

  const calPct = Math.min(100, Math.round((totals.calories / Math.max(1, calGoal)) * 100));
  const remainingCal = Math.round(calGoal - totals.calories);

  const openSearchForSlot = (slot: MealSlot, initialScan = false) => {
    setActionError(null);
    setPickerSlot(slot);
    setPickerInitialScan(initialScan);
    setPickerOpen(true);
  };

  const handleCopyPrevMeals = async (slotFilter?: MealSlot) => {
    if (copyBusy) return;
    setCopyBusy(true);
    setActionError(null);
    try {
      const count = await copyMealsFromDate(prevDateKey, selectedDate, slotFilter);
      if (count > 0) {
        showToast(
          slotFilter
            ? `Copied ${count} ${MEAL_SLOT_LABELS[slotFilter].toLowerCase()} item${count === 1 ? '' : 's'} from ${prevDateLabel}`
            : `Copied ${count} meal item${count === 1 ? '' : 's'} from ${prevDateLabel}`
        );
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not copy meals.');
    } finally {
      setCopyBusy(false);
    }
  };

  const handlePickedFood = async (picked: PickedFoodResult, alsoSaveFav: boolean) => {
    const cal = Math.min(
      10000,
      Math.max(0, picked.nutrients.calories !== null ? Math.round(picked.nutrients.calories) : 0)
    );
    const pro = Math.min(
      500,
      Math.max(0, picked.nutrients.proteinG !== null ? Math.round(picked.nutrients.proteinG * 10) / 10 : 0)
    );
    const carb = Math.min(
      1000,
      Math.max(0, picked.nutrients.carbsG !== null ? Math.round(picked.nutrients.carbsG * 10) / 10 : 0)
    );
    const fat = Math.min(
      500,
      Math.max(0, picked.nutrients.fatG !== null ? Math.round(picked.nutrients.fatG * 10) / 10 : 0)
    );
    const safeGrams = Math.min(10000, Math.max(0.1, picked.grams));
    const safeSourceCode = picked.sourceCode?.trim()
      ? picked.sourceCode.trim().slice(0, 40)
      : undefined;

    await addFoodLog({
      dateKey: selectedDate,
      mealSlot: pickerSlot,
      name: picked.name.trim().slice(0, 100) || 'Food item',
      portion: picked.portionLabel.trim().slice(0, 60) || undefined,
      grams: safeGrams,
      source: picked.source.trim().slice(0, 60) || undefined,
      sourceCode: safeSourceCode,
      calories: cal,
      proteinG: pro,
      carbsG: carb,
      fatG: fat,
      nutrients: picked.nutrients,
      recordedAt: new Date().toISOString(),
    });

    if (alsoSaveFav) {
      await addSavedMeal({
        name: picked.name.trim().slice(0, 100) || 'Food item',
        defaultSlot: pickerSlot,
        portion: picked.portionLabel.trim().slice(0, 60) || undefined,
        servingGrams: safeGrams,
        source: picked.source.trim().slice(0, 60) || undefined,
        sourceCode: safeSourceCode,
        calories: cal,
        proteinG: pro,
        carbsG: carb,
        fatG: fat,
        nutrients: picked.nutrients,
      });
    }
    setPickerOpen(false);
    showToast(`Logged ${picked.name} (${picked.portionLabel})`);
  };

  const openManualAdd = (slot: MealSlot) => {
    setEditingFood(null);
    setFoodSlot(slot);
    setFoodName('');
    setFoodPortion('');
    setFoodCalories('');
    setFoodProtein('');
    setFoodCarbs('');
    setFoodFat('');
    setManualModalOpen(true);
  };

  const openEditFood = (log: FoodLog) => {
    setEditingFood(log);
    setFoodSlot(log.mealSlot);
    setFoodName(log.name);
    setFoodPortion(log.portion || '');
    setFoodCalories(String(log.calories));
    setFoodProtein(String(log.proteinG));
    setFoodCarbs(String(log.carbsG));
    setFoodFat(String(log.fatG));
    setManualModalOpen(true);
  };

  const handleSaveManualFood = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = foodName.trim().slice(0, 100);
    if (!name) return;
    const calories = Math.max(0, Math.min(10000, Math.round(Number(foodCalories) || 0)));
    const proteinG = Math.max(0, Math.min(500, Math.round((Number(foodProtein) || 0) * 10) / 10));
    const carbsG = Math.max(0, Math.min(1000, Math.round((Number(foodCarbs) || 0) * 10) / 10));
    const fatG = Math.max(0, Math.min(500, Math.round((Number(foodFat) || 0) * 10) / 10));
    const portion = foodPortion.trim().slice(0, 60) || undefined;
    const updatedNutrients = editingFood?.nutrients
      ? {
          ...editingFood.nutrients,
          calories,
          proteinG,
          carbsG,
          fatG,
        }
      : undefined;

    setFoodSaving(true);
    setActionError(null);
    try {
      const payload: Omit<FoodLog, 'id' | 'ownerId'> = {
        dateKey: selectedDate,
        mealSlot: foodSlot,
        name,
        portion,
        grams: editingFood?.grams,
        source: (editingFood?.source || 'Manual').slice(0, 60),
        sourceCode: editingFood?.sourceCode?.slice(0, 40),
        calories,
        proteinG,
        carbsG,
        fatG,
        nutrients: updatedNutrients,
        recordedAt: editingFood?.recordedAt || new Date().toISOString(),
      };
      if (editingFood) {
        await updateFoodLog(editingFood.id, payload);
      } else {
        await addFoodLog(payload);
      }
      setManualModalOpen(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not save food entry.');
    } finally {
      setFoodSaving(false);
    }
  };

  const handleQuickLogMeal = async (meal: SavedMeal, slot: MealSlot) => {
    const qty = Math.max(0.25, Math.min(20, Number(quickQty) || 1));
    const scaledNutrients = meal.nutrients
      ? scaleNutrients(meal.nutrients, qty * 100)
      : undefined;
    const rawGrams = meal.servingGrams ? Math.round(meal.servingGrams * qty * 10) / 10 : undefined;
    const grams = rawGrams !== undefined ? Math.max(0.1, Math.min(10000, rawGrams)) : undefined;
    const portionStr =
      qty === 1
        ? meal.portion
        : `${qty} × ${meal.portion || 'serving'}${grams ? ` (${grams} g)` : ''}`;

    setActionError(null);
    try {
      await addFoodLog({
        dateKey: selectedDate,
        mealSlot: slot,
        name: meal.name.slice(0, 100),
        portion: portionStr?.trim().slice(0, 60) || undefined,
        grams,
        source: (meal.source || 'Saved Meal').slice(0, 60),
        sourceCode: meal.sourceCode?.slice(0, 40),
        calories: Math.max(0, Math.min(10000, Math.round(meal.calories * qty))),
        proteinG: Math.max(0, Math.min(500, Math.round(meal.proteinG * qty * 10) / 10)),
        carbsG: Math.max(0, Math.min(1000, Math.round(meal.carbsG * qty * 10) / 10)),
        fatG: Math.max(0, Math.min(500, Math.round(meal.fatG * qty * 10) / 10)),
        nutrients: scaledNutrients,
        recordedAt: new Date().toISOString(),
      });
      setQuickMeal(null);
      setQuickQty('1');
      showToast(`Added ${meal.name} to ${MEAL_SLOT_LABELS[slot]}`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not log saved meal.');
    }
  };

  // Recipe Builder computed totals
  const recipeTotalGrams = useMemo(
    () => Math.round(recipeIngredients.reduce((acc, i) => acc + i.grams, 0) * 10) / 10,
    [recipeIngredients]
  );

  const recipeTotalNutrients = useMemo(
    () => sumNutrientsList(recipeIngredients.map((i) => i.nutrients)),
    [recipeIngredients]
  );

  const servingsCount = Math.max(0.5, Number(recipeServings) || 1);
  const perServingGrams = useMemo(
    () => (recipeTotalGrams > 0 ? Math.round((recipeTotalGrams / servingsCount) * 10) / 10 : 0),
    [recipeTotalGrams, servingsCount]
  );

  const perServingNutrients = useMemo(
    () => scaleNutrients(recipeTotalNutrients, (1 / servingsCount) * 100),
    [recipeTotalNutrients, servingsCount]
  );

  const handleAddRecipeIngredient = (picked: PickedFoodResult) => {
    if (recipeIngredients.length >= 30) {
      setActionError('A recipe can have up to 30 ingredients.');
      setIngredientPickerOpen(false);
      return;
    }
    setRecipeIngredients((prev) => [
      ...prev,
      {
        name: picked.name.slice(0, 80),
        source: picked.source.slice(0, 50),
        grams: picked.grams,
        calories: picked.nutrients.calories !== null ? Math.round(picked.nutrients.calories) : null,
        proteinG:
          picked.nutrients.proteinG !== null
            ? Math.round(picked.nutrients.proteinG * 10) / 10
            : null,
        nutrients: picked.nutrients,
      },
    ]);
    setIngredientPickerOpen(false);
  };

  const handleSaveHomeRecipe = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = recipeName.trim();
    if (!cleanName || recipeIngredients.length === 0) return;

    setRecipeSaving(true);
    setActionError(null);
    try {
      const unitLabel = PORTION_UNIT_LABELS[recipeUnit].toLowerCase();
      const storedIngredients: RecipeIngredient[] = recipeIngredients
        .slice(0, 30)
        .map(({ name, source, grams, calories, proteinG }) => ({
          name,
          source,
          grams,
          calories,
          proteinG,
        }));
      const safeServingGrams = Math.max(0.1, Math.min(10000, perServingGrams > 0 ? perServingGrams : 100));

      await addSavedMeal({
        name: cleanName.slice(0, 100),
        defaultSlot: recipeSlot,
        portion: `1 ${unitLabel} (${safeServingGrams} g)`.slice(0, 60),
        servingGrams: safeServingGrams,
        source: 'My Recipe',
        calories: Math.max(
          0,
          Math.min(10000, perServingNutrients.calories !== null ? Math.round(perServingNutrients.calories) : 0)
        ),
        proteinG: Math.max(
          0,
          Math.min(
            500,
            perServingNutrients.proteinG !== null ? Math.round(perServingNutrients.proteinG * 10) / 10 : 0
          )
        ),
        carbsG: Math.max(
          0,
          Math.min(
            1000,
            perServingNutrients.carbsG !== null ? Math.round(perServingNutrients.carbsG * 10) / 10 : 0
          )
        ),
        fatG: Math.max(
          0,
          Math.min(
            500,
            perServingNutrients.fatG !== null ? Math.round(perServingNutrients.fatG * 10) / 10 : 0
          )
        ),
        nutrients: perServingNutrients,
        ingredients: storedIngredients,
      });

      setRecipeName('');
      setRecipeIngredients([]);
      setRecipeServings('4');
      setSubTab('saved');
      showToast(`Saved home recipe "${cleanName}"!`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not save recipe.');
    } finally {
      setRecipeSaving(false);
    }
  };

  const macroBars = [
    { label: 'Protein', val: Math.round(totals.proteinG), goal: pGoal, bar: 'bg-indigo-500' },
    { label: 'Carbs', val: Math.round(totals.carbsG), goal: cGoal, bar: 'bg-green-500' },
    { label: 'Fat', val: Math.round(totals.fatG), goal: fGoal, bar: 'bg-rose-500' },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Food
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Pick a food and everything fills in automatically
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => openSearchForSlot('snack', true)}
            aria-label="Scan barcode"
            className="px-4 py-3 rounded-2xl bg-slate-900 dark:bg-slate-800 text-white text-sm font-semibold flex items-center gap-1.5 active:scale-95 transition"
          >
            <ScanLine className="w-3.5 h-3.5" />
            Scan
          </button>
          <button
            type="button"
            onClick={() => openSearchForSlot('breakfast', false)}
            className="px-4 py-3 rounded-2xl accent-btn text-sm font-bold flex items-center gap-1.5 active:scale-95 transition"
          >
            <Search className="w-4 h-4" />
            Add food
          </button>
        </div>
      </div>

      <FoodInsight />

      {toast && (
        <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
          <Check className="w-4 h-4 shrink-0" />
          {toast}
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="flex items-start justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs font-medium break-words"
        >
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="shrink-0 p-0.5 text-rose-500"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Sub-tabs + Date */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="inline-flex p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-800/80">
          {(
            [
              ['daily', 'Today'],
              ['saved', `♥ Favourites (${savedMeals.length})`],
              ['recipe', 'My Recipes'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${
                subTab === id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {subTab === 'daily' && (
          <DateNavigator value={selectedDate} onChange={setSelectedDate} maxDateKey={todayKey} />
        )}
      </div>

      {/* TAB 1: DAILY LOG */}
      {subTab === 'daily' && (
        <div className="space-y-4">
          {/* 1-Tap Copy Previous Day's Meals Banner (when selected day is empty) */}
          {dayLogs.length === 0 && prevDayLogs.length > 0 && (
            <div className="bg-green-50/80 dark:bg-green-950/30 border border-green-200/80 dark:border-green-900/60 rounded-3xl px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-green-900 dark:text-green-200">
                  Repeat {prevDateLabel === 'Yesterday' ? 'Yesterday’s' : `${prevDateLabel}’s`} Meals?
                </p>
                <p className="text-[0.6875rem] text-green-700/90 dark:text-green-300/80 truncate">
                  {prevDayLogs.length} logged item{prevDayLogs.length === 1 ? '' : 's'} ready to copy in 1 tap
                </p>
              </div>
              <button
                type="button"
                disabled={copyBusy}
                onClick={() => handleCopyPrevMeals()}
                className="px-3 py-2 rounded-2xl bg-green-500 hover:bg-green-600 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 active:scale-95 transition"
              >
                <Copy className="w-3.5 h-3.5" />
                {copyBusy ? 'Copying...' : 'Copy All'}
              </button>
            </div>
          )}

          {/* Daily Summary Card */}
          <section className="glass-card rounded-3xl p-4 space-y-3.5 shadow-2xs">
            <div className="flex items-end justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Calories Eaten
                </p>
                <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                  {Math.round(totals.calories).toLocaleString()}
                  <span className="text-xs font-medium text-slate-400 ml-1">
                    / {calGoal.toLocaleString()} kcal
                  </span>
                </p>
              </div>
              <span
                className={`text-xs font-semibold tabular-nums px-2.5 py-1 rounded-full ${
                  remainingCal >= 0
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                    : 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                }`}
              >
                {remainingCal >= 0
                  ? `${remainingCal.toLocaleString()} left`
                  : `${Math.abs(remainingCal).toLocaleString()} over`}
              </span>
            </div>

            <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  remainingCal >= 0 ? 'bg-green-500' : 'bg-rose-500'
                }`}
                style={{ width: `${calPct}%` }}
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5 pt-1">
              {macroBars.map((m) => {
                const pct = Math.min(100, Math.round((m.val / Math.max(1, m.goal)) * 100));
                return (
                  <div key={m.label}>
                    <div className="flex items-baseline justify-between text-[0.6875rem] mb-1">
                      <span className="font-semibold text-slate-600 dark:text-slate-300">
                        {m.label}
                      </span>
                      <span className="text-slate-400 tabular-nums">
                        {m.val}/{m.goal}g
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${m.bar}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* BP-Aware High-Sodium Alert */}
            {dailyFullNutrients.sodiumMg !== null && dailyFullNutrients.sodiumMg > 2000 && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs font-semibold">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  High Sodium: {Math.round(dailyFullNutrients.sodiumMg).toLocaleString()} mg (above 2,000 mg BP limit)
                </span>
              </div>
            )}

            {/* Expandable Daily Vitamins, Minerals & ICMR-NIN RDA Targets */}
            {dayLogs.some((l) => l.nutrients) && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowDailyMicros((v) => !v)}
                  className="w-full flex items-center justify-between text-xs font-semibold text-green-600 dark:text-green-400"
                >
                  <span>Today’s Vitamins, Minerals & ICMR-NIN Targets</span>
                  {showDailyMicros ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
                {showDailyMicros && (
                  <div className="mt-3 space-y-3">
                    <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 p-3 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <p className="text-[0.6875rem] font-bold text-slate-700 dark:text-slate-200">
                          Daily ICMR-NIN Micronutrient & Sodium Targets
                        </p>
                        <span className="text-[0.625rem] text-slate-400">Never guesses missing data</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {ICMR_RDA_TARGETS.map((t) => {
                          const val = dailyFullNutrients[t.key];
                          const available = val !== null && Number.isFinite(val);
                          const pct = available
                            ? Math.min(100, Math.round(((val as number) / t.target) * 100))
                            : 0;
                          const rawPct = available
                            ? Math.round(((val as number) / t.target) * 100)
                            : 0;
                          const isOverMax = available && t.kind === 'max' && (val as number) > t.target;
                          const isMetMin = available && t.kind === 'min' && (val as number) >= t.target;

                          return (
                            <div
                              key={t.key}
                              className="px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 space-y-1"
                            >
                              <div className="flex items-baseline justify-between gap-1 text-[0.6875rem]">
                                <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                                  {t.label}
                                </span>
                                {available ? (
                                  <span
                                    className={`tabular-nums font-bold shrink-0 ${
                                      isOverMax
                                        ? 'text-rose-600 dark:text-rose-400'
                                        : isMetMin
                                        ? 'text-emerald-600 dark:text-emerald-400'
                                        : 'text-slate-600 dark:text-slate-300'
                                    }`}
                                  >
                                    {(val as number).toFixed(t.decimals)} / {t.kind === 'max' ? '<' : ''}
                                    {t.target} {t.unit}
                                  </span>
                                ) : (
                                  <span className="text-[0.625rem] italic text-slate-400 shrink-0">
                                    not available
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2">
                                <div className="h-1.5 flex-1 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                  {available && (
                                    <div
                                      className={`h-full rounded-full ${
                                        isOverMax
                                          ? 'bg-rose-500'
                                          : isMetMin
                                          ? 'bg-emerald-500'
                                          : t.kind === 'max'
                                          ? 'bg-teal-500'
                                          : 'bg-green-500'
                                      }`}
                                      style={{ width: `${pct}%` }}
                                    />
                                  )}
                                </div>
                                {available && (
                                  <span className="text-[0.625rem] font-semibold tabular-nums text-slate-400 w-9 text-right">
                                    {rawPct}%
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <NutrientPanel nutrients={dailyFullNutrients} />
                  </div>
                )}
              </div>
            )}
          </section>

          {savedMeals.length === 0 && dayLogs.length > 0 && (
            <p className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400 px-1">
              <Heart className="w-4 h-4 text-rose-500" /> Tap the heart on any food to save it as a favourite.
            </p>
          )}

          {/* 1-Tap Saved Meals & Home Recipes Strip */}
          {savedMeals.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1 flex items-center gap-1">
                <Bookmark className="w-3.5 h-3.5" />
                Favourites — tap to add
              </h2>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {savedMeals.map((meal) => (
                  <button
                    key={meal.id}
                    type="button"
                    onClick={() => {
                      setQuickMeal(meal);
                      setQuickQty('1');
                    }}
                    className="shrink-0 px-3 py-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-green-400 text-left transition active:scale-95"
                  >
                    <p className="text-xs font-bold text-slate-900 dark:text-white whitespace-nowrap">
                      {meal.name}
                    </p>
                    <p className="text-[0.625rem] text-slate-400 tabular-nums whitespace-nowrap">
                      {meal.calories} kcal · P{meal.proteinG}g
                      {meal.source ? ` · ${meal.source}` : ''}
                    </p>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* 4 Meal Slots */}
          <div className="space-y-3">
            {MEAL_SLOTS.map((slot) => {
              const items = dayLogs.filter((l) => l.mealSlot === slot);
              const prevSlotItems = prevDayLogs.filter((l) => l.mealSlot === slot);
              const slotCal = Math.round(items.reduce((acc, i) => acc + i.calories, 0));
              return (
                <section
                  key={slot}
                  className="glass-card rounded-3xl p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        {MEAL_SLOT_LABELS[slot]}
                      </h3>
                      <p className="text-[0.6875rem] text-slate-400 tabular-nums">{slotCal} kcal</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {items.length === 0 && prevSlotItems.length > 0 && (
                        <button
                          type="button"
                          disabled={copyBusy}
                          onClick={() => handleCopyPrevMeals(slot)}
                          className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/70 text-slate-600 dark:text-slate-300 text-[0.6875rem] font-semibold flex items-center gap-1 transition"
                        >
                          <Copy className="w-3 h-3" />
                          Copy {prevDateLabel === 'Yesterday' ? 'Yest.' : 'Prev'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openSearchForSlot(slot, false)}
                        className="px-3 py-1.5 rounded-xl bg-green-50 dark:bg-green-950/50 text-green-700 dark:text-green-300 text-xs font-semibold flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add
                      </button>
                    </div>
                  </div>

                  {items.length > 0 && (
                    <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                      {items.map((item) => {
                        const expanded = expandedLogId === item.id;
                        return (
                          <div key={item.id} className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedLogId(expanded ? null : item.id)
                                }
                                className="min-w-0 flex-1 text-left"
                              >
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                                    {item.name}
                                    {item.portion && (
                                      <span className="text-slate-400 font-normal ml-1">
                                        ({item.portion})
                                      </span>
                                    )}
                                  </p>
                                  {item.source && (
                                    <span className="text-[0.5625rem] font-semibold px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                                      {item.source}
                                    </span>
                                  )}
                                </div>
                                <p className="text-[0.6875rem] text-slate-400 tabular-nums mt-0.5">
                                  {item.calories} kcal · P {item.proteinG}g · C {item.carbsG}g · F{' '}
                                  {item.fatG}g
                                  {item.nutrients && (
                                    <span className="ml-1.5 text-green-600 dark:text-green-400 font-medium">
                                      {expanded ? 'Hide nutrients' : 'Full nutrients'}
                                    </span>
                                  )}
                                </p>
                              </button>
                              <div className="flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => toggleFavourite(item)}
                                  aria-label={findFav(item) ? 'Remove from favourites' : 'Add to favourites'}
                                  className={`p-2 rounded-xl transition active:scale-90 ${findFav(item) ? 'text-rose-500' : 'text-slate-400 hover:text-rose-500'}`}
                                >
                                  <Heart className={`w-5 h-5 ${findFav(item) ? 'fill-current' : ''}`} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditFood(item)}
                                  aria-label="Edit food"
                                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                {confirmDeleteId === item.id ? (
                                  <button
                                    type="button"
                                    onClick={() => handleConfirmDeleteFood(item.id)}
                                    className="px-2 py-1 rounded-xl bg-rose-600 text-white text-[0.625rem] font-bold"
                                  >
                                    Delete?
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => requestDeleteConfirm(item.id)}
                                    aria-label="Delete food"
                                    className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>

                            {expanded && item.nutrients && (
                              <div className="pt-1 pb-1">
                                <NutrientPanel
                                  nutrients={item.nutrients}
                                  source={item.source}
                                  sourceCode={item.sourceCode}
                                  gramsLabel={item.grams ? `${item.grams} g` : item.portion}
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: SAVED MEALS & HOME RECIPES */}
      {subTab === 'saved' && (
        <div className="space-y-3">
          {savedMeals.length === 0 ? (
            <div className="glass-card rounded-3xl p-7 text-center">
              <Utensils className="w-9 h-9 text-green-500 mx-auto mb-2.5" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                No saved meals or recipes yet
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Build a custom home dish with your own ingredients & oil, or save any food from search.
              </p>
              <div className="flex items-center justify-center gap-2 mt-4 flex-wrap">
                <button
                  type="button"
                  onClick={() => setSubTab('recipe')}
                  className="px-4 py-2 rounded-2xl bg-green-500 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <ChefHat className="w-3.5 h-3.5" />
                  Build Home Recipe
                </button>
                <button
                  type="button"
                  onClick={() => loadStarterSavedMeals()}
                  className="px-4 py-2 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold"
                >
                  Load Starter Meals
                </button>
              </div>
            </div>
          ) : (
            savedMeals.map((meal) => (
              <div
                key={meal.id}
                className="glass-card rounded-3xl p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        {meal.name}
                      </h3>
                      <span className="text-[0.625rem] font-semibold px-2 py-0.5 rounded-full bg-green-50 dark:bg-green-950/50 text-green-700 dark:text-green-300">
                        {meal.source || MEAL_SLOT_LABELS[meal.defaultSlot]}
                      </span>
                    </div>
                    <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                      {meal.portion ? `${meal.portion} · ` : ''}
                      {meal.calories} kcal · P {meal.proteinG}g · C {meal.carbsG}g · F {meal.fatG}g
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setQuickMeal(meal);
                        setQuickQty('1');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-green-500 text-white text-[0.6875rem] font-semibold"
                    >
                      Log
                    </button>
                    {confirmDeleteId === `saved:${meal.id}` ? (
                      <button
                        type="button"
                        onClick={() => handleConfirmDeleteSaved(meal.id)}
                        className="px-2 py-1 rounded-xl bg-rose-600 text-white text-[0.625rem] font-bold"
                      >
                        Delete?
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => requestDeleteConfirm(`saved:${meal.id}`)}
                        aria-label="Delete saved meal"
                        className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                {meal.ingredients && meal.ingredients.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1 border-t border-slate-100 dark:border-slate-800">
                    {meal.ingredients.map((ing, i) => (
                      <span
                        key={i}
                        className="text-[0.625rem] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                      >
                        {ing.name} ({ing.grams}g)
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 3: HOME DISH RECIPE BUILDER */}
      {subTab === 'recipe' && (
        <form onSubmit={handleSaveHomeRecipe} className="space-y-4">
          <section className="glass-card rounded-3xl p-4 space-y-3.5 shadow-2xs">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-green-50 dark:bg-green-950/60 text-green-600 dark:text-green-400 flex items-center justify-center shrink-0">
                <ChefHat className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Build a Home Dish Recipe
                </h2>
                <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
                  Add your exact ingredients & cooking oil — nutrition calculates automatically
                </p>
              </div>
            </div>

            <div>
              <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">
                Dish Name
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={recipeName}
                onChange={(e) => setRecipeName(e.target.value)}
                placeholder="e.g. Home Sambar, Mom's Chicken Curry, Dal Tadka"
                className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">
                  Default Meal
                </label>
                <select
                  value={recipeSlot}
                  onChange={(e) => setRecipeSlot(e.target.value as MealSlot)}
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100"
                >
                  {MEAL_SLOTS.map((s) => (
                    <option key={s} value={s}>
                      {MEAL_SLOT_LABELS[s]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">
                  Serving Unit
                </label>
                <select
                  value={recipeUnit}
                  onChange={(e) => setRecipeUnit(e.target.value as PortionUnit)}
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100"
                >
                  {RECIPE_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {PORTION_UNIT_LABELS[u]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">
                  Total Servings
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.5"
                  min={0.5}
                  max={50}
                  value={recipeServings}
                  onChange={(e) => setRecipeServings(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-center tabular-nums text-slate-900 dark:text-white"
                />
              </div>
            </div>

            {/* Ingredients List */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Ingredients & Oil ({recipeIngredients.length})
                </span>
                <button
                  type="button"
                  onClick={() => setIngredientPickerOpen(true)}
                  className="px-3 py-1.5 rounded-xl bg-green-50 dark:bg-green-950/50 text-green-700 dark:text-green-300 text-xs font-semibold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Ingredient / Oil
                </button>
              </div>

              {recipeIngredients.length === 0 ? (
                <button
                  type="button"
                  onClick={() => setIngredientPickerOpen(true)}
                  className="w-full py-5 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-500 hover:text-green-600 transition"
                >
                  + Tap to add dal, veggies, rice, paneer, or cooking oil from INDB / USDA / OFF
                </button>
              ) : (
                <div className="space-y-1.5">
                  {recipeIngredients.map((ing, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-slate-50 dark:bg-slate-800/70"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                          {ing.name}
                        </p>
                        <p className="text-[0.625rem] text-slate-400 tabular-nums">
                          {ing.grams} g · {ing.calories !== null ? `${ing.calories} kcal` : 'kcal N/A'} ·{' '}
                          {ing.source}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setRecipeIngredients(recipeIngredients.filter((_, i) => i !== idx))
                        }
                        className="p-1 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Live Per-Serving Nutrition Preview */}
          {recipeIngredients.length > 0 && (
            <section className="glass-card rounded-3xl p-4 space-y-3 shadow-2xs">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-green-500" />
                  Per 1 {PORTION_UNIT_LABELS[recipeUnit]} ({perServingGrams} g)
                </h3>
                <span className="text-[0.6875rem] text-slate-400 tabular-nums">
                  Total dish: {recipeTotalGrams} g
                </span>
              </div>
              <NutrientPanel
                nutrients={perServingNutrients}
                source="My Recipe (Calculated from ingredients)"
              />
            </section>
          )}

          <button
            type="submit"
            disabled={recipeSaving || !recipeName.trim() || recipeIngredients.length === 0}
            className="w-full py-3 rounded-2xl bg-green-500 hover:bg-green-600 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-xs"
          >
            <Check className="w-4 h-4" />
            {recipeSaving ? 'Saving Recipe...' : 'Save Home Recipe'}
          </button>
        </form>
      )}

      {/* Search-First Food Picker (for Daily Log) */}
      <FoodSearchPicker
        open={pickerOpen}
        title={`Add to ${MEAL_SLOT_LABELS[pickerSlot]}`}
        confirmLabel={`Log to ${MEAL_SLOT_LABELS[pickerSlot]}`}
        savedMeals={savedMeals}
        recentFoods={foodLogs}
        initialOpenScanner={pickerInitialScan}
        showSaveFavoriteOption
        allowManualFallback
        onManualFallback={() => {
          setPickerOpen(false);
          setPickerInitialScan(false);
          openManualAdd(pickerSlot);
        }}
        onClose={() => {
          setPickerOpen(false);
          setPickerInitialScan(false);
        }}
        onConfirm={handlePickedFood}
      />

      {/* Search-First Ingredient Picker (for Home Recipe Builder) */}
      <FoodSearchPicker
        open={ingredientPickerOpen}
        title="Add Ingredient or Oil"
        confirmLabel="Add to Recipe"
        savedMeals={savedMeals}
        recentFoods={foodLogs}
        onClose={() => setIngredientPickerOpen(false)}
        onConfirm={(picked) => handleAddRecipeIngredient(picked)}
      />

      {/* Quick-Log Slot Picker for Saved Meal / Home Recipe */}
      {quickMeal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm glass-card rounded-3xl shadow-xl p-5 pb-safe space-y-4">
            <div className="flex items-center justify-between">
              <div className="min-w-0">
                <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                  Log {quickMeal.name}
                </h2>
                <p className="text-xs text-slate-500 tabular-nums">
                  {Math.round(quickMeal.calories * (Number(quickQty) || 1))} kcal · P
                  {Math.round(quickMeal.proteinG * (Number(quickQty) || 1) * 10) / 10}g
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQuickMeal(null)}
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">
                Servings ({quickMeal.portion || '1 serving'})
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="0.5"
                min={0.25}
                value={quickQty}
                onChange={(e) => setQuickQty(e.target.value)}
                className="w-full px-3 py-2 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold text-center tabular-nums text-slate-900 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              {MEAL_SLOTS.map((slot) => (
                <button
                  key={slot}
                  type="button"
                  onClick={() => handleQuickLogMeal(quickMeal, slot)}
                  className={`py-2.5 rounded-2xl text-xs font-semibold border transition ${
                    slot === quickMeal.defaultSlot
                      ? 'bg-green-500 text-white border-green-500'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {MEAL_SLOT_LABELS[slot]}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Manual Edit / Fallback Modal */}
      {manualModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md glass-card rounded-3xl shadow-xl p-5 pb-safe max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {editingFood ? 'Edit Food Entry' : 'Manual Food Entry'}
              </h2>
              <button
                type="button"
                onClick={() => setManualModalOpen(false)}
                className="p-2 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveManualFood} className="space-y-3.5">
              <div className="grid grid-cols-4 gap-1.5">
                {MEAL_SLOTS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setFoodSlot(s)}
                    className={`py-2 rounded-xl text-[0.6875rem] font-semibold border transition ${
                      foodSlot === s
                        ? 'bg-green-500 text-white border-green-500'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500'
                    }`}
                  >
                    {MEAL_SLOT_LABELS[s]}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Food / Meal Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={foodName}
                  onChange={(e) => setFoodName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Portion (optional)
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={foodPortion}
                    onChange={(e) => setFoodPortion(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Calories (kcal)
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    required
                    min={0}
                    max={10000}
                    value={foodCalories}
                    onChange={(e) => setFoodCalories(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold tabular-nums text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">
                    Protein (g)
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.5"
                    min={0}
                    max={500}
                    value={foodProtein}
                    onChange={(e) => setFoodProtein(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-center tabular-nums text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">
                    Carbs (g)
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.5"
                    min={0}
                    max={1000}
                    value={foodCarbs}
                    onChange={(e) => setFoodCarbs(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-center tabular-nums text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[0.6875rem] font-medium text-slate-500 mb-1">
                    Fat (g)
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.5"
                    min={0}
                    max={500}
                    value={foodFat}
                    onChange={(e) => setFoodFat(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-center tabular-nums text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={foodSaving}
                className="w-full py-3 rounded-2xl bg-green-500 hover:bg-green-600 disabled:opacity-60 text-white text-sm font-semibold"
              >
                {foodSaving ? 'Saving...' : editingFood ? 'Save Changes' : 'Log Food'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
