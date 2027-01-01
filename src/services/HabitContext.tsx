// src/services/HabitContext.tsx
import React, { createContext, useContext, useState, useEffect, useMemo, ReactNode, useRef, useCallback } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { canCreateHabit, FREE_ACTIVE_HABIT_LIMIT } from './subscriptionEntitlements';
import { useSubscription } from './SubscriptionProvider';
import { addLocalDays, calculateCompletionStats, calculateStreakStats, canLogHabitOnDate, getHabitDayStatus, isPausedOnDate, isScheduledOnDate, normalizeSchedule, parseLocalDate } from '../domain/habitEngine';
import { HabitConfigurationSnapshot, HabitKind, HabitLog, HabitPause, HabitReminder, HabitSchedule, TrackingMethod } from '../domain/habitTypes';
import { replaceLocalHabitReminders, cleanupDuplicateNotificationsAsync, schedulePendingHabitsReminderAsync } from './localReminders';
import { usePreferences } from './PreferencesContext';
import { dateKeyInTimezone } from '../domain/preferencesEngine';
import DaymarkTodayWidget from '../widgets/DaymarkTodayWidget';
import SmallHabitWidget from '../widgets/SmallHabitWidget';
import CompactHabitListWidget from '../widgets/CompactHabitListWidget';
import MediumHabitWidget from '../widgets/MediumHabitWidget';
import WeeklyProgressWidget from '../widgets/WeeklyProgressWidget';
import MonthlyProgressWidget from '../widgets/MonthlyProgressWidget';
import { useDeviceIdentity } from './DeviceIdentityProvider';
import { maybeRunDailyGoogleDriveBackup } from './googleDriveBackup';
import { trackEvent } from './analyticsService';
import {
  addNativeWidgetToggleListener,
  consumePendingNativeWidgetToggles,
  syncNativeWidgetSnapshot,
} from '../../modules/daymark-android-widgets';

export interface Habit {
  id: string;
  name: string;
  category: string;
  color: string;
  icon: keyof typeof Ionicons.glyphMap;
  streak: number;
  completedDates: string[]; // YYYY-MM-DD
  targetFrequency: string; // e.g. 'Daily', 'Weekdays', 'Weekends', '3x / week'
  description?: string;
  habitKind?: HabitKind;
  trackingMethod?: TrackingMethod;
  targetValue?: number;
  unit?: string;
  schedule?: HabitSchedule;
  startDate?: string;
  endDate?: string | null;
  archivedAt?: string | null;
  pausedPeriods?: HabitPause[];
  logs?: HabitLog[];
  reminders?: HabitReminder[];
  configurationHistory?: HabitConfigurationSnapshot[];
  configurationEffectiveFrom?: string;
  sortOrder?: number;
}

interface HabitContextType {
  habits: Habit[];
  archivedHabits: Habit[];
  allHabits: Habit[];
  toggleHabit: (id: string, dateStr?: string) => void;
  addHabit: (newHabit: Omit<Habit, 'id' | 'streak' | 'completedDates'>) => { error?: string };
  addMultipleHabits: (newHabits: Omit<Habit, 'id' | 'streak' | 'completedDates'>[]) => void;
  updateHabit: (id: string, changes: Partial<Omit<Habit, 'id' | 'completedDates' | 'streak'>>) => { error?: string };
  moveHabit: (id: string, swapWithId: string) => void;
  archiveHabit: (id: string) => void;
  restoreHabit: (id: string) => void;
  pauseHabit: (id: string, startDate: string, endDate: string | null) => { error?: string };
  resumeHabit: (id: string, date?: string) => void;
  recordHabitLog: (id: string, log: HabitLog) => { error?: string };
  deleteHabit: (id: string) => void;
  todayDateStr: string;
  hasCompletedOnboarding: boolean;
  completeOnboarding: () => void;
  restartOnboarding: () => void;
  isLoadingData: boolean;
  exportDataJson: () => string;
  importHabitsJson: (rawJson: string) => { error?: string; count?: number };
  widgetHabitIds: { small: string | null; medium: string | null };
  setWidgetHabitId: (slot: 'small' | 'medium', habitId: string | null) => void;
  isCelebrationVisible: boolean;
  triggerCelebration: () => void;
  dismissCelebration: () => void;
  stats: {
    completedToday: number;
    totalToday: number;
    remainingToday: number;
    completionRate: number;
    bestStreak: number;
    totalCompletions: number;
  };
}

const STORAGE_KEYS = {
  HABITS: '@daymark_habits_v1',
  ONBOARDING: '@daymark_onboarding_v1',
  WIDGET_HABITS: '@daymark_widget_habits_v1',
};

const INITIAL_HABITS: Habit[] = [];

const HabitContext = createContext<HabitContextType | undefined>(undefined);

export const useHabits = () => {
  const context = useContext(HabitContext);
  if (!context) {
    throw new Error('useHabits must be used within a HabitProvider');
  }
  return context;
};

export const HabitProvider = ({ children }: { children: ReactNode }) => {
  const { deviceOwnerId, isReady } = useDeviceIdentity();
  const { isPro } = useSubscription();
  const { preferences } = usePreferences();
  const [habits, setHabits] = useState<Habit[]>(INITIAL_HABITS);
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState<boolean>(false);
  const [isLoadingData, setIsLoadingData] = useState<boolean>(true);
  const [widgetHabitIds, setWidgetHabitIds] = useState<{ small: string | null; medium: string | null }>({
    small: null,
    medium: null,
  });
  const [isCelebrationVisible, setIsCelebrationVisible] = useState<boolean>(false);
  const habitsRef = useRef(habits);
  const deviceOwnerIdRef = useRef(deviceOwnerId);
  const toggleSideEffectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSavingHabitsRef = useRef(false);

  useEffect(() => {
    habitsRef.current = habits;
    deviceOwnerIdRef.current = deviceOwnerId;
  });

  const todayStr = dateKeyInTimezone(new Date(), preferences.timezone);
  const todayReferenceDate = useMemo(() => parseLocalDate(todayStr) ?? new Date(), [todayStr]);

  const triggerCelebration = () => setIsCelebrationVisible(true);
  const dismissCelebration = () => setIsCelebrationVisible(false);

  // Load recorded data from local AsyncStorage
  useEffect(() => {
    if (!isReady) return;
    let isMounted = true;

    const loadData = async () => {
      try {
        const [savedHabitsJson, savedOnboarding, savedWidgetHabits] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.HABITS),
          AsyncStorage.getItem(STORAGE_KEYS.ONBOARDING),
          AsyncStorage.getItem(STORAGE_KEYS.WIDGET_HABITS),
        ]);

        if (savedWidgetHabits && isMounted) {
          try {
            const parsedWidgets = JSON.parse(savedWidgetHabits) as { small?: string | null; medium?: string | null };
            setWidgetHabitIds({
              small: typeof parsedWidgets.small === 'string' ? parsedWidgets.small : null,
              medium: typeof parsedWidgets.medium === 'string' ? parsedWidgets.medium : null,
            });
          } catch {
            // ignore invalid widget preference
          }
        }

        let localHabits: Habit[] = [];
        if (savedHabitsJson) {
          try {
            const parsed = JSON.parse(savedHabitsJson);
            if (Array.isArray(parsed) && parsed.length > 0) {
              localHabits = parsed.map((item: Habit) =>
                item.habitKind !== 'quit' && (item.trackingMethod === 'count' || item.trackingMethod === 'measurable')
                  ? { ...item, trackingMethod: 'yes_no' as const }
                  : item
              );
              if (isMounted) {
                setHabits(localHabits);
                habitsRef.current = localHabits;
              }
            }
          } catch (parseErr) {
            console.warn('Failed to parse cached habits:', parseErr);
          }
        }

        const isFreshInstall = savedHabitsJson === null && savedOnboarding === null;
        if (savedOnboarding !== null && isMounted) {
          setHasCompletedOnboarding(savedOnboarding === 'true');
        } else if (!isFreshInstall && localHabits.length > 0 && isMounted) {
          setHasCompletedOnboarding(true);
        } else if (isMounted) {
          setHasCompletedOnboarding(false);
        }
      } catch (err) {
        console.error('Failed to load recorded habits:', err);
      } finally {
        if (isMounted) {
          setIsLoadingData(false);
        }
      }
    };

    void loadData();
    return () => { isMounted = false; };
  }, [isReady]);

  const exportDataJson = useCallback(() => {
    const currentHabits = habitsRef.current;
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        totalHabits: currentHabits.length,
        habits: currentHabits,
      },
      null,
      2
    );
  }, []);

  // Reload habits from AsyncStorage on foreground so background notification & widget completions appear immediately
  const toggleHabitRef = useRef<(id: string, dateStr?: string) => void>(() => {});
  useEffect(() => {
    if (!isReady) return;
    const applyPendingFromNativeWidgets = () => {
      const pending = consumePendingNativeWidgetToggles();
      if (!pending.length) return;
      for (const item of pending) {
        const target = habitsRef.current.find(h => h.id === item.habitId);
        if (!target) continue;
        const refDate = parseLocalDate(item.dateStr) ?? new Date();
        const isDone = getHabitDayStatus(target, item.dateStr, refDate) === 'completed';
        if (isDone !== item.completed) {
          toggleHabitRef.current(item.habitId, item.dateStr);
        }
      }
    };

    const sub = AppState.addEventListener('change', state => {
      if (state !== 'active' || toggleSideEffectTimerRef.current || isSavingHabitsRef.current) return;
      void AsyncStorage.getItem(STORAGE_KEYS.HABITS)
        .then(raw => {
          if (raw && !isSavingHabitsRef.current) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              habitsRef.current = parsed;
              setHabits(parsed);
            }
          }
          applyPendingFromNativeWidgets();
        })
        .catch(() => {
          applyPendingFromNativeWidgets();
        });
      void maybeRunDailyGoogleDriveBackup(() => exportDataJson());
    });

    const widgetSub = addNativeWidgetToggleListener(() => {
      applyPendingFromNativeWidgets();
    });

    return () => {
      sub.remove();
      widgetSub.remove();
    };
  }, [isReady, exportDataJson]);

  // Also consume any native widget toggles made while app was killed once initial data finishes loading
  const consumedInitialWidgetTogglesRef = useRef(false);
  useEffect(() => {
    if (isLoadingData || consumedInitialWidgetTogglesRef.current) return;
    consumedInitialWidgetTogglesRef.current = true;
    const pending = consumePendingNativeWidgetToggles();
    if (!pending.length) return;
    for (const item of pending) {
      const target = habitsRef.current.find(h => h.id === item.habitId);
      if (!target) continue;
      const refDate = parseLocalDate(item.dateStr) ?? new Date();
      const isDone = getHabitDayStatus(target, item.dateStr, refDate) === 'completed';
      if (isDone !== item.completed) {
        toggleHabitRef.current(item.habitId, item.dateStr);
      }
    }
  }, [isLoadingData]);

  const saveHabits = async (updated: Habit[]) => {
    setHabits(updated);
    habitsRef.current = updated;
    isSavingHabitsRef.current = true;
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.HABITS, JSON.stringify(updated));
    } catch (err) {
      console.error('Failed to save recorded habits locally:', err);
    } finally {
      isSavingHabitsRef.current = false;
    }
  };

  const refreshReminderSchedule = async (habit: Habit, fallbackHabits: Habit[], previous?: Habit) => {
    try {
      const reminders = await replaceLocalHabitReminders(
        { ...habit, notificationsEnabled: preferences.notifications.daily, soundEnabled: preferences.soundEnabled },
        previous?.reminders,
      );
      const latest = habitsRef.current.length > 0 || fallbackHabits.length === 0 ? habitsRef.current : fallbackHabits;
      const current = latest.find(item => item.id === habit.id);
      if (!current) return;
      const changed = { ...current, reminders };
      const updated = latest.map(item => item.id === habit.id ? changed : item);
      await saveHabits(updated);
    } catch (error) {
      console.warn('Habit reminders remain saved but could not be scheduled:', error);
    }
  };

  const saveAndUpdateReminders = (updated: Habit[], changed: Habit) => {
    const previous = habits.find(item => item.id === changed.id);
    void saveHabits(updated);
    if (!previous || JSON.stringify(previous.reminders) !== JSON.stringify(changed.reminders)
      || JSON.stringify(previous.schedule) !== JSON.stringify(changed.schedule)
      || JSON.stringify(previous.pausedPeriods) !== JSON.stringify(changed.pausedPeriods)
      || Boolean(previous.archivedAt) !== Boolean(changed.archivedAt)) {
      void refreshReminderSchedule(changed, updated, previous);
    }
  };

  const lastReminderSettingsRef = useRef({ enabled: preferences.notifications.daily, sound: preferences.soundEnabled });
  const hasInitializedRemindersRef = useRef(false);
  useEffect(() => {
    if (isLoadingData) return;
    const previous = lastReminderSettingsRef.current;
    const prefChanged = previous.enabled !== preferences.notifications.daily || previous.sound !== preferences.soundEnabled;
    if (!hasInitializedRemindersRef.current || prefChanged) {
      hasInitializedRemindersRef.current = true;
      lastReminderSettingsRef.current = { enabled: preferences.notifications.daily, sound: preferences.soundEnabled };
      void cleanupDuplicateNotificationsAsync(habits);
      habits.filter(habit => !habit.archivedAt && habit.reminders?.length).forEach(habit => { void refreshReminderSchedule(habit, habits, habit); });
      void schedulePendingHabitsReminderAsync(habits, {
        notificationsEnabled: preferences.notifications.daily,
        soundEnabled: preferences.soundEnabled,
        todayDateStr: todayStr,
        timezone: preferences.timezone,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preferences.notifications.daily, preferences.soundEnabled, isLoadingData]);

  const scheduleDeferredToggleEffects = useCallback((shouldReschedulePendingReminder: boolean) => {
    if (toggleSideEffectTimerRef.current) {
      clearTimeout(toggleSideEffectTimerRef.current);
    }
    toggleSideEffectTimerRef.current = setTimeout(() => {
      toggleSideEffectTimerRef.current = null;
      const latestHabits = habitsRef.current;
      void AsyncStorage.setItem(STORAGE_KEYS.HABITS, JSON.stringify(latestHabits)).catch(() => { });

      if (shouldReschedulePendingReminder) {
        void schedulePendingHabitsReminderAsync(latestHabits, {
          notificationsEnabled: preferences.notifications.daily,
          soundEnabled: preferences.soundEnabled,
          todayDateStr: todayStr,
          timezone: preferences.timezone,
        });
      }
    }, 260);
  }, [preferences.notifications.daily, preferences.soundEnabled, preferences.timezone, todayStr]);

  const toggleHabit = (id: string, dateStr: string = todayStr) => {
    const target = habitsRef.current.find(habit => habit.id === id);
    if (
      !target ||
      target.archivedAt ||
      target.habitKind === 'quit' ||
      !parseLocalDate(dateStr) ||
      dateStr > todayStr ||
      isPausedOnDate(target, dateStr)
    ) return;
    const completed = target.completedDates.includes(dateStr);
    const logs = (target.logs ?? []).filter(log => log.date !== dateStr);
    const targetVal = target.targetValue && target.targetValue > 0 ? target.targetValue : 1;
    const expandedStart = !completed && (!target.startDate || dateStr < target.startDate) ? dateStr : target.startDate;
    const expandedEffective =
      !completed &&
        !(target.configurationHistory?.length) &&
        target.configurationEffectiveFrom &&
        dateStr < target.configurationEffectiveFrom
        ? dateStr
        : target.configurationEffectiveFrom;
    const updatedHabit: Habit = {
      ...target,
      startDate: expandedStart,
      configurationEffectiveFrom: expandedEffective,
      completedDates: completed ? target.completedDates.filter(date => date !== dateStr) : [...target.completedDates, dateStr].sort(),
      logs: completed ? logs : [...logs, { date: dateStr, outcome: 'completed', value: targetVal, createdAt: new Date().toISOString() }],
    };
    const next = habitsRef.current.map(habit => habit.id === id ? updatedHabit : habit);
    habitsRef.current = next;
    setHabits(next);
    trackEvent('habit_checkin', { completed: !completed, is_today: dateStr === todayStr });
    if (dateStr === todayStr && !completed) {
      const scheduledToday = next.filter(habit => !habit.archivedAt && isScheduledOnDate(habit, todayStr));
      if (scheduledToday.length > 0 && scheduledToday.every(habit => getHabitDayStatus(habit, todayStr, todayReferenceDate) === 'completed')) {
        setIsCelebrationVisible(true);
      }
    }
    scheduleDeferredToggleEffects(dateStr === todayStr);
  };

  useEffect(() => {
    toggleHabitRef.current = toggleHabit;
  });

  const addHabit = (newHabit: Omit<Habit, 'id' | 'streak' | 'completedDates'>) => {
    const activeHabitsList = habitsRef.current;
    const activeCount = activeHabitsList.filter(habit => !habit.archivedAt).length;
    if (!canCreateHabit(activeCount, isPro)) {
      trackEvent('free_limit_reached', { active_count: activeCount });
      return { error: `Free plans can have up to ${FREE_ACTIVE_HABIT_LIMIT} active habits. Archive one or upgrade to Pro.` };
    }
    const createdAt = todayStr;
    const habitId = `${deviceOwnerIdRef.current}_h_${Date.now()}`;
    const created: Habit = {
      ...newHabit,
      id: habitId,
      description: newHabit.description ?? '',
      habitKind: newHabit.habitKind ?? 'positive',
      trackingMethod: newHabit.trackingMethod ?? 'yes_no',
      targetValue: newHabit.targetValue ?? 1,
      schedule: newHabit.schedule ?? (newHabit.targetFrequency ? normalizeSchedule(newHabit) : { frequency: 'daily' }),
      startDate: newHabit.startDate ?? createdAt,
      endDate: newHabit.endDate ?? null,
      archivedAt: null,
      pausedPeriods: newHabit.pausedPeriods ?? [],
      logs: [],
      reminders: newHabit.reminders ?? [],
      configurationHistory: [],
      configurationEffectiveFrom: createdAt,
      sortOrder: newHabit.sortOrder ?? activeCount,
      streak: 0,
      completedDates: [],
    };
    const updated = [created, ...activeHabitsList];
    saveAndUpdateReminders(updated, created);
    trackEvent('habit_created', { habit_kind: created.habitKind ?? 'positive', tracking_method: created.trackingMethod ?? 'yes_no' });
    void schedulePendingHabitsReminderAsync(updated, {
      notificationsEnabled: preferences.notifications.daily,
      soundEnabled: preferences.soundEnabled,
      todayDateStr: todayStr,
      timezone: preferences.timezone,
    });
    return {};
  };

  const addMultipleHabits = (newHabits: Omit<Habit, 'id' | 'streak' | 'completedDates'>[]) => {
    const activeHabitsList = habitsRef.current;
    const activeCount = activeHabitsList.filter(habit => !habit.archivedAt).length;
    const allowedCount = isPro ? newHabits.length : Math.max(0, FREE_ACTIVE_HABIT_LIMIT - activeCount);
    const habitsToCreate = newHabits.slice(0, allowedCount);
    if (!habitsToCreate.length) return;
    const prefix = `${deviceOwnerIdRef.current}_onboard_${Date.now()}`;
    const createdList = habitsToCreate.map((habit, index): Habit => ({
      ...habit,
      id: `${prefix}_${index}`,
      description: habit.description ?? '',
      habitKind: habit.habitKind ?? 'positive',
      trackingMethod: habit.trackingMethod ?? 'yes_no',
      targetValue: habit.targetValue ?? 1,
      schedule: habit.schedule ?? (habit.targetFrequency ? normalizeSchedule(habit) : { frequency: 'daily' }),
      startDate: habit.startDate ?? todayStr,
      endDate: habit.endDate ?? null,
      archivedAt: null,
      pausedPeriods: habit.pausedPeriods ?? [],
      logs: [],
      reminders: habit.reminders ?? [],
      configurationHistory: [],
      configurationEffectiveFrom: habit.startDate ?? todayStr,
      sortOrder: activeCount + index,
      streak: 0,
      completedDates: [],
    }));
    const updated = [...createdList, ...activeHabitsList];
    void saveHabits(updated);
    void schedulePendingHabitsReminderAsync(updated, {
      notificationsEnabled: preferences.notifications.daily,
      soundEnabled: preferences.soundEnabled,
      todayDateStr: todayStr,
      timezone: preferences.timezone,
    });
  };

  const snapshot = (habit: Habit, effectiveFrom: string): HabitConfigurationSnapshot => ({
    effectiveFrom,
    name: habit.name,
    description: habit.description ?? '',
    category: habit.category,
    color: habit.color,
    icon: habit.icon,
    habitKind: habit.habitKind ?? 'positive',
    trackingMethod: habit.trackingMethod ?? 'yes_no',
    targetValue: habit.targetValue ?? 1,
    unit: habit.unit ?? '',
    targetFrequency: habit.targetFrequency,
    schedule: habit.schedule ?? { frequency: 'daily' },
    startDate: habit.startDate ?? todayStr,
    endDate: habit.endDate ?? null,
  });

  const updateHabit = (id: string, changes: Partial<Omit<Habit, 'id' | 'completedDates' | 'streak'>>) => {
    const oldHabit = habits.find(habit => habit.id === id);
    if (!oldHabit) return { error: 'Habit not found.' };
    if (changes.name !== undefined && !changes.name.trim()) return { error: 'Habit name cannot be empty.' };
    const scheduleChanged = ['schedule', 'targetFrequency', 'trackingMethod', 'targetValue', 'habitKind', 'startDate', 'endDate']
      .some(key => key in changes);
    const nextHabit: Habit = {
      ...oldHabit,
      ...changes,
      configurationHistory: scheduleChanged
        ? [...(oldHabit.configurationHistory ?? []), snapshot(oldHabit, oldHabit.configurationEffectiveFrom ?? oldHabit.startDate ?? todayStr)]
        : oldHabit.configurationHistory,
      configurationEffectiveFrom: scheduleChanged ? todayStr : oldHabit.configurationEffectiveFrom,
    };
    const updated = habits.map(habit => habit.id === id ? nextHabit : habit);
    saveAndUpdateReminders(updated, nextHabit);
    return {};
  };

  const moveHabit = (id: string, swapWithId: string) => {
    const ordered = habits.filter(habit => !habit.archivedAt).sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    const index = ordered.findIndex(habit => habit.id === id);
    const nextIndex = ordered.findIndex(habit => habit.id === swapWithId);
    if (index < 0 || nextIndex < 0 || index === nextIndex) return;
    const current = ordered[index];
    const adjacent = ordered[nextIndex];
    const currentOrder = current.sortOrder ?? index;
    const adjacentOrder = adjacent.sortOrder ?? nextIndex;
    const updated = habits.map(habit =>
      habit.id === current.id ? { ...habit, sortOrder: adjacentOrder }
        : habit.id === adjacent.id ? { ...habit, sortOrder: currentOrder }
          : habit,
    );
    void saveHabits(updated);
  };

  const archiveHabit = (id: string) => {
    const habit = habits.find(item => item.id === id);
    if (!habit) return;
    const archived = { ...habit, archivedAt: new Date().toISOString() };
    saveAndUpdateReminders(habits.map(item => item.id === id ? archived : item), archived);
    trackEvent('habit_archived');
  };

  const restoreHabit = (id: string) => {
    const habit = habits.find(item => item.id === id);
    if (!habit) return;
    const activeCount = habits.filter(item => !item.archivedAt).length;
    if (!canCreateHabit(activeCount, isPro)) return;
    const restored = { ...habit, archivedAt: null };
    saveAndUpdateReminders(habits.map(item => item.id === id ? restored : item), restored);
  };

  const pauseHabit = (id: string, startDate: string, endDate: string | null) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || (endDate && endDate < startDate)) return { error: 'Choose a valid pause date range.' };
    const habit = habits.find(item => item.id === id);
    if (!habit) return { error: 'Habit not found.' };
    const cleanPeriods = (habit.pausedPeriods ?? []).filter(period => {
      if (period.endDate && period.endDate < startDate) return true;
      if (endDate && period.startDate > endDate) return true;
      return false;
    });
    const paused: Habit = { ...habit, pausedPeriods: [...cleanPeriods, { startDate, endDate }] };
    saveAndUpdateReminders(habits.map(item => item.id === id ? paused : item), paused);
    return {};
  };

  const resumeHabit = (id: string, date = todayStr) => {
    const habit = habits.find(item => item.id === id);
    if (!habit) return;
    const paused: Habit = {
      ...habit,
      pausedPeriods: (habit.pausedPeriods ?? []).flatMap(period => {
        if (date < period.startDate || (period.endDate && date > period.endDate)) return [period];
        if (date <= period.startDate) return [];
        return [{ ...period, endDate: addLocalDays(date, -1) }];
      }),
    };
    saveAndUpdateReminders(habits.map(item => item.id === id ? paused : item), paused);
  };

  const recordHabitLog = (id: string, log: HabitLog) => {
    if (!parseLocalDate(log.date) || log.date > todayStr) return { error: 'Select a valid date that is not in the future.' };
    if (log.value !== undefined && (!Number.isFinite(log.value) || log.value < 0)) return { error: 'Enter a valid non-negative value.' };
    const habit = habits.find(item => item.id === id);
    if (!habit || habit.archivedAt) return { error: 'This habit is not active.' };
    if (!canLogHabitOnDate(habit, log.date, todayReferenceDate)) return { error: 'This habit is not scheduled for the selected date, or it is paused.' };
    if (log.outcome === 'lapse' && habit.habitKind !== 'quit') return { error: 'Only quit habits can record a lapse.' };
    const updatedLog: HabitLog = { ...log, updatedAt: new Date().toISOString() };
    const logs = [...(habit.logs ?? []).filter(item => item.date !== log.date), updatedLog].sort((a, b) => a.date.localeCompare(b.date));
    const isSuccessful = habit.habitKind === 'quit'
      ? log.outcome !== 'lapse'
      : habit.trackingMethod === 'count' || habit.trackingMethod === 'measurable'
        ? (log.value ?? 0) >= (habit.targetValue ?? 1)
        : log.outcome !== 'lapse' && log.outcome !== undefined;
    const completedDates = isSuccessful
      ? Array.from(new Set([...habit.completedDates, log.date])).sort()
      : habit.completedDates.filter(value => value !== log.date);
    const expandedStart = !habit.startDate || log.date < habit.startDate ? log.date : habit.startDate;
    const expandedEffective =
      !(habit.configurationHistory?.length) &&
        habit.configurationEffectiveFrom &&
        log.date < habit.configurationEffectiveFrom
        ? log.date
        : habit.configurationEffectiveFrom;
    const changed = { ...habit, startDate: expandedStart, configurationEffectiveFrom: expandedEffective, logs, completedDates };
    const updated = habits.map(item => item.id === id ? changed : item);
    if (log.date === todayStr) {
      const scheduled = updated.filter(item => !item.archivedAt && isScheduledOnDate(item, todayStr));
      if (scheduled.length && scheduled.every(item => getHabitDayStatus(item, todayStr, todayReferenceDate) === 'completed')) setIsCelebrationVisible(true);
    }
    saveAndUpdateReminders(updated, changed);
    return {};
  };

  const deleteHabit = (id: string) => {
    const target = habitsRef.current.find(habit => habit.id === id);
    if (target?.reminders?.length) void refreshReminderSchedule({ ...target, archivedAt: new Date().toISOString() }, habitsRef.current, target);

    const updated = habitsRef.current.filter(habit => habit.id !== id);
    void saveHabits(updated);
    trackEvent('habit_deleted');
    void cleanupDuplicateNotificationsAsync(updated);
    void schedulePendingHabitsReminderAsync(updated, {
      notificationsEnabled: preferences.notifications.daily,
      soundEnabled: preferences.soundEnabled,
      todayDateStr: todayStr,
      timezone: preferences.timezone,
    });
  };

  const completeOnboarding = () => {
    setHasCompletedOnboarding(true);
    AsyncStorage.setItem(STORAGE_KEYS.ONBOARDING, 'true').catch(() => { });
  };

  const restartOnboarding = () => {
    setHasCompletedOnboarding(false);
    AsyncStorage.setItem(STORAGE_KEYS.ONBOARDING, 'false').catch(() => { });
  };

  useEffect(() => {
    if (isLoadingData || habits.length === 0) return;
    void maybeRunDailyGoogleDriveBackup(() => exportDataJson());
  }, [isLoadingData, habits.length, exportDataJson]);

  const importHabitsJson = (rawJson: string): { error?: string; count?: number } => {
    try {
      const parsed = JSON.parse(rawJson);
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.habits) ? parsed.habits : null;
      if (!list) return { error: 'Invalid backup format. Expected a Daymark JSON export.' };
      const valid: Habit[] = (list as unknown[])
        .filter(
          (item: unknown): item is Record<string, unknown> =>
            Boolean(item && typeof item === 'object' && typeof (item as { id?: unknown }).id === 'string' && typeof (item as { name?: unknown }).name === 'string')
        )
        .map(item => {
          const habit = item as unknown as Habit;
          const normalizedMethod =
            habit.habitKind !== 'quit' && (habit.trackingMethod === 'count' || habit.trackingMethod === 'measurable')
              ? ('yes_no' as const)
              : habit.trackingMethod;
          return {
            ...habit,
            completedDates: Array.isArray(habit.completedDates) ? habit.completedDates : [],
            streak: typeof habit.streak === 'number' ? habit.streak : 0,
            trackingMethod: normalizedMethod,
          };
        });
      if (valid.length === 0) return { error: 'No valid habits found in this backup.' };
      // Replace existing device habits cleanly so starter/old habits are never mixed with restored backup
      const dedupedById = new Map<string, Habit>();
      for (const item of valid) dedupedById.set(item.id, item);
      const restored = Array.from(dedupedById.values());
      void saveHabits(restored);
      void cleanupDuplicateNotificationsAsync(restored);
      restored
        .filter(habit => !habit.archivedAt && habit.reminders?.length)
        .forEach(habit => {
          void refreshReminderSchedule(habit, restored, habit);
        });
      void schedulePendingHabitsReminderAsync(restored, {
        notificationsEnabled: preferences.notifications.daily,
        soundEnabled: preferences.soundEnabled,
        todayDateStr: todayStr,
        timezone: preferences.timezone,
      });
      setHasCompletedOnboarding(true);
      AsyncStorage.setItem(STORAGE_KEYS.ONBOARDING, 'true').catch(() => { });
      return { count: restored.length };
    } catch {
      return { error: 'Could not parse JSON. Make sure you pasted the full backup file.' };
    }
  };

  const archivedHabits = useMemo(() => habits.filter(habit => Boolean(habit.archivedAt)), [habits]);
  const activeHabits = useMemo(() => habits.filter(habit => !habit.archivedAt), [habits]);
  const streakStatsMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof calculateStreakStats>>();
    for (const habit of activeHabits) {
      map.set(habit.id, calculateStreakStats(habit, todayReferenceDate));
    }
    return map;
  }, [activeHabits, todayReferenceDate]);
  const sortedActiveHabits = useMemo(() => [...activeHabits].sort((a, b) => {
    if (preferences.dashboardSort === 'alphabetical') return a.name.localeCompare(b.name);
    if (preferences.dashboardSort === 'consistency') {
      return (streakStatsMap.get(b.id)?.currentStreak ?? 0) - (streakStatsMap.get(a.id)?.currentStreak ?? 0);
    }
    if (preferences.dashboardSort === 'completion') {
      return calculateCompletionStats(b, addLocalDays(todayStr, -29), todayStr, todayReferenceDate).percentage
        - calculateCompletionStats(a, addLocalDays(todayStr, -29), todayStr, todayReferenceDate).percentage;
    }
    return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
  }), [activeHabits, preferences.dashboardSort, streakStatsMap, todayStr, todayReferenceDate]);
  const habitsWithCurrentStreak = useMemo(() => sortedActiveHabits.map(habit => ({
    ...habit,
    streak: streakStatsMap.get(habit.id)?.currentStreak ?? 0,
  })), [sortedActiveHabits, streakStatsMap]);
  const scheduledTodayHabits = useMemo(() => sortedActiveHabits.filter(habit => isScheduledOnDate(habit, todayStr)), [sortedActiveHabits, todayStr]);
  const completedToday = scheduledTodayHabits.filter(habit => getHabitDayStatus(habit, todayStr, todayReferenceDate) === 'completed').length;
  const totalToday = scheduledTodayHabits.length;
  const completionRate = totalToday > 0 ? Math.round((completedToday / totalToday) * 100) : 0;
  const bestStreak = useMemo(
    () => (activeHabits.length > 0 ? Math.max(...activeHabits.map(habit => streakStatsMap.get(habit.id)?.bestStreak ?? 0)) : 0),
    [activeHabits, streakStatsMap],
  );
  const totalCompletions = activeHabits.reduce((acc, habit) => acc + habit.completedDates.length, 0);

  const setWidgetHabitId = useCallback((slot: 'small' | 'medium', habitId: string | null) => {
    trackEvent('widget_configured', { slot });
    setWidgetHabitIds(prev => {
      const next = { ...prev, [slot]: habitId };
      void AsyncStorage.setItem(STORAGE_KEYS.WIDGET_HABITS, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  useEffect(() => {
    if (isLoadingData) return;
    const safeUpdate = (fn: () => void) => {
      try {
        fn();
      } catch {
        // Ignore individual widget bridge errors on unsupported environments
      }
    };
    const timer = setTimeout(() => {
      safeUpdate(() => {
        syncNativeWidgetSnapshot({
          dateStr: todayStr,
          completedCount: completedToday,
          totalCount: totalToday,
          habits: scheduledTodayHabits.map(habit => ({
            id: habit.id,
            name: habit.name,
            color: habit.color,
            completed: getHabitDayStatus(habit, todayStr, todayReferenceDate) === 'completed',
          })),
        });
      });

      safeUpdate(() => {
        DaymarkTodayWidget.updateSnapshot({
          completed: completedToday,
          total: totalToday,
          habits: scheduledTodayHabits.slice(0, 4).map(habit => {
            const completed = getHabitDayStatus(habit, todayStr, todayReferenceDate) === 'completed';
            return `${completed ? '✓' : '○'} ${habit.name}`;
          }),
          dateLabel: new Date(`${todayStr}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }),
        });
      });

        const buildWidgetRows = (habit: Habit | undefined, weeksCount: number): boolean[][] => {
          if (!habit) return Array.from({ length: 7 }, () => Array(weeksCount).fill(false));
          const todayIdx = (todayReferenceDate.getDay() + 6) % 7;
          const gridEnd = addLocalDays(todayStr, 6 - todayIdx);
          const gridStart = addLocalDays(gridEnd, -(weeksCount * 7 - 1));
          return Array.from({ length: 7 }, (_, rowIdx) =>
            Array.from({ length: weeksCount }, (_, colIdx) => {
              const d = addLocalDays(gridStart, colIdx * 7 + rowIdx);
              return d <= todayStr && getHabitDayStatus(habit, d, todayReferenceDate) === 'completed';
            })
          );
        };

        const smallHabit = sortedActiveHabits.find(h => h.id === widgetHabitIds.small) ?? sortedActiveHabits[0];
        const mediumHabit = sortedActiveHabits.find(h => h.id === widgetHabitIds.medium) ?? sortedActiveHabits[0];
        const smallDoneToday = smallHabit
          ? getHabitDayStatus(smallHabit, todayStr, todayReferenceDate) === 'completed'
          : false;
        const mediumDoneToday = mediumHabit
          ? getHabitDayStatus(mediumHabit, todayStr, todayReferenceDate) === 'completed'
          : false;

        const smallStreak = smallHabit ? calculateStreakStats(smallHabit, todayReferenceDate).currentStreak : 0;
        const mediumStreak = mediumHabit ? calculateStreakStats(mediumHabit, todayReferenceDate).currentStreak : 0;
        const mediumLast12 = Array.from({ length: 12 }, (_, idx) => addLocalDays(todayStr, idx - 11));
        const mediumSegments = mediumHabit
          ? mediumLast12.map(d => getHabitDayStatus(mediumHabit, d, todayReferenceDate) === 'completed')
          : Array(12).fill(false);

        safeUpdate(() => {
          SmallHabitWidget.updateSnapshot({
            habitName: smallHabit?.name ?? 'Add a habit',
            description: smallHabit?.description ?? '',
            color: smallHabit?.color ?? '#7C83FF',
            completedToday: smallDoneToday,
            streak: smallStreak,
            rows: buildWidgetRows(smallHabit, 10),
          });
        });

        safeUpdate(() => {
          MediumHabitWidget.updateSnapshot({
            habitName: mediumHabit?.name ?? 'Add a habit',
            description: mediumHabit?.description || mediumHabit?.category || '',
            color: mediumHabit?.color ?? '#06B6D4',
            completedToday: mediumDoneToday,
            streak: mediumStreak,
            segments: mediumSegments,
            rows: buildWidgetRows(mediumHabit, 18),
          });
        });

        const DAY_2 = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
        const compactDays = Array.from({ length: 12 }, (_, idx) => addLocalDays(todayStr, idx - 11));
        safeUpdate(() => {
          CompactHabitListWidget.updateSnapshot({
            dayLabels: compactDays.map(d => {
              const parsed = parseLocalDate(d);
              return parsed ? DAY_2[parsed.getDay()] : '';
            }),
            habits: sortedActiveHabits.slice(0, 3).map(h => ({
              name: h.name,
              color: h.color,
              days: compactDays.map(d => getHabitDayStatus(h, d, todayReferenceDate) === 'completed'),
            })),
          });
        });

        // Weekly Progress Widget (last 7 days ending today)
        const weekDates = Array.from({ length: 7 }, (_, idx) => addLocalDays(todayStr, idx - 6));
        let weekCompletedTotal = 0;
        let weekScheduledTotal = 0;
        const weeklyDays = weekDates.map(d => {
          const scheduledForDay = sortedActiveHabits.filter(h => isScheduledOnDate(h, d));
          const doneForDay = scheduledForDay.filter(h => getHabitDayStatus(h, d, todayReferenceDate) === 'completed').length;
          weekCompletedTotal += doneForDay;
          weekScheduledTotal += scheduledForDay.length;
          const parsed = parseLocalDate(d);
          return {
            label: parsed ? DAY_2[parsed.getDay()] : '',
            completed: doneForDay,
            scheduled: scheduledForDay.length,
            isToday: d === todayStr,
          };
        });
        const weekRate = weekScheduledTotal > 0 ? Math.round((weekCompletedTotal / weekScheduledTotal) * 100) : 0;
        safeUpdate(() => {
          WeeklyProgressWidget.updateSnapshot({
            rangeLabel: 'Last 7 days',
            completionRate: weekRate,
            totalCompleted: weekCompletedTotal,
            totalScheduled: weekScheduledTotal,
            days: weeklyDays,
          });
        });

        // Monthly Progress Widget (current calendar month, Mon..Sun grid)
        const year = todayReferenceDate.getFullYear();
        const month = todayReferenceDate.getMonth();
        const firstDayOfMonth = new Date(year, month, 1, 12, 0, 0);
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const startOffset = (firstDayOfMonth.getDay() + 6) % 7;
        const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;
        const numWeeks = totalCells / 7;
        let monthCompletedTotal = 0;
        let monthScheduledTotal = 0;
        const monthWeeks = Array.from({ length: numWeeks }, (_, wIdx) =>
          Array.from({ length: 7 }, (__, dIdx) => {
            const dayNum = wIdx * 7 + dIdx - startOffset + 1;
            if (dayNum < 1 || dayNum > daysInMonth) {
              return { level: 0, isToday: false };
            }
            const mm = String(month + 1).padStart(2, '0');
            const dd = String(dayNum).padStart(2, '0');
            const dStr = `${year}-${mm}-${dd}`;
            if (dStr > todayStr) {
              return { level: 1, isToday: false };
            }
            const scheduledForDay = sortedActiveHabits.filter(h => isScheduledOnDate(h, dStr));
            const doneForDay = scheduledForDay.filter(h => getHabitDayStatus(h, dStr, todayReferenceDate) === 'completed').length;
            monthCompletedTotal += doneForDay;
            monthScheduledTotal += scheduledForDay.length;
            let level = 1;
            if (scheduledForDay.length > 0 && doneForDay > 0) {
              const ratio = doneForDay / scheduledForDay.length;
              level = ratio >= 1 ? 4 : ratio >= 0.5 ? 3 : 2;
            }
            return { level, isToday: dStr === todayStr };
          })
        );
        const monthRate = monthScheduledTotal > 0 ? Math.round((monthCompletedTotal / monthScheduledTotal) * 100) : 0;
        safeUpdate(() => {
          MonthlyProgressWidget.updateSnapshot({
            monthLabel: firstDayOfMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
            completionRate: monthRate,
            totalCompleted: monthCompletedTotal,
            totalScheduled: monthScheduledTotal,
            weeks: monthWeeks,
          });
        });
    }, 350);
    return () => { clearTimeout(timer); };
  }, [isLoadingData, completedToday, totalToday, scheduledTodayHabits, sortedActiveHabits, todayStr, todayReferenceDate, widgetHabitIds]);

  return (
    <HabitContext.Provider
      value={{
        habits: habitsWithCurrentStreak,
        archivedHabits,
        allHabits: habits,
        toggleHabit,
        addHabit,
        addMultipleHabits,
        updateHabit,
        moveHabit,
        archiveHabit,
        restoreHabit,
        pauseHabit,
        resumeHabit,
        recordHabitLog,
        deleteHabit,
        todayDateStr: todayStr,
        hasCompletedOnboarding,
        completeOnboarding,
        restartOnboarding,
        isLoadingData,
        exportDataJson,
        importHabitsJson,
        widgetHabitIds,
        setWidgetHabitId,
        isCelebrationVisible,
        triggerCelebration,
        dismissCelebration,
        stats: {
          completedToday,
          totalToday,
          remainingToday: Math.max(0, totalToday - completedToday),
          completionRate,
          bestStreak,
          totalCompletions,
        },
      }}
    >
      {children}
    </HabitContext.Provider>
  );
};
