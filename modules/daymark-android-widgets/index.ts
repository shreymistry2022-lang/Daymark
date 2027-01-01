import { Platform } from 'react-native';

export interface NativeWidgetHabitItem {
  id: string;
  name: string;
  color: string;
  completed: boolean;
}

export interface NativeWidgetSnapshot {
  dateStr: string;
  completedCount: number;
  totalCount: number;
  habits: NativeWidgetHabitItem[];
}

export interface PendingNativeWidgetToggle {
  habitId: string;
  dateStr: string;
  completed: boolean;
  timestamp: number;
}

type NativeModuleShape = {
  syncSnapshot?: (json: string) => void;
  consumePendingToggles?: () => string;
  addListener?: (eventName: string, listener: (event: PendingNativeWidgetToggle) => void) => { remove: () => void };
};

let nativeModule: NativeModuleShape | null = null;
if (Platform.OS === 'android') {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { requireOptionalNativeModule } = require('expo-modules-core');
    nativeModule = requireOptionalNativeModule?.('DaymarkAndroidWidgets') ?? null;
  } catch {
    nativeModule = null;
  }
}

export function syncNativeWidgetSnapshot(snapshot: NativeWidgetSnapshot): void {
  if (Platform.OS !== 'android' || !nativeModule?.syncSnapshot) return;
  try {
    nativeModule.syncSnapshot(JSON.stringify(snapshot));
  } catch {
    // Ignore on older binaries without native widget module
  }
}

export function consumePendingNativeWidgetToggles(): PendingNativeWidgetToggle[] {
  if (Platform.OS !== 'android' || !nativeModule?.consumePendingToggles) return [];
  try {
    const raw = nativeModule.consumePendingToggles();
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addNativeWidgetToggleListener(
  listener: (event: PendingNativeWidgetToggle) => void
): { remove: () => void } {
  if (Platform.OS !== 'android' || !nativeModule?.addListener) {
    return { remove: () => {} };
  }
  try {
    return nativeModule.addListener('onWidgetHabitToggled', listener);
  } catch {
    return { remove: () => {} };
  }
}
