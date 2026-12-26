export interface DaymarkTodayWidgetProps {
  completed: number;
  total: number;
  habits: string[];
  dateLabel: string;
}

export interface HabitGridWidgetProps {
  habitName: string;
  description: string;
  color: string;
  completedToday: boolean;
  streak?: number;
  segments?: boolean[];
  /** Row-major 7 rows x N weeks boolean matrix */
  rows: boolean[][];
}

export interface CompactHabitRow {
  name: string;
  color: string;
  days: boolean[];
}

export interface CompactHabitListWidgetProps {
  dayLabels: string[];
  habits: CompactHabitRow[];
}

export interface WeeklyProgressDay {
  label: string;
  completed: number;
  scheduled: number;
  isToday: boolean;
}

export interface WeeklyProgressWidgetProps {
  rangeLabel: string;
  completionRate: number;
  totalCompleted: number;
  totalScheduled: number;
  days: WeeklyProgressDay[];
}

export interface MonthlyProgressCell {
  /** 0 = empty/out-of-month, 1 = none done, 2 = partial, 3 = mostly done, 4 = all done */
  level: number;
  isToday: boolean;
}

export interface MonthlyProgressWidgetProps {
  monthLabel: string;
  completionRate: number;
  totalCompleted: number;
  totalScheduled: number;
  /** Row-major weeks x 7 days (Mon..Sun) */
  weeks: MonthlyProgressCell[][];
}
