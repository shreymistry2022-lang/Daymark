import { Box, Column, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, fillMaxWidth, height, padding, paddingAll, size, width } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';
import type { CompactHabitListWidgetProps } from './widgetTypes';

function toAndroidHex(hex: string, fallback = '#7C83FF'): string {
  if (typeof hex === 'string' && /^#[0-9A-Fa-f]{6}$/.test(hex)) {
    return hex;
  }
  return fallback;
}

const CompactHabitListWidget = (props: CompactHabitListWidgetProps) => {
  'widget';
  const emptyColor = '#262936';
  const habits = (props.habits ?? []).slice(0, 3);

  return (
    <Column modifiers={[fillMaxSize(), background('#15171E'), cornerRadius(18), paddingAll(12)]}>
      <Text color="#FFFFFF" maxLines={1} modifiers={[padding(0, 0, 0, 8)]} style={{ fontSize: 13, fontWeight: '700' }}>
        Compact Habit List (4×1 · 12 Days)
      </Text>

      {habits.length === 0 ? (
        <Column modifiers={[fillMaxSize(), padding(0, 4, 0, 0)]}>
          <Text color="#9CA3AF" maxLines={2} style={{ fontSize: 11 }}>
            Open Daymark to sync your habits to this widget.
          </Text>
        </Column>
      ) : (
        <Column>
          {habits.map((habit, hIdx) => {
            const color = toAndroidHex(habit.color);
            const days = (habit.days ?? []).slice(-12);
            return (
              <Column key={`h_${hIdx}`}>
                <Row verticalAlignment="center" horizontalArrangement="spaceBetween" modifiers={[fillMaxWidth()]}>
                  <Box modifiers={[width(110)]}>
                    <Text color="#E2E8F0" maxLines={1} style={{ fontSize: 11, fontWeight: '600' }}>
                      {habit.name || 'Habit'}
                    </Text>
                  </Box>
                  <Row verticalAlignment="center">
                    {days.map((done, dIdx) => (
                      <Row key={`hd_${hIdx}_${dIdx}`}>
                        <Box modifiers={[size(10, 10), cornerRadius(3), background(done ? color : emptyColor)]} />
                        {dIdx < days.length - 1 ? <Spacer modifiers={[width(3)]} /> : null}
                      </Row>
                    ))}
                  </Row>
                </Row>
                {hIdx < habits.length - 1 ? <Spacer modifiers={[height(6)]} /> : null}
              </Column>
            );
          })}
        </Column>
      )}
    </Column>
  );
};

export default createWidget('CompactHabitListWidget', CompactHabitListWidget, {
  dayLabels: ['M', 'T', 'W', 'T', 'F', 'S', 'S', 'M', 'T', 'W', 'T', 'F'],
  habits: [
    { name: 'Deep Work Block', color: '#7C83FF', days: [true, true, true, true, true, true, true, true, true, true, true, true] },
    { name: 'Drink 2.5L Water', color: '#06B6D4', days: [true, true, true, true, true, false, false, false, false, false, false, false] },
    { name: 'Read 20 Pages', color: '#10B981', days: [true, true, true, true, true, true, false, false, false, false, false, false] },
  ],
});
