// src/services/homeWidgetsStorage.ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Habit } from './HabitContext';

export type HomeWidgetType =
  | 'small_habit'
  | 'weekly_progress'
  | 'medium_habit'
  | 'monthly_progress'
  | 'compact_list'
  | 'daymark_today';

export type HomeWidgetSize = '2x1' | '4x1' | '4x2';

export interface HomeWidgetConfig {
  id: string;
  type: HomeWidgetType;
  size: HomeWidgetSize;
  accentColor: string;
  habitId?: string | null;
  habitIds?: string[];
}

export interface WidgetCatalogEntry {
  type: HomeWidgetType;
  title: string;
  subtitle: string;
  defaultSize: HomeWidgetSize;
  supportedSizes: HomeWidgetSize[];
  defaultAccent: string;
  allowMultiple: boolean;
  selectionMode: 'single' | 'multi' | 'none';
}

export const HOME_WIDGET_COLORS: string[] = [
  '#7C83FF',
  '#10B981',
  '#06B6D4',
  '#38BDF8',
  '#F59E0B',
  '#EC4899',
  '#A855F7',
  '#EF4444',
];

export const WIDGET_CATALOG: WidgetCatalogEntry[] = [
  {
    type: 'small_habit',
    title: 'Single Habit Card',
    subtitle: 'Habit name, completion toggle & streak',
    defaultSize: '2x1',
    supportedSizes: ['2x1', '4x1'],
    defaultAccent: '#7C83FF',
    allowMultiple: true,
    selectionMode: 'single',
  },
  {
    type: 'weekly_progress',
    title: 'Weekly Progress',
    subtitle: '7-day completion bars & weekly %',
    defaultSize: '2x1',
    supportedSizes: ['2x1', '4x1'],
    defaultAccent: '#7C83FF',
    allowMultiple: false,
    selectionMode: 'none',
  },
  {
    type: 'medium_habit',
    title: 'Habit Target & Streak',
    subtitle: 'Streak & segmented target progress bar',
    defaultSize: '4x1',
    supportedSizes: ['4x1'],
    defaultAccent: '#06B6D4',
    allowMultiple: true,
    selectionMode: 'single',
  },
  {
    type: 'monthly_progress',
    title: 'Monthly Progress',
    subtitle: 'Shaded monthly calendar grid & %',
    defaultSize: '4x2',
    supportedSizes: ['4x2'],
    defaultAccent: '#7C83FF',
    allowMultiple: false,
    selectionMode: 'none',
  },
  {
    type: 'compact_list',
    title: 'Compact Habit List (12 Days)',
    subtitle: 'Multiple habits with 12-day dot rows',
    defaultSize: '4x1',
    supportedSizes: ['4x1', '4x2'],
    defaultAccent: '#10B981',
    allowMultiple: false,
    selectionMode: 'multi',
  },
  {
    type: 'daymark_today',
    title: 'Daymark Today',
    subtitle: 'Interactive today checklist with checkboxes',
    defaultSize: '4x2',
    supportedSizes: ['4x2'],
    defaultAccent: '#10B981',
    allowMultiple: false,
    selectionMode: 'multi',
  },
];

const HOME_WIDGETS_STORAGE_KEY = '@daymark_home_widgets_v1';

export const getDefaultHomeWidgets = (habits: Habit[]): HomeWidgetConfig[] => {
  const firstHabit = habits[0];
  const secondHabit = habits[1] ?? habits[0];
  const topIds = habits.slice(0, 4).map(h => h.id);

  return [
    {
      id: 'w_small_1',
      type: 'small_habit',
      size: '2x1',
      accentColor: firstHabit?.color ?? '#7C83FF',
      habitId: firstHabit?.id ?? null,
    },
    {
      id: 'w_weekly_1',
      type: 'weekly_progress',
      size: '2x1',
      accentColor: '#7C83FF',
    },
    {
      id: 'w_medium_1',
      type: 'medium_habit',
      size: '4x1',
      accentColor: secondHabit?.color ?? '#06B6D4',
      habitId: secondHabit?.id ?? null,
    },
    {
      id: 'w_monthly_1',
      type: 'monthly_progress',
      size: '4x2',
      accentColor: '#7C83FF',
    },
    {
      id: 'w_compact_1',
      type: 'compact_list',
      size: '4x1',
      accentColor: '#10B981',
      habitIds: topIds.slice(0, 3),
    },
    {
      id: 'w_today_1',
      type: 'daymark_today',
      size: '4x2',
      accentColor: '#10B981',
      habitIds: topIds,
    },
  ];
};

export const loadHomeWidgets = async (habits: Habit[]): Promise<HomeWidgetConfig[]> => {
  try {
    const raw = await AsyncStorage.getItem(HOME_WIDGETS_STORAGE_KEY);
    if (!raw) return getDefaultHomeWidgets(habits);
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return getDefaultHomeWidgets(habits);
    const valid = parsed.filter(
      (w: unknown): w is HomeWidgetConfig =>
        Boolean(w && typeof w === 'object' && typeof (w as HomeWidgetConfig).id === 'string' && typeof (w as HomeWidgetConfig).type === 'string')
    );
    return valid;
  } catch {
    return getDefaultHomeWidgets(habits);
  }
};

export const saveHomeWidgets = async (widgets: HomeWidgetConfig[]): Promise<void> => {
  try {
    await AsyncStorage.setItem(HOME_WIDGETS_STORAGE_KEY, JSON.stringify(widgets));
  } catch {
    // ignore storage errors
  }
};
