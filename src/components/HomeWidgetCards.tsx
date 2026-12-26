// src/components/HomeWidgetCards.tsx
import React, { useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  addLocalDays,
  calculateStreakStats,
  getHabitDayStatus,
  isScheduledOnDate,
  parseLocalDate,
} from '../domain/habitEngine';
import { Habit } from '../services/HabitContext';
import { HomeWidgetConfig } from '../services/homeWidgetsStorage';

interface LiveWidgetProps {
  config: HomeWidgetConfig;
  habits: Habit[];
  todayDateStr: string;
  onToggleHabit: (habitId: string, dateStr?: string) => void;
  interactive?: boolean;
}

const CARD_BG = '#14161E';
const CARD_BORDER = '#242736';
const EMPTY_CELL = '#242736';
const ROW_BG = '#1A1D27';

export const LiveHomeWidgetCard = ({
  config,
  habits,
  todayDateStr,
  onToggleHabit,
  interactive = true,
}: LiveWidgetProps) => {
  const todayRef = useMemo(() => parseLocalDate(todayDateStr) ?? new Date(), [todayDateStr]);
  const accent = config.accentColor || '#7C83FF';

  if (config.type === 'small_habit') {
    const habit = habits.find(h => h.id === config.habitId) ?? habits[0];
    if (!habit) {
      return (
        <View style={[styles.card, styles.emptyCard]}>
          <Text style={styles.cardTitle}>Single Habit ({config.size})</Text>
          <Text style={styles.mutedSub}>Add a habit to display here</Text>
        </View>
      );
    }
    const streak = calculateStreakStats(habit, todayRef).currentStreak;
    const doneToday = getHabitDayStatus(habit, todayDateStr, todayRef) === 'completed';

    return (
      <View style={[styles.card, styles.smallCard]}>
        <View style={styles.smallTopRow}>
          <View style={[styles.iconBadge, { backgroundColor: `${accent}24` }]}>
            <Ionicons name={habit.icon} size={17} color={accent} />
          </View>
          <TouchableOpacity
            disabled={!interactive}
            activeOpacity={0.75}
            onPress={() => onToggleHabit(habit.id, todayDateStr)}
            accessibilityLabel={`Toggle ${habit.name}`}
            style={[
              styles.roundCheckBtn,
              doneToday
                ? { backgroundColor: accent, borderColor: accent }
                : { backgroundColor: 'transparent', borderColor: '#35394B' },
            ]}
          >
            <Ionicons name="checkmark" size={14} color={doneToday ? '#FFFFFF' : '#6B7280'} />
          </TouchableOpacity>
        </View>
        <View style={{ marginTop: 12 }}>
          <Text style={styles.habitTitle} numberOfLines={1}>
            {habit.name}
          </Text>
          <View style={styles.streakRow}>
            <Ionicons name="flame" size={12} color="#F59E0B" />
            <Text style={styles.mutedSub}>
              {streak}d · {config.size === '4x1' ? '4×1' : '2×1'} Widget
            </Text>
          </View>
        </View>
      </View>
    );
  }

  if (config.type === 'weekly_progress') {
    const days = Array.from({ length: 7 }, (_, i) => addLocalDays(todayStrOrFallback(todayDateStr), i - 6));
    let totalDone = 0;
    let totalScheduled = 0;
    const bars = days.map(d => {
      const scheduled = habits.filter(h => isScheduledOnDate(h, d));
      const done = scheduled.filter(h => getHabitDayStatus(h, d, todayRef) === 'completed').length;
      totalDone += done;
      totalScheduled += scheduled.length;
      const ratio = scheduled.length > 0 ? done / scheduled.length : 0;
      return { date: d, ratio };
    });
    const pct = totalScheduled > 0 ? Math.round((totalDone / totalScheduled) * 100) : 0;

    return (
      <View style={[styles.card, styles.smallCard]}>
        <View style={styles.headerBetween}>
          <Text style={styles.smallHeaderLabel}>Weekly ({config.size})</Text>
          <Text style={[styles.pctText, { color: '#10B981' }]}>{pct}%</Text>
        </View>
        <View style={styles.weeklyBarsRow}>
          {bars.map((bar, idx) => {
            const barH = Math.max(8, Math.round(bar.ratio * 36));
            return (
              <View key={`wb_${idx}`} style={styles.weeklyBarTrack}>
                <View
                  style={[
                    styles.weeklyBarFill,
                    {
                      height: barH,
                      backgroundColor: bar.ratio > 0 ? accent : `${accent}55`,
                    },
                  ]}
                />
              </View>
            );
          })}
        </View>
        <Text style={styles.mutedSub}>
          {config.size === '4x1' ? `Last 7 days · ${totalDone}/${totalScheduled} done` : 'Last 7 days'}
        </Text>
      </View>
    );
  }

  if (config.type === 'medium_habit') {
    const habit = habits.find(h => h.id === config.habitId) ?? habits[0];
    if (!habit) {
      return (
        <View style={[styles.card, styles.emptyCard]}>
          <Text style={styles.cardTitle}>Habit Target & Streak (4×1)</Text>
          <Text style={styles.mutedSub}>Add a habit to display segmented progress</Text>
        </View>
      );
    }
    const streak = calculateStreakStats(habit, todayRef).currentStreak;
    const doneToday = getHabitDayStatus(habit, todayDateStr, todayRef) === 'completed';

    const segmentCount = 12;
    let filledSegments = 0;
    if (habit.targetValue && habit.targetValue > 1) {
      const todayLog = (habit.logs ?? []).find(l => l.date === todayDateStr);
      const val = todayLog?.value ?? (doneToday ? habit.targetValue : 0);
      filledSegments = Math.min(
        segmentCount,
        Math.max(0, Math.round((val / habit.targetValue) * segmentCount))
      );
    } else {
      const recentDays = Array.from({ length: segmentCount }, (_, idx) =>
        addLocalDays(todayDateStr, idx - (segmentCount - 1))
      );
      filledSegments = recentDays.filter(
        d => getHabitDayStatus(habit, d, todayRef) === 'completed'
      ).length;
    }

    return (
      <View style={styles.card}>
        <View style={styles.mediumHeader}>
          <View style={[styles.iconBadge, { backgroundColor: `${accent}24` }]}>
            <Ionicons name={habit.icon} size={18} color={accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.habitTitle} numberOfLines={1}>
              {habit.name}
            </Text>
            <Text style={styles.mutedSub} numberOfLines={1}>
              Medium Widget (4×1) · {streak}d streak
            </Text>
          </View>
          <TouchableOpacity
            disabled={!interactive}
            activeOpacity={0.75}
            onPress={() => onToggleHabit(habit.id, todayDateStr)}
            accessibilityLabel={`Toggle ${habit.name}`}
            style={[
              styles.roundCheckBtn,
              doneToday
                ? { backgroundColor: accent, borderColor: accent }
                : { backgroundColor: 'transparent', borderColor: '#35394B' },
            ]}
          >
            <Ionicons name="checkmark" size={14} color={doneToday ? '#FFFFFF' : '#6B7280'} />
          </TouchableOpacity>
        </View>

        <View style={styles.segmentsRow}>
          {Array.from({ length: segmentCount }, (_, idx) => {
            const active = idx < filledSegments;
            return (
              <View
                key={`seg_${idx}`}
                style={[
                  styles.segmentPill,
                  { backgroundColor: active ? accent : EMPTY_CELL },
                ]}
              />
            );
          })}
        </View>
      </View>
    );
  }

  if (config.type === 'monthly_progress') {
    const days = Array.from({ length: 28 }, (_, idx) => addLocalDays(todayDateStr, idx - 27));
    let monthDone = 0;
    let monthScheduled = 0;
    const levels = days.map(d => {
      const scheduled = habits.filter(h => isScheduledOnDate(h, d));
      const done = scheduled.filter(h => getHabitDayStatus(h, d, todayRef) === 'completed').length;
      monthDone += done;
      monthScheduled += scheduled.length;
      if (scheduled.length === 0 || done === 0) return 0;
      const ratio = done / scheduled.length;
      if (ratio >= 0.99) return 3;
      if (ratio >= 0.5) return 2;
      return 1;
    });
    const pct = monthScheduled > 0 ? Math.round((monthDone / monthScheduled) * 100) : 0;

    const shadeForLevel = (lvl: number) => {
      if (lvl === 3) return accent;
      if (lvl === 2) return `${accent}B3`;
      if (lvl === 1) return `${accent}66`;
      return `${accent}26`;
    };

    return (
      <View style={styles.card}>
        <View style={[styles.headerBetween, { marginBottom: 10 }]}>
          <Text style={styles.cardTitle}>Monthly Progress (4×2)</Text>
          <Text style={[styles.pctText, { color: accent }]}>{pct}%</Text>
        </View>
        <View style={styles.monthlyGrid}>
          {Array.from({ length: 4 }, (_, rIdx) => (
            <View key={`mr_${rIdx}`} style={styles.monthlyRow}>
              {levels.slice(rIdx * 7, rIdx * 7 + 7).map((lvl, cIdx) => (
                <View
                  key={`mc_${rIdx}_${cIdx}`}
                  style={[styles.monthlyCell, { backgroundColor: shadeForLevel(lvl) }]}
                />
              ))}
            </View>
          ))}
        </View>
      </View>
    );
  }

  if (config.type === 'compact_list') {
    const maxItems = config.size === '4x2' ? 4 : 3;
    const selected = (config.habitIds ?? [])
      .map(id => habits.find(h => h.id === id))
      .filter((h): h is Habit => Boolean(h));
    const displayHabits = (selected.length > 0 ? selected : habits).slice(0, maxItems);
    const days = Array.from({ length: 12 }, (_, idx) => addLocalDays(todayDateStr, idx - 11));

    return (
      <View style={styles.card}>
        <Text style={[styles.cardTitle, { marginBottom: 10 }]}>
          Compact Habit List ({config.size} · 12 Days)
        </Text>
        {displayHabits.length === 0 ? (
          <Text style={styles.mutedSub}>Select habits to track their 12-day streak</Text>
        ) : (
          <View style={{ gap: 8 }}>
            {displayHabits.map(habit => (
              <View key={`cl_${habit.id}`} style={styles.compactRow}>
                <Text style={styles.compactName} numberOfLines={1}>
                  {habit.name}
                </Text>
                <View style={styles.compactDotsRow}>
                  {days.map((d, idx) => {
                    const done = getHabitDayStatus(habit, d, todayRef) === 'completed';
                    return (
                      <View
                        key={`cd_${habit.id}_${idx}`}
                        style={[
                          styles.compactDot,
                          { backgroundColor: done ? habit.color : EMPTY_CELL },
                        ]}
                      />
                    );
                  })}
                </View>
              </View>
            ))}
          </View>
        )}
      </View>
    );
  }

  // Daymark Today (4x2)
  const selected = (config.habitIds ?? [])
    .map(id => habits.find(h => h.id === id))
    .filter((h): h is Habit => Boolean(h));
  const todayHabits = (selected.length > 0 ? selected : habits).slice(0, 4);
  const completedCount = todayHabits.filter(
    h => getHabitDayStatus(h, todayDateStr, todayRef) === 'completed'
  ).length;

  return (
    <View style={styles.card}>
      <View style={[styles.headerBetween, { marginBottom: 10 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name="sparkles-outline" size={16} color="#10B981" />
          <Text style={styles.cardTitle}>Daymark Today (4×2)</Text>
        </View>
        <Text style={[styles.pctText, { color: '#10B981' }]}>
          {completedCount}/{todayHabits.length}
        </Text>
      </View>

      {todayHabits.length === 0 ? (
        <Text style={styles.mutedSub}>Add or select habits to check off today</Text>
      ) : (
        <View style={{ gap: 7 }}>
          {todayHabits.map(habit => {
            const done = getHabitDayStatus(habit, todayDateStr, todayRef) === 'completed';
            return (
              <TouchableOpacity
                key={`td_${habit.id}`}
                disabled={!interactive}
                activeOpacity={0.75}
                onPress={() => onToggleHabit(habit.id, todayDateStr)}
                style={styles.todayRow}
              >
                <Text
                  style={[
                    styles.todayRowText,
                    done && { textDecorationLine: 'line-through', color: '#8E95A5' },
                  ]}
                  numberOfLines={1}
                >
                  {habit.name}
                </Text>
                <View
                  style={[
                    styles.todayCheckbox,
                    done
                      ? { backgroundColor: habit.color || accent, borderColor: habit.color || accent }
                      : { backgroundColor: 'transparent', borderColor: '#3B4054' },
                  ]}
                >
                  {done && <Ionicons name="checkmark" size={12} color="#FFFFFF" />}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  );
};

function todayStrOrFallback(dateStr: string): string {
  return dateStr || new Date().toISOString().slice(0, 10);
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: CARD_BG,
    borderColor: CARD_BORDER,
    borderWidth: 1,
    borderRadius: 20,
    padding: 14,
  },
  emptyCard: {
    minHeight: 84,
    justifyContent: 'center',
  },
  smallCard: {
    minHeight: 120,
    justifyContent: 'space-between',
  },
  smallTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundCheckBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  habitTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  cardTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  smallHeaderLabel: {
    color: '#9CA3AF',
    fontSize: 12,
    fontWeight: '600',
  },
  mutedSub: {
    color: '#8E95A5',
    fontSize: 11,
    fontWeight: '500',
  },
  streakRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  headerBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pctText: {
    fontSize: 13,
    fontWeight: '800',
  },
  weeklyBarsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 44,
    paddingVertical: 4,
    gap: 5,
  },
  weeklyBarTrack: {
    flex: 1,
    height: 36,
    justifyContent: 'flex-end',
  },
  weeklyBarFill: {
    width: '100%',
    borderRadius: 4,
  },
  mediumHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  segmentsRow: {
    flexDirection: 'row',
    gap: 4,
  },
  segmentPill: {
    flex: 1,
    height: 11,
    borderRadius: 3.5,
  },
  monthlyGrid: {
    gap: 5,
  },
  monthlyRow: {
    flexDirection: 'row',
    gap: 5,
  },
  monthlyCell: {
    flex: 1,
    height: 17,
    borderRadius: 5,
  },
  compactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  compactName: {
    flex: 1,
    color: '#D1D5DB',
    fontSize: 12,
    fontWeight: '600',
  },
  compactDotsRow: {
    flexDirection: 'row',
    gap: 3.5,
  },
  compactDot: {
    width: 10,
    height: 10,
    borderRadius: 3,
  },
  todayRow: {
    backgroundColor: ROW_BG,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  todayRowText: {
    flex: 1,
    color: '#F3F4F6',
    fontSize: 13,
    fontWeight: '600',
  },
  todayCheckbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
