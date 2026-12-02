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
