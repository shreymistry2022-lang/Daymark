import React, { useMemo, useRef } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { addLocalDays, getHabitDayStatus, parseLocalDate } from '../domain/habitEngine';
import { Habit } from '../services/HabitContext';

interface HabitDotGridProps {
  habit: Habit;
  todayDateStr: string;
  isDark: boolean;
  mutedTextColor: string;
  weeks?: number;
  dotSize?: number;
  dotGap?: number;
  showMonthLabels?: boolean;
  showWeekdayLabels?: boolean;
  scrollable?: boolean;
  mode?: 'heatmap' | 'month';
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAY_LABELS = ['Mon', '', 'Wed', '', 'Fri', '', 'Sun'];

export const HabitDotGrid = React.memo(({
  habit,
  todayDateStr,
  isDark,
  mutedTextColor,
  weeks = 18,
  dotSize = 9,
  dotGap = 3,
  showMonthLabels = false,
  showWeekdayLabels = false,
  scrollable = false,
  mode = 'heatmap',
}: HabitDotGridProps) => {
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const todayRef = useMemo(() => parseLocalDate(todayDateStr) ?? new Date(), [todayDateStr]);
  const emptyDotColor = isDark ? `${habit.color}24` : `${habit.color}26`;

  const monthData = useMemo(() => {
    if (mode !== 'month') return null;
    const year = todayRef.getFullYear();
    const month = todayRef.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const offset = (new Date(year, month, 1).getDay() + 6) % 7; // Monday-first
    const cells: (string | null)[] = Array(offset).fill(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(`${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
    }
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [mode, todayRef]);

  const weekColumns = useMemo(() => {
    if (mode !== 'heatmap') return [];
    const totalDays = weeks * 7;
    const todayDayIndex = (todayRef.getDay() + 6) % 7; // 0 = Mon ... 6 = Sun
    const endOfWeekOffset = 6 - todayDayIndex;
    const gridEnd = addLocalDays(todayDateStr, endOfWeekOffset);
    const gridStart = addLocalDays(gridEnd, -(totalDays - 1));

    const cols: { monthLabel: string | null; dates: string[] }[] = [];
    let lastMonth = -1;
    for (let w = 0; w < weeks; w++) {
      const colDates: string[] = [];
      let label: string | null = null;
      for (let d = 0; d < 7; d++) {
        const dateStr = addLocalDays(gridStart, w * 7 + d);
        colDates.push(dateStr);
        // Check first day of the week (or 1st of month within the week) for accurate month label placement
        const parsed = parseLocalDate(dateStr);
        if (parsed && parsed.getMonth() !== lastMonth && (d === 0 || parsed.getDate() === 1)) {
          lastMonth = parsed.getMonth();
          label = MONTH_SHORT[lastMonth];
        }
      }
      cols.push({ monthLabel: label, dates: colDates });
    }
    // Avoid label collision if col 0 and col 1 both have month labels
    if (cols.length > 1 && cols[0].monthLabel && cols[1].monthLabel) {
      cols[0].monthLabel = null;
    }
    return cols;
  }, [mode, todayDateStr, todayRef, weeks]);

  if (mode === 'month' && monthData) {
    const rows = Array.from({ length: monthData.length / 7 }, (_, i) => monthData.slice(i * 7, i * 7 + 7));
    return (
      <View style={{ gap: dotGap }}>
        {rows.map((row, rowIdx) => (
          <View key={rowIdx} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: dotGap }}>
            {row.map((dateStr, colIdx) => {
              if (!dateStr) {
                return <View key={`empty_${colIdx}`} style={{ width: dotSize, height: dotSize }} />;
              }
              const done = dateStr <= todayDateStr && getHabitDayStatus(habit, dateStr, todayRef) === 'completed';
              const isToday = dateStr === todayDateStr;
              return (
                <View
                  key={dateStr}
                  style={{
                    width: dotSize,
                    height: dotSize,
                    borderRadius: Math.max(2, Math.round(dotSize * 0.35)),
                    backgroundColor: done ? habit.color : emptyDotColor,
                    borderWidth: isToday && !done ? 1 : 0,
                    borderColor: isToday ? habit.color : 'transparent',
                  }}
                />
              );
            })}
          </View>
        ))}
      </View>
    );
  }

  const monthHeaderHeight = 15;
  const monthHeaderMargin = 4;

  const weekdaySidebar = showWeekdayLabels ? (
    <View style={{ width: 26, marginRight: 6 }}>
      {showMonthLabels ? <View style={{ height: monthHeaderHeight + monthHeaderMargin }} /> : null}
      <View style={{ gap: dotGap }}>
        {WEEKDAY_LABELS.map((dayLabel, idx) => (
          <View key={idx} style={{ height: dotSize, justifyContent: 'center' }}>
            {dayLabel ? (
              <Text numberOfLines={1} style={{ fontSize: 9, lineHeight: 11, fontWeight: '600', color: mutedTextColor }}>
                {dayLabel}
              </Text>
            ) : null}
          </View>
        ))}
      </View>
    </View>
  ) : null;

  const gridBody = (
    <View>
      {showMonthLabels ? (
        <View
          style={{
            flexDirection: 'row',
            ...(scrollable ? { gap: dotGap } : { justifyContent: 'space-between', gap: dotGap }),
            height: monthHeaderHeight,
            marginBottom: monthHeaderMargin,
          }}
        >
          {weekColumns.map((col, idx) => (
            <View key={idx} style={{ width: dotSize, overflow: 'visible', justifyContent: 'center' }}>
              {col.monthLabel ? (
                <Text numberOfLines={1} style={{ fontSize: 10, lineHeight: 13, fontWeight: '600', color: mutedTextColor, width: 32 }}>
                  {col.monthLabel}
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
      <View
        style={{
          flexDirection: 'row',
          ...(scrollable ? { gap: dotGap } : { justifyContent: 'space-between', gap: dotGap }),
        }}
      >
        {weekColumns.map((col, wIdx) => {
          const edgeFade = !scrollable
            ? (wIdx === 0 ? 0.28 : wIdx === 1 ? 0.48 : wIdx === 2 ? 0.7 : wIdx === 3 ? 0.88 : 1)
            : 1;
          return (
            <View key={wIdx} style={{ gap: dotGap, opacity: edgeFade }}>
              {col.dates.map(dateStr => {
                const isFuture = dateStr > todayDateStr;
                const done = !isFuture && getHabitDayStatus(habit, dateStr, todayRef) === 'completed';
                return (
                  <View
                    key={dateStr}
                    style={{
                      width: dotSize,
                      height: dotSize,
                      borderRadius: Math.max(2, Math.round(dotSize * 0.32)),
                      backgroundColor: done ? habit.color : emptyDotColor,
                      opacity: isFuture ? 0.45 : 1,
                    }}
                  />
                );
              })}
            </View>
          );
        })}
      </View>
    </View>
  );

  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
      {weekdaySidebar}
      {scrollable ? (
        <ScrollView
          ref={scrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flex: 1 }}
          onContentSizeChange={() => {
            scrollRef.current?.scrollToEnd({ animated: false });
          }}
        >
          {gridBody}
        </ScrollView>
      ) : (
        <View style={{ flex: 1 }}>{gridBody}</View>
      )}
    </View>
  );
}, (prev, next) => (
  prev.habit.id === next.habit.id &&
  prev.habit.completedDates === next.habit.completedDates &&
  prev.habit.logs === next.habit.logs &&
  prev.habit.color === next.habit.color &&
  prev.habit.startDate === next.habit.startDate &&
  prev.habit.endDate === next.habit.endDate &&
  prev.habit.pausedPeriods === next.habit.pausedPeriods &&
  prev.habit.schedule === next.habit.schedule &&
  prev.habit.targetValue === next.habit.targetValue &&
  prev.habit.trackingMethod === next.habit.trackingMethod &&
  prev.habit.habitKind === next.habit.habitKind &&
  prev.todayDateStr === next.todayDateStr &&
  prev.isDark === next.isDark &&
  prev.mutedTextColor === next.mutedTextColor &&
  prev.weeks === next.weeks &&
  prev.dotSize === next.dotSize &&
  prev.dotGap === next.dotGap &&
  prev.showMonthLabels === next.showMonthLabels &&
  prev.showWeekdayLabels === next.showWeekdayLabels &&
  prev.scrollable === next.scrollable &&
  prev.mode === next.mode
));
HabitDotGrid.displayName = 'HabitDotGrid';
