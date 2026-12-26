// src/services/backgroundNotificationTask.ts
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { dateKeyInTimezone } from '../domain/preferencesEngine';

export const BACKGROUND_NOTIFICATION_TASK = 'DAYMARK_BACKGROUND_NOTIFICATION_TASK';
export const COMPLETE_HABIT_ACTION_ID = 'COMPLETE_HABIT';
const HABITS_STORAGE_KEY = '@daymark_habits_v1';

const getTodayDateKey = async (): Promise<string> => {
  let tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  try {
    const keys = await AsyncStorage.getAllKeys();
    const prefKey = keys.find(k => k.startsWith('@daymark_preferences_v1:'));
    if (prefKey) {
      const raw = await AsyncStorage.getItem(prefKey);
      if (raw) {
        const parsed = JSON.parse(raw) as { timezone?: string };
        if (parsed?.timezone) tz = parsed.timezone;
      }
    }
  } catch {
    // Fallback to device timezone
  }
  return dateKeyInTimezone(new Date(), tz);
};

export const completeHabitInStorage = async (habitId: string): Promise<void> => {
  try {
    const raw = await AsyncStorage.getItem(HABITS_STORAGE_KEY);
    if (!raw) return;
    const habits = JSON.parse(raw) as {
      id: string;
      archivedAt?: string | null;
      habitKind?: string;
      targetValue?: number;
      startDate?: string;
      configurationEffectiveFrom?: string;
      configurationHistory?: unknown[];
      completedDates: string[];
      logs?: { date: string; outcome?: string; value?: number; createdAt?: string }[];
    }[];
    if (!Array.isArray(habits)) return;

    const todayStr = await getTodayDateKey();
    let changed = false;

    const updated = habits.map(habit => {
      if (habit.id !== habitId || habit.archivedAt) return habit;
      const existingDates = Array.isArray(habit.completedDates) ? habit.completedDates : [];
      if (existingDates.includes(todayStr)) return habit;
      changed = true;
      const targetVal = habit.targetValue && habit.targetValue > 0 ? habit.targetValue : 1;
      const logs = (habit.logs ?? []).filter(l => l.date !== todayStr);
      return {
        ...habit,
        startDate: !habit.startDate || todayStr < habit.startDate ? todayStr : habit.startDate,
        configurationEffectiveFrom:
          !(habit.configurationHistory?.length) &&
          habit.configurationEffectiveFrom &&
          todayStr < habit.configurationEffectiveFrom
            ? todayStr
            : habit.configurationEffectiveFrom,
        completedDates: [...existingDates, todayStr].sort(),
        logs: [...logs, { date: todayStr, outcome: 'completed', value: targetVal, createdAt: new Date().toISOString() }],
      };
    });

    if (changed) {
      await AsyncStorage.setItem(HABITS_STORAGE_KEY, JSON.stringify(updated));
    }
  } catch (err) {
    console.warn('Background completeHabitInStorage failed:', err);
  }
};

let hasTaskManager = false;
if (Platform.OS !== 'web') {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const TaskManager = require('expo-task-manager');
    if (TaskManager?.defineTask) {
      hasTaskManager = true;
      TaskManager.defineTask(
        BACKGROUND_NOTIFICATION_TASK,
        async ({ data, error }: { data?: Record<string, any>; error?: unknown }) => {
          if (error || !data) return;
          const response = data.notification ? data : data.data?.notification ? data.data : data;
          const actionIdentifier = response?.actionIdentifier ?? data.actionIdentifier;
          if (actionIdentifier !== COMPLETE_HABIT_ACTION_ID) return;

          const req = response?.notification?.request ?? data?.notification?.request;
          const ownerId = req?.content?.data?.ownerId ?? req?.content?.data?.habitId;
          const notifId = req?.identifier;

          if (typeof ownerId === 'string') {
            await completeHabitInStorage(ownerId);
          }
          if (typeof notifId === 'string') {
            await Notifications.dismissNotificationAsync(notifId).catch(() => {});
          }
        }
      );
    }
  } catch {
    // Native ExpoTaskManager not present in older binary
  }
}

export const registerBackgroundNotificationTaskAsync = async (): Promise<boolean> => {
  if (!hasTaskManager || Platform.OS === 'web') return false;
  try {
    await Notifications.registerTaskAsync(BACKGROUND_NOTIFICATION_TASK);
    return true;
  } catch {
    return false;
  }
};
