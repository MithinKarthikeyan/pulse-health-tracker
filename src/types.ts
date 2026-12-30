export type ThemeMode = 'light' | 'dark' | 'system';
export type UnitSystem = 'metric' | 'imperial';

export type MedCategory = 'tablet' | 'supplement';
export type MedSlot = 'morning' | 'afternoon' | 'night';
export type MedTiming = 'before_food' | 'after_food' | 'with_food' | 'anytime';
export type MedLogStatus = 'taken' | 'skipped';

export type SugarContext = 'fasting' | 'post_meal' | 'random';

export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface UserSettings {
  ownerId: string;
  displayName?: string;
  theme: ThemeMode;
  unitSystem: UnitSystem;
  showBloodSugar: boolean;
  stepGoal: number;
  calorieGoal?: number;
  proteinGoalG?: number;
  carbsGoalG?: number;
  fatGoalG?: number;
  waterGoalMl?: number;
  sleepGoalMin?: number;
  heightCm?: number;
  remindersEnabled?: boolean;
  morningMedTime?: string; // HH:MM
  afternoonMedTime?: string; // HH:MM
  nightMedTime?: string; // HH:MM
  bpReminderTime?: string; // HH:MM
  waterReminderTimes?: string[]; // HH:MM[]
  updatedAt: string;
}

export interface MedItem {
  id: string;
  ownerId: string;
  name: string;
  category: MedCategory;
  dosage: string;
  slots: MedSlot[];
  timing: MedTiming;
  active: boolean;
  stockCount?: number;
  refillThreshold?: number;
  createdAt: string;
}

export interface MedLog {
  id: string;
  ownerId: string;
  medItemId: string;
  medName: string;
  category: MedCategory;
  dateKey: string; // YYYY-MM-DD
  slot: MedSlot;
  status: MedLogStatus;
  loggedAt: string;
}

export interface BpLog {
  id: string;
  ownerId: string;
  systolic: number;
  diastolic: number;
  pulse: number;
  tags?: string[];
  notes?: string;
  recordedAt: string;
}

export interface SugarLog {
  id: string;
  ownerId: string;
  valueMgDl: number;
  context: SugarContext;
  recordedAt: string;
}

export interface TemplateExercise {
  name: string;
  defaultSets: number;
  defaultReps: number;
}

export interface WorkoutTemplate {
  id: string;
  ownerId: string;
  name: string;
  exercises: TemplateExercise[];
  createdAt: string;
}

export interface WorkoutSet {
  weightKg: number;
  reps: number;
  isPr?: boolean;
}

export interface WorkoutExerciseLog {
  name: string;
  sets: WorkoutSet[];
}

export interface WorkoutLog {
  id: string;
  ownerId: string;
  name: string;
  templateId?: string;
  durationMin: number;
  exercises: WorkoutExerciseLog[];
  totalVolumeKg: number;
  recordedAt: string;
}

export interface ActivityLog {
  id: string;
  ownerId: string;
  dateKey: string; // YYYY-MM-DD
  steps: number;
  cardioType?: string;
  cardioMinutes: number;
  distanceKm?: number;
  recordedAt: string;
}

export type PortionUnit = 'g' | 'katori' | 'cup' | 'piece';

export interface NutrientProfile {
  calories: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
  fibreG: number | null;
  sugarG: number | null;
  satFatG: number | null;
  sodiumMg: number | null;
  calciumMg: number | null;
  ironMg: number | null;
  potassiumMg: number | null;
  magnesiumMg: number | null;
  zincMg: number | null;
  vitAUg: number | null;
  vitB1Mg: number | null;
  vitB2Mg: number | null;
  vitB3Mg: number | null;
  vitB5Mg: number | null;
  vitB6Mg: number | null;
  vitB7Ug: number | null;
  vitB9Ug: number | null;
  vitB12Ug: number | null;
  vitCMg: number | null;
  vitDUg: number | null;
  vitEMg: number | null;
  vitKUg: number | null;
}

export interface FoodCatalogItem {
  id: string;
  code: string;
  name: string;
  source: string;
  servingUnit: string | null;
  servingGrams: number | null;
  per100g: NutrientProfile;
}

export interface RecipeIngredient {
  name: string;
  source: string;
  grams: number;
  calories: number | null;
  proteinG: number | null;
}

export interface FoodLog {
  id: string;
  ownerId: string;
  dateKey: string; // YYYY-MM-DD
  mealSlot: MealSlot;
  name: string;
  portion?: string;
  grams?: number;
  source?: string;
  sourceCode?: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  nutrients?: NutrientProfile;
  recordedAt: string;
}

export interface SavedMeal {
  id: string;
  ownerId: string;
  name: string;
  defaultSlot: MealSlot;
  portion?: string;
  servingGrams?: number;
  source?: string;
  sourceCode?: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  nutrients?: NutrientProfile;
  ingredients?: RecipeIngredient[];
  createdAt: string;
}

export interface WaterLog {
  id: string;
  ownerId: string;
  dateKey: string; // YYYY-MM-DD
  amountMl: number;
  recordedAt: string;
}

export interface SleepLog {
  id: string;
  ownerId: string;
  dateKey: string; // YYYY-MM-DD
  durationMin: number;
  quality: number; // 1..5
  bedTime?: string; // HH:MM
  wakeTime?: string; // HH:MM
  notes?: string;
  recordedAt: string;
}

export interface WeightLog {
  id: string;
  ownerId: string;
  weightKg: number;
  waistCm?: number;
  bodyFatPct?: number;
  recordedAt: string;
}

export interface MoodLog {
  id: string;
  ownerId: string;
  dateKey: string; // YYYY-MM-DD
  mood: number; // 1..5
  energy: number; // 1..5
  symptoms: string[];
  notes?: string;
  recordedAt: string;
}

export type AppTab = 'today' | 'meds' | 'vitals' | 'gym' | 'food';
export type AppView =
  | AppTab
  | 'water'
  | 'sleep'
  | 'weight'
  | 'mood'
  | 'analytics'
  | 'reminders'
  | 'assistant'
  | 'report'
  | 'settings';
