import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  EmailAuthProvider,
  deleteUser,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signOut,
  type User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { STARTER_SAVED_MEALS, STARTER_TEMPLATES } from '../lib/utils';
import type { ParsedPulseBackup } from '../lib/exportData';
import type {
  ActivityLog,
  BpLog,
  FoodLog,
  MealSlot,
  MedItem,
  MedLog,
  MedLogStatus,
  MedSlot,
  MoodLog,
  SavedMeal,
  SleepLog,
  SugarLog,
  UserSettings,
  WaterLog,
  WeightLog,
  WorkoutLog,
  WorkoutTemplate,
} from '../types';


interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val !== undefined) clean[key] = val;
  }
  return clean;
}

function partialWithDeletes(payload: Record<string, unknown>): Record<string, unknown> {
  const next: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(payload)) {
    next[key] = val === undefined ? deleteField() : val;
  }
  return next;
}

function withOptionalDeletes(
  payload: Record<string, unknown>,
  optionalKeys: string[]
): Record<string, unknown> {
  const next: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(payload)) {
    if (val !== undefined) next[key] = val;
  }
  for (const key of optionalKeys) {
    if (payload[key] === undefined) {
      next[key] = deleteField();
    }
  }
  return next;
}

interface PulseContextValue {
  user: User | null;
  authLoading: boolean;
  authError: string | null;
  isOnline: boolean;
  hasPendingWrites: boolean;
  isStandalone: boolean;
  isIos: boolean;
  canPromptInstall: boolean;
  promptInstall: () => Promise<boolean>;

  settings: UserSettings;
  medItems: MedItem[];
  medLogs: MedLog[];
  bpLogs: BpLog[];
  sugarLogs: SugarLog[];
  workoutTemplates: WorkoutTemplate[];
  workoutLogs: WorkoutLog[];
  activityLogs: ActivityLog[];
  foodLogs: FoodLog[];
  savedMeals: SavedMeal[];
  waterLogs: WaterLog[];
  sleepLogs: SleepLog[];
  weightLogs: WeightLog[];
  moodLogs: MoodLog[];

  signInEmail: (email: string, password: string) => Promise<void>;
  signUpEmail: (email: string, password: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  checkVerified: () => Promise<boolean>;
  unverifiedEmail: string | null;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  deleteAccountAndAllData: (password: string) => Promise<void>;
  restoreFromBackup: (backup: ParsedPulseBackup, mode: 'merge' | 'replace') => Promise<number>;

  updateSettings: (partial: Partial<Omit<UserSettings, 'ownerId' | 'updatedAt'>>) => Promise<void>;

  addMedItem: (item: Omit<MedItem, 'id' | 'ownerId' | 'createdAt'>) => Promise<void>;
  updateMedItem: (id: string, partial: Partial<Omit<MedItem, 'id' | 'ownerId' | 'createdAt'>>) => Promise<void>;
  deleteMedItem: (id: string) => Promise<void>;
  setMedSlotStatus: (
    item: MedItem,
    dateKey: string,
    slot: MedSlot,
    status: MedLogStatus | null
  ) => Promise<void>;

  addBpLog: (entry: Omit<BpLog, 'id' | 'ownerId'>) => Promise<void>;
  updateBpLog: (id: string, entry: Omit<BpLog, 'id' | 'ownerId'>) => Promise<void>;
  deleteBpLog: (id: string) => Promise<void>;

  addSugarLog: (entry: Omit<SugarLog, 'id' | 'ownerId'>) => Promise<void>;
  updateSugarLog: (id: string, entry: Omit<SugarLog, 'id' | 'ownerId'>) => Promise<void>;
  deleteSugarLog: (id: string) => Promise<void>;

  addWorkoutTemplate: (tpl: Omit<WorkoutTemplate, 'id' | 'ownerId' | 'createdAt'>) => Promise<void>;
  updateWorkoutTemplate: (id: string, tpl: Omit<WorkoutTemplate, 'id' | 'ownerId' | 'createdAt'>) => Promise<void>;
  deleteWorkoutTemplate: (id: string) => Promise<void>;
  loadStarterTemplates: () => Promise<void>;

  addWorkoutLog: (log: Omit<WorkoutLog, 'id' | 'ownerId'>) => Promise<void>;
  updateWorkoutLog: (id: string, log: Omit<WorkoutLog, 'id' | 'ownerId'>) => Promise<void>;
  deleteWorkoutLog: (id: string) => Promise<void>;

  addActivityLog: (log: Omit<ActivityLog, 'id' | 'ownerId'>) => Promise<void>;
  updateActivityLog: (id: string, log: Omit<ActivityLog, 'id' | 'ownerId'>) => Promise<void>;
  deleteActivityLog: (id: string) => Promise<void>;

  addFoodLog: (log: Omit<FoodLog, 'id' | 'ownerId'>) => Promise<void>;
  updateFoodLog: (id: string, log: Omit<FoodLog, 'id' | 'ownerId'>) => Promise<void>;
  deleteFoodLog: (id: string) => Promise<void>;
  copyMealsFromDate: (fromDateKey: string, toDateKey: string, slotFilter?: MealSlot) => Promise<number>;

  addSavedMeal: (meal: Omit<SavedMeal, 'id' | 'ownerId' | 'createdAt'>) => Promise<void>;
  updateSavedMeal: (id: string, meal: Omit<SavedMeal, 'id' | 'ownerId' | 'createdAt'>) => Promise<void>;
  deleteSavedMeal: (id: string) => Promise<void>;
  loadStarterSavedMeals: () => Promise<void>;

  addWaterLog: (log: Omit<WaterLog, 'id' | 'ownerId'>) => Promise<void>;
  updateWaterLog: (id: string, log: Omit<WaterLog, 'id' | 'ownerId'>) => Promise<void>;
  deleteWaterLog: (id: string) => Promise<void>;

  addSleepLog: (log: Omit<SleepLog, 'id' | 'ownerId'>) => Promise<void>;
  updateSleepLog: (id: string, log: Omit<SleepLog, 'id' | 'ownerId'>) => Promise<void>;
  deleteSleepLog: (id: string) => Promise<void>;

  addWeightLog: (log: Omit<WeightLog, 'id' | 'ownerId'>) => Promise<void>;
  updateWeightLog: (id: string, log: Omit<WeightLog, 'id' | 'ownerId'>) => Promise<void>;
  deleteWeightLog: (id: string) => Promise<void>;

  addMoodLog: (log: Omit<MoodLog, 'id' | 'ownerId'>) => Promise<void>;
  updateMoodLog: (id: string, log: Omit<MoodLog, 'id' | 'ownerId'>) => Promise<void>;
  deleteMoodLog: (id: string) => Promise<void>;
}

const DEFAULT_SETTINGS: UserSettings = {
  ownerId: '',
  displayName: '',
  theme: 'dark',
  unitSystem: 'metric',
  showBloodSugar: false,
  stepGoal: 8000,
  calorieGoal: 2000,
  proteinGoalG: 120,
  carbsGoalG: 220,
  fatGoalG: 65,
  waterGoalMl: 2500,
  sleepGoalMin: 480,
  updatedAt: new Date().toISOString(),
};

const PulseContext = createContext<PulseContextValue | null>(null);

export const PulseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [pendingFlags, setPendingFlags] = useState<Record<string, boolean>>({});
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [medItems, setMedItems] = useState<MedItem[]>([]);
  const [medLogs, setMedLogs] = useState<MedLog[]>([]);
  const [bpLogs, setBpLogs] = useState<BpLog[]>([]);
  const [sugarLogs, setSugarLogs] = useState<SugarLog[]>([]);
  const [workoutTemplates, setWorkoutTemplates] = useState<WorkoutTemplate[]>([]);
  const [workoutLogs, setWorkoutLogs] = useState<WorkoutLog[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [foodLogs, setFoodLogs] = useState<FoodLog[]>([]);
  const [savedMeals, setSavedMeals] = useState<SavedMeal[]>([]);
  const [waterLogs, setWaterLogs] = useState<WaterLog[]>([]);
  const [sleepLogs, setSleepLogs] = useState<SleepLog[]>([]);
  const [weightLogs, setWeightLogs] = useState<WeightLog[]>([]);
  const [moodLogs, setMoodLogs] = useState<MoodLog[]>([]);

  const isStandalone = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true
    );
  }, []);

  const isIos = useMemo(() => {
    if (typeof navigator === 'undefined') return false;
    return /iphone|ipad|ipod/i.test(navigator.userAgent);
  }, []);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
    };
  }, []);

  // Apply theme to <html>
  useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      const shouldDark =
        settings.theme !== 'light';
      root.classList.toggle('dark', shouldDark);
    };
    apply();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [settings.theme]);

  // Auth & scoped Firestore listeners
  useEffect(() => {
    let unsubs: Unsubscribe[] = [];

    const clearAll = () => {
      unsubs.forEach((u) => u());
      unsubs = [];
      setPendingFlags({});
      setSettings(DEFAULT_SETTINGS);
      setMedItems([]);
      setMedLogs([]);
      setBpLogs([]);
      setSugarLogs([]);
      setWorkoutTemplates([]);
      setWorkoutLogs([]);
      setActivityLogs([]);
      setFoodLogs([]);
      setSavedMeals([]);
      setWaterLogs([]);
      setSleepLogs([]);
      setWeightLogs([]);
      setMoodLogs([]);
    };

    const unsubAuth = onAuthStateChanged(auth, async (u) => {
      clearAll();
      if (!u) {
        setUnverifiedEmail(null);
        setUser(null);
        setAuthLoading(false);
        return;
      }

      try {
        await u.reload();
      } catch {
        // Offline — fall back to cached verification state
      }
      if (!u.emailVerified) {
        // New accounts must confirm their email before any data is read or written.
        setUnverifiedEmail(u.email || '');
        setUser(null);
        setAuthLoading(false);
        return;
      }
      setUnverifiedEmail(null);
      setAuthError(null);
      try {
        await u.reload();
        await u.getIdToken(true);
      } catch {
        // Offline or transient token refresh failure — proceed with cached session
      }

      setUser(u);
      setAuthLoading(false);

      const setFlag = (key: string, pending: boolean) =>
        setPendingFlags((prev) => (prev[key] === pending ? prev : { ...prev, [key]: pending }));

      // 1. User settings
      unsubs.push(
        onSnapshot(
          doc(db, 'userSettings', u.uid),
          { includeMetadataChanges: true },
          (snap) => {
            setFlag('userSettings', snap.metadata.hasPendingWrites);
            if (snap.exists()) {
              setSettings({ ...DEFAULT_SETTINGS, ...(snap.data() as UserSettings) });
            } else {
              setSettings({
                ...DEFAULT_SETTINGS,
                ownerId: u.uid,
                displayName: u.displayName || '',
              });
            }
          },
          (err) => handleFirestoreError(err, OperationType.GET, `userSettings/${u.uid}`)
        )
      );

      // 2. Med items
      unsubs.push(
        onSnapshot(
          query(collection(db, 'medItems'), where('ownerId', '==', u.uid)),
          { includeMetadataChanges: true },
          (snap) => {
            setFlag('medItems', snap.metadata.hasPendingWrites);
            const items = snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<MedItem, 'id'>) }))
              .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
            setMedItems(items);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'medItems')
        )
      );

      // 3. Med logs
      unsubs.push(
        onSnapshot(
          query(collection(db, 'medLogs'), where('ownerId', '==', u.uid)),
          { includeMetadataChanges: true },
          (snap) => {
            setFlag('medLogs', snap.metadata.hasPendingWrites);
            const logs = snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<MedLog, 'id'>) }))
              .sort((a, b) => b.loggedAt.localeCompare(a.loggedAt));
            setMedLogs(logs);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'medLogs')
        )
      );

      // 4. BP logs
      unsubs.push(
        onSnapshot(
          query(collection(db, 'bpLogs'), where('ownerId', '==', u.uid)),
          { includeMetadataChanges: true },
          (snap) => {
            setFlag('bpLogs', snap.metadata.hasPendingWrites);
            const logs = snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<BpLog, 'id'>) }))
              .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
            setBpLogs(logs);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'bpLogs')
        )
      );

      // 5. Blood Sugar logs (optional)
      unsubs.push(
        onSnapshot(
          query(collection(db, 'sugarLogs'), where('ownerId', '==', u.uid)),
          { includeMetadataChanges: true },
          (snap) => {
            setFlag('sugarLogs', snap.metadata.hasPendingWrites);
            const logs = snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<SugarLog, 'id'>) }))
              .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
            setSugarLogs(logs);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'sugarLogs')
        )
      );

      // 6. Workout templates
      unsubs.push(
        onSnapshot(
          query(collection(db, 'workoutTemplates'), where('ownerId', '==', u.uid)),
          { includeMetadataChanges: true },
          (snap) => {
            setFlag('workoutTemplates', snap.metadata.hasPendingWrites);
            const list = snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<WorkoutTemplate, 'id'>) }))
              .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
            setWorkoutTemplates(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'workoutTemplates')
        )
      );

      // 7. Workout logs
      unsubs.push(
        onSnapshot(
          query(collection(db, 'workoutLogs'), where('ownerId', '==', u.uid)),
          { includeMetadataChanges: true },
          (snap) => {
            setFlag('workoutLogs', snap.metadata.hasPendingWrites);
            const list = snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<WorkoutLog, 'id'>) }))
              .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
            setWorkoutLogs(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'workoutLogs')
        )
      );

      // 8. Activity logs (manual steps & cardio)
      unsubs.push(
        onSnapshot(
          query(collection(db, 'activityLogs'), where('ownerId', '==', u.uid)),
          { includeMetadataChanges: true },
          (snap) => {
            setFlag('activityLogs', snap.metadata.hasPendingWrites);
            const list = snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<ActivityLog, 'id'>) }))
              .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
            setActivityLogs(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'activityLogs')
        )
      );

      // 9. Food logs
      unsubs.push(
        onSnapshot(
          query(collection(db, 'foodLogs'), where('ownerId', '==', u.uid)),
          { includeMetadataChanges: true },
          (snap) => {
            setFlag('foodLogs', snap.metadata.hasPendingWrites);
            const list = snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<FoodLog, 'id'>) }))
              .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
            setFoodLogs(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'foodLogs')
        )
      );

      // 10. Saved meals
      unsubs.push(
        onSnapshot(
          query(collection(db, 'savedMeals'), where('ownerId', '==', u.uid)),
          { includeMetadataChanges: true },
          (snap) => {
            setFlag('savedMeals', snap.metadata.hasPendingWrites);
            const list = snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<SavedMeal, 'id'>) }))
              .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
            setSavedMeals(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'savedMeals')
        )
      );

      // 11. Water logs
      unsubs.push(
        onSnapshot(
          query(collection(db, 'waterLogs'), where('ownerId', '==', u.uid)),
          { includeMetadataChanges: true },
          (snap) => {
            setFlag('waterLogs', snap.metadata.hasPendingWrites);
            const list = snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<WaterLog, 'id'>) }))
              .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
            setWaterLogs(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'waterLogs')
        )
      );

      // 12. Sleep logs
      unsubs.push(
        onSnapshot(
          query(collection(db, 'sleepLogs'), where('ownerId', '==', u.uid)),
          { includeMetadataChanges: true },
          (snap) => {
            setFlag('sleepLogs', snap.metadata.hasPendingWrites);
            const list = snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<SleepLog, 'id'>) }))
              .sort((a, b) => {
                const byDate = b.dateKey.localeCompare(a.dateKey);
                return byDate !== 0 ? byDate : b.recordedAt.localeCompare(a.recordedAt);
              });
            setSleepLogs(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'sleepLogs')
        )
      );

      // 13. Weight logs
      unsubs.push(
        onSnapshot(
          query(collection(db, 'weightLogs'), where('ownerId', '==', u.uid)),
          { includeMetadataChanges: true },
          (snap) => {
            setFlag('weightLogs', snap.metadata.hasPendingWrites);
            const list = snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<WeightLog, 'id'>) }))
              .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
            setWeightLogs(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'weightLogs')
        )
      );

      // 14. Mood logs
      unsubs.push(
        onSnapshot(
          query(collection(db, 'moodLogs'), where('ownerId', '==', u.uid)),
          { includeMetadataChanges: true },
          (snap) => {
            setFlag('moodLogs', snap.metadata.hasPendingWrites);
            const list = snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<MoodLog, 'id'>) }))
              .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
            setMoodLogs(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'moodLogs')
        )
      );
    });

    return () => {
      unsubAuth();
      clearAll();
    };
  }, []);

  const hasPendingWrites = useMemo(
    () => Object.values(pendingFlags).some(Boolean),
    [pendingFlags]
  );

  const requireUser = () => {
    const u = auth.currentUser;
    if (!u) throw new Error('Please sign in first.');
    return u;
  };

  const signInEmail = async (email: string, password: string) => {
    setAuthError(null);
    await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
  };

  const signUpEmail = async (email: string, password: string) => {
    setAuthError(null);
    const cred = await createUserWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
    await sendEmailVerification(cred.user);
  };

  const resendVerification = async () => {
    const u = auth.currentUser;
    if (!u) throw new Error('Please sign in first.');
    await sendEmailVerification(u);
  };

  const checkVerified = async (): Promise<boolean> => {
    const u = auth.currentUser;
    if (!u) return false;
    await u.reload();
    if (!u.emailVerified) return false;
    await u.getIdToken(true);
    window.location.reload();
    return true;
  };

  const resetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim().toLowerCase());
  };

  const logout = async () => {
    await signOut(auth);
  };

  const deleteAccountAndAllData = async (password: string) => {
    const u = requireUser();
    if (!u.email) throw new Error('Account email missing.');
    const cred = EmailAuthProvider.credential(u.email, password);
    await reauthenticateWithCredential(u, cred);

    const collectionNames = [
      'medItems',
      'medLogs',
      'bpLogs',
      'sugarLogs',
      'workoutTemplates',
      'workoutLogs',
      'activityLogs',
      'foodLogs',
      'savedMeals',
      'waterLogs',
      'sleepLogs',
      'weightLogs',
      'moodLogs',
    ];

    for (const colName of collectionNames) {
      const snap = await getDocs(query(collection(db, colName), where('ownerId', '==', u.uid)));
      const docs = snap.docs;
      for (let i = 0; i < docs.length; i += 400) {
        const batch = writeBatch(db);
        docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    }

    try {
      await deleteDoc(doc(db, 'userSettings', u.uid));
    } catch {
      // ignore if not created yet
    }

    await deleteUser(u);
  };

  const restoreFromBackup = async (
    backup: ParsedPulseBackup,
    mode: 'merge' | 'replace'
  ): Promise<number> => {
    const u = requireUser();

    // Parent collections MUST be restored before dependent collections (medItems -> medLogs, workoutTemplates -> workoutLogs)
    const orderedEntries: Array<[string, Array<Record<string, unknown>>]> = [
      ['medItems', backup.medItems as unknown as Array<Record<string, unknown>>],
      ['workoutTemplates', backup.workoutTemplates as unknown as Array<Record<string, unknown>>],
      ['medLogs', backup.medLogs as unknown as Array<Record<string, unknown>>],
      ['bpLogs', backup.bpLogs as unknown as Array<Record<string, unknown>>],
      ['sugarLogs', backup.sugarLogs as unknown as Array<Record<string, unknown>>],
      ['workoutLogs', backup.workoutLogs as unknown as Array<Record<string, unknown>>],
      ['activityLogs', backup.activityLogs as unknown as Array<Record<string, unknown>>],
      ['foodLogs', backup.foodLogs as unknown as Array<Record<string, unknown>>],
      ['savedMeals', backup.savedMeals as unknown as Array<Record<string, unknown>>],
      ['waterLogs', backup.waterLogs as unknown as Array<Record<string, unknown>>],
      ['sleepLogs', backup.sleepLogs as unknown as Array<Record<string, unknown>>],
      ['weightLogs', backup.weightLogs as unknown as Array<Record<string, unknown>>],
      ['moodLogs', backup.moodLogs as unknown as Array<Record<string, unknown>>],
    ];

    if (mode === 'replace') {
      for (const [colName] of orderedEntries) {
        const snap = await getDocs(query(collection(db, colName), where('ownerId', '==', u.uid)));
        for (let i = 0; i < snap.docs.length; i += 400) {
          const batch = writeBatch(db);
          snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
          await batch.commit();
        }
      }
    }

    // Track valid parent IDs so orphaned medLogs or deleted workout templates never fail Firestore FK rules
    const validMedItemIds = new Set<string>(mode === 'merge' ? medItems.map((m) => m.id) : []);
    const validTemplateIds = new Set<string>(
      mode === 'merge' ? workoutTemplates.map((t) => t.id) : []
    );

    let restoredCount = 0;
    for (const [colName, items] of orderedEntries) {
      if (!items.length) continue;
      for (let i = 0; i < items.length; i += 400) {
        const batch = writeBatch(db);
        let batchOps = 0;
        for (const raw of items.slice(i, i + 400)) {
          if (!raw || typeof raw !== 'object') continue;
          const { id, ...rest } = raw;
          const payload = stripUndefined({ ...rest, ownerId: u.uid });

          if (colName === 'medLogs') {
            if (typeof payload.medItemId !== 'string' || !validMedItemIds.has(payload.medItemId)) {
              continue;
            }
          }
          if (colName === 'workoutLogs') {
            if (
              typeof payload.templateId === 'string' &&
              !validTemplateIds.has(payload.templateId)
            ) {
              delete payload.templateId;
            }
          }

          const ref =
            typeof id === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(id)
              ? doc(db, colName, id)
              : doc(collection(db, colName));
          batch.set(ref, payload);
          batchOps++;
          restoredCount++;

          if (colName === 'medItems') validMedItemIds.add(ref.id);
          if (colName === 'workoutTemplates') validTemplateIds.add(ref.id);
        }
        if (batchOps > 0) {
          await batch.commit();
        }
      }
    }

    if (backup.settings) {
      const allowedKeys: Array<keyof UserSettings> = [
        'displayName',
        'theme',
        'unitSystem',
        'showBloodSugar',
        'stepGoal',
        'calorieGoal',
        'proteinGoalG',
        'carbsGoalG',
        'fatGoalG',
        'waterGoalMl',
        'sleepGoalMin',
        'heightCm',
        'remindersEnabled',
        'morningMedTime',
        'afternoonMedTime',
        'nightMedTime',
        'bpReminderTime',
        'waterReminderTimes',
      ];
      const safeBackupSettings: Partial<UserSettings> = {};
      const src = backup.settings as Record<string, unknown>;
      for (const k of allowedKeys) {
        if (src[k] !== undefined) {
          (safeBackupSettings as Record<string, unknown>)[k] = src[k];
        }
      }
      const merged: UserSettings = {
        ...DEFAULT_SETTINGS,
        ...settings,
        ...safeBackupSettings,
        ownerId: u.uid,
        updatedAt: new Date().toISOString(),
      };
      await setDoc(doc(db, 'userSettings', u.uid), stripUndefined({ ...merged }));
    }

    return restoredCount;
  };

  const updateSettings = async (
    partial: Partial<Omit<UserSettings, 'ownerId' | 'updatedAt'>>
  ) => {
    const u = requireUser();
    const merged: UserSettings = {
      ...settings,
      ...partial,
      ownerId: u.uid,
      updatedAt: new Date().toISOString(),
    };
    const cleaned = stripUndefined({ ...merged });
    try {
      await setDoc(doc(db, 'userSettings', u.uid), cleaned);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `userSettings/${u.uid}`);
    }
  };

  const addMedItem = async (item: Omit<MedItem, 'id' | 'ownerId' | 'createdAt'>) => {
    const u = requireUser();
    try {
      await addDoc(
        collection(db, 'medItems'),
        stripUndefined({
          ...item,
          ownerId: u.uid,
          createdAt: new Date().toISOString(),
        })
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'medItems');
    }
  };

  const updateMedItem = async (
    id: string,
    partial: Partial<Omit<MedItem, 'id' | 'ownerId' | 'createdAt'>>
  ) => {
    requireUser();
    try {
      await updateDoc(doc(db, 'medItems', id), partialWithDeletes({ ...partial }));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `medItems/${id}`);
    }
  };

  const deleteMedItem = async (id: string) => {
    requireUser();
    try {
      await deleteDoc(doc(db, 'medItems', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `medItems/${id}`);
    }
  };

  const setMedSlotStatus = async (
    item: MedItem,
    dateKey: string,
    slot: MedSlot,
    status: MedLogStatus | null
  ) => {
    const u = requireUser();
    const existing = medLogs.find(
      (l) => l.medItemId === item.id && l.dateKey === dateKey && l.slot === slot
    );
    const wasTaken = existing?.status === 'taken';
    const willBeTaken = status === 'taken';

    try {
      if (status === null) {
        if (existing) {
          await deleteDoc(doc(db, 'medLogs', existing.id));
        }
      } else if (existing) {
        await updateDoc(doc(db, 'medLogs', existing.id), {
          status,
          medName: item.name,
          category: item.category,
          loggedAt: new Date().toISOString(),
        });
      } else {
        await addDoc(collection(db, 'medLogs'), {
          ownerId: u.uid,
          medItemId: item.id,
          medName: item.name,
          category: item.category,
          dateKey,
          slot,
          status,
          loggedAt: new Date().toISOString(),
        });
      }

      // Auto-adjust pill stock count if configured on this medication/supplement
      const liveItem = medItems.find((m) => m.id === item.id) || item;
      if (typeof liveItem.stockCount === 'number') {
        let nextStock: number | null = null;
        if (!wasTaken && willBeTaken) {
          nextStock = Math.max(0, Math.round(liveItem.stockCount - 1));
        } else if (wasTaken && !willBeTaken) {
          nextStock = Math.min(5000, Math.round(liveItem.stockCount + 1));
        }
        if (nextStock !== null && nextStock !== liveItem.stockCount) {
          await updateDoc(doc(db, 'medItems', liveItem.id), { stockCount: nextStock });
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'medLogs');
    }
  };

  const addBpLog = async (entry: Omit<BpLog, 'id' | 'ownerId'>) => {
    const u = requireUser();
    try {
      await addDoc(collection(db, 'bpLogs'), stripUndefined({ ...entry, ownerId: u.uid }));
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'bpLogs');
    }
  };

  const updateBpLog = async (id: string, entry: Omit<BpLog, 'id' | 'ownerId'>) => {
    requireUser();
    try {
      await updateDoc(doc(db, 'bpLogs', id), withOptionalDeletes({ ...entry }, ['tags', 'notes']));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `bpLogs/${id}`);
    }
  };

  const deleteBpLog = async (id: string) => {
    requireUser();
    try {
      await deleteDoc(doc(db, 'bpLogs', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `bpLogs/${id}`);
    }
  };

  const addSugarLog = async (entry: Omit<SugarLog, 'id' | 'ownerId'>) => {
    const u = requireUser();
    try {
      await addDoc(collection(db, 'sugarLogs'), { ...entry, ownerId: u.uid });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'sugarLogs');
    }
  };

  const updateSugarLog = async (id: string, entry: Omit<SugarLog, 'id' | 'ownerId'>) => {
    requireUser();
    try {
      await updateDoc(doc(db, 'sugarLogs', id), { ...entry });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `sugarLogs/${id}`);
    }
  };

  const deleteSugarLog = async (id: string) => {
    requireUser();
    try {
      await deleteDoc(doc(db, 'sugarLogs', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `sugarLogs/${id}`);
    }
  };

  const addWorkoutTemplate = async (
    tpl: Omit<WorkoutTemplate, 'id' | 'ownerId' | 'createdAt'>
  ) => {
    const u = requireUser();
    try {
      await addDoc(collection(db, 'workoutTemplates'), {
        ...tpl,
        ownerId: u.uid,
        createdAt: new Date().toISOString(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'workoutTemplates');
    }
  };

  const updateWorkoutTemplate = async (
    id: string,
    tpl: Omit<WorkoutTemplate, 'id' | 'ownerId' | 'createdAt'>
  ) => {
    requireUser();
    try {
      await updateDoc(doc(db, 'workoutTemplates', id), { ...tpl });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `workoutTemplates/${id}`);
    }
  };

  const deleteWorkoutTemplate = async (id: string) => {
    requireUser();
    try {
      await deleteDoc(doc(db, 'workoutTemplates', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `workoutTemplates/${id}`);
    }
  };

  const loadStarterTemplates = async () => {
    const u = requireUser();
    const batch = writeBatch(db);
    const now = new Date().toISOString();
    STARTER_TEMPLATES.forEach((tpl) => {
      const ref = doc(collection(db, 'workoutTemplates'));
      batch.set(ref, {
        ...tpl,
        ownerId: u.uid,
        createdAt: now,
      });
    });
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'workoutTemplates');
    }
  };

  const addWorkoutLog = async (log: Omit<WorkoutLog, 'id' | 'ownerId'>) => {
    const u = requireUser();
    try {
      await addDoc(collection(db, 'workoutLogs'), stripUndefined({ ...log, ownerId: u.uid }));
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'workoutLogs');
    }
  };

  const updateWorkoutLog = async (id: string, log: Omit<WorkoutLog, 'id' | 'ownerId'>) => {
    requireUser();
    try {
      await updateDoc(doc(db, 'workoutLogs', id), withOptionalDeletes({ ...log }, ['templateId']));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `workoutLogs/${id}`);
    }
  };

  const deleteWorkoutLog = async (id: string) => {
    requireUser();
    try {
      await deleteDoc(doc(db, 'workoutLogs', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `workoutLogs/${id}`);
    }
  };

  const addActivityLog = async (log: Omit<ActivityLog, 'id' | 'ownerId'>) => {
    const u = requireUser();
    try {
      await addDoc(collection(db, 'activityLogs'), stripUndefined({ ...log, ownerId: u.uid }));
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'activityLogs');
    }
  };

  const updateActivityLog = async (id: string, log: Omit<ActivityLog, 'id' | 'ownerId'>) => {
    requireUser();
    try {
      await updateDoc(
        doc(db, 'activityLogs', id),
        withOptionalDeletes({ ...log }, ['cardioType', 'distanceKm'])
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `activityLogs/${id}`);
    }
  };

  const deleteActivityLog = async (id: string) => {
    requireUser();
    try {
      await deleteDoc(doc(db, 'activityLogs', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `activityLogs/${id}`);
    }
  };

  // Phase 2: Food Logs
  const addFoodLog = async (log: Omit<FoodLog, 'id' | 'ownerId'>) => {
    const u = requireUser();
    try {
      await addDoc(collection(db, 'foodLogs'), stripUndefined({ ...log, ownerId: u.uid }));
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'foodLogs');
    }
  };

  const updateFoodLog = async (id: string, log: Omit<FoodLog, 'id' | 'ownerId'>) => {
    requireUser();
    try {
      await updateDoc(doc(db, 'foodLogs', id), withOptionalDeletes({ ...log }, ['portion']));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `foodLogs/${id}`);
    }
  };

  const deleteFoodLog = async (id: string) => {
    requireUser();
    try {
      await deleteDoc(doc(db, 'foodLogs', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `foodLogs/${id}`);
    }
  };

  const copyMealsFromDate = async (
    fromDateKey: string,
    toDateKey: string,
    slotFilter?: MealSlot
  ): Promise<number> => {
    const u = requireUser();
    const sourceItems = foodLogs.filter(
      (l) => l.dateKey === fromDateKey && (!slotFilter || l.mealSlot === slotFilter)
    );
    if (sourceItems.length === 0) return 0;

    const nowIso = new Date().toISOString();
    try {
      for (let i = 0; i < sourceItems.length; i += 400) {
        const batch = writeBatch(db);
        for (const item of sourceItems.slice(i, i + 400)) {
          const ref = doc(collection(db, 'foodLogs'));
          batch.set(
            ref,
            stripUndefined({
              ownerId: u.uid,
              dateKey: toDateKey,
              mealSlot: item.mealSlot,
              name: item.name.slice(0, 100),
              portion: item.portion?.slice(0, 60),
              grams: item.grams,
              source: item.source?.slice(0, 60),
              sourceCode: item.sourceCode?.slice(0, 40),
              calories: Math.max(0, Math.min(10000, Math.round(item.calories))),
              proteinG: Math.max(0, Math.min(500, item.proteinG)),
              carbsG: Math.max(0, Math.min(1000, item.carbsG)),
              fatG: Math.max(0, Math.min(500, item.fatG)),
              nutrients: item.nutrients,
              recordedAt: nowIso,
            })
          );
        }
        await batch.commit();
      }
      return sourceItems.length;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'foodLogs');
      return 0;
    }
  };

  // Phase 2: Saved Meals
  const addSavedMeal = async (meal: Omit<SavedMeal, 'id' | 'ownerId' | 'createdAt'>) => {
    const u = requireUser();
    try {
      await addDoc(
        collection(db, 'savedMeals'),
        stripUndefined({ ...meal, ownerId: u.uid, createdAt: new Date().toISOString() })
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'savedMeals');
    }
  };

  const updateSavedMeal = async (
    id: string,
    meal: Omit<SavedMeal, 'id' | 'ownerId' | 'createdAt'>
  ) => {
    requireUser();
    try {
      await updateDoc(doc(db, 'savedMeals', id), withOptionalDeletes({ ...meal }, ['portion']));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `savedMeals/${id}`);
    }
  };

  const deleteSavedMeal = async (id: string) => {
    requireUser();
    try {
      await deleteDoc(doc(db, 'savedMeals', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `savedMeals/${id}`);
    }
  };

  const loadStarterSavedMeals = async () => {
    const u = requireUser();
    const batch = writeBatch(db);
    const now = new Date().toISOString();
    STARTER_SAVED_MEALS.forEach((meal) => {
      const ref = doc(collection(db, 'savedMeals'));
      batch.set(ref, {
        ...meal,
        ownerId: u.uid,
        createdAt: now,
      });
    });
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'savedMeals');
    }
  };

  // Phase 2: Water Logs
  const addWaterLog = async (log: Omit<WaterLog, 'id' | 'ownerId'>) => {
    const u = requireUser();
    try {
      await addDoc(collection(db, 'waterLogs'), { ...log, ownerId: u.uid });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'waterLogs');
    }
  };

  const updateWaterLog = async (id: string, log: Omit<WaterLog, 'id' | 'ownerId'>) => {
    requireUser();
    try {
      await updateDoc(doc(db, 'waterLogs', id), { ...log });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `waterLogs/${id}`);
    }
  };

  const deleteWaterLog = async (id: string) => {
    requireUser();
    try {
      await deleteDoc(doc(db, 'waterLogs', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `waterLogs/${id}`);
    }
  };

  // Phase 2: Sleep Logs
  const addSleepLog = async (log: Omit<SleepLog, 'id' | 'ownerId'>) => {
    const u = requireUser();
    try {
      await addDoc(collection(db, 'sleepLogs'), stripUndefined({ ...log, ownerId: u.uid }));
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'sleepLogs');
    }
  };

  const updateSleepLog = async (id: string, log: Omit<SleepLog, 'id' | 'ownerId'>) => {
    requireUser();
    try {
      await updateDoc(
        doc(db, 'sleepLogs', id),
        withOptionalDeletes({ ...log }, ['bedTime', 'wakeTime', 'notes'])
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `sleepLogs/${id}`);
    }
  };

  const deleteSleepLog = async (id: string) => {
    requireUser();
    try {
      await deleteDoc(doc(db, 'sleepLogs', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `sleepLogs/${id}`);
    }
  };

  // Phase 2: Weight Logs
  const addWeightLog = async (log: Omit<WeightLog, 'id' | 'ownerId'>) => {
    const u = requireUser();
    try {
      await addDoc(collection(db, 'weightLogs'), stripUndefined({ ...log, ownerId: u.uid }));
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'weightLogs');
    }
  };

  const updateWeightLog = async (id: string, log: Omit<WeightLog, 'id' | 'ownerId'>) => {
    requireUser();
    try {
      await updateDoc(
        doc(db, 'weightLogs', id),
        withOptionalDeletes({ ...log }, ['waistCm', 'bodyFatPct'])
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `weightLogs/${id}`);
    }
  };

  const deleteWeightLog = async (id: string) => {
    requireUser();
    try {
      await deleteDoc(doc(db, 'weightLogs', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `weightLogs/${id}`);
    }
  };

  // Phase 2: Mood Logs
  const addMoodLog = async (log: Omit<MoodLog, 'id' | 'ownerId'>) => {
    const u = requireUser();
    try {
      await addDoc(collection(db, 'moodLogs'), stripUndefined({ ...log, ownerId: u.uid }));
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'moodLogs');
    }
  };

  const updateMoodLog = async (id: string, log: Omit<MoodLog, 'id' | 'ownerId'>) => {
    requireUser();
    try {
      await updateDoc(doc(db, 'moodLogs', id), withOptionalDeletes({ ...log }, ['notes']));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `moodLogs/${id}`);
    }
  };

  const deleteMoodLog = async (id: string) => {
    requireUser();
    try {
      await deleteDoc(doc(db, 'moodLogs', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `moodLogs/${id}`);
    }
  };

  const promptInstall = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    return outcome === 'accepted';
  };

  const value: PulseContextValue = {
    user,
    authLoading,
    authError,
    isOnline,
    hasPendingWrites,
    isStandalone,
    isIos,
    canPromptInstall: !!deferredPrompt,
    promptInstall,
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
    signInEmail,
    signUpEmail,
    resendVerification,
    checkVerified,
    unverifiedEmail,
    resetPassword,
    logout,
    deleteAccountAndAllData,
    restoreFromBackup,
    updateSettings,
    addMedItem,
    updateMedItem,
    deleteMedItem,
    setMedSlotStatus,
    addBpLog,
    updateBpLog,
    deleteBpLog,
    addSugarLog,
    updateSugarLog,
    deleteSugarLog,
    addWorkoutTemplate,
    updateWorkoutTemplate,
    deleteWorkoutTemplate,
    loadStarterTemplates,
    addWorkoutLog,
    updateWorkoutLog,
    deleteWorkoutLog,
    addActivityLog,
    updateActivityLog,
    deleteActivityLog,
    addFoodLog,
    updateFoodLog,
    deleteFoodLog,
    copyMealsFromDate,
    addSavedMeal,
    updateSavedMeal,
    deleteSavedMeal,
    loadStarterSavedMeals,
    addWaterLog,
    updateWaterLog,
    deleteWaterLog,
    addSleepLog,
    updateSleepLog,
    deleteSleepLog,
    addWeightLog,
    updateWeightLog,
    deleteWeightLog,
    addMoodLog,
    updateMoodLog,
    deleteMoodLog,
  };

  return <PulseContext.Provider value={value}>{children}</PulseContext.Provider>;
};

export function usePulse() {
  const ctx = useContext(PulseContext);
  if (!ctx) throw new Error('usePulse must be used within PulseProvider');
  return ctx;
}
