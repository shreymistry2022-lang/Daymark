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

function toAndroidAlphaHex(hex: string, alphaHex = '33', fallback = '#337C83FF'): string {
  if (typeof hex === 'string' && /^#[0-9A-Fa-f]{6}$/.test(hex)) {
    return `#${alphaHex}${hex.slice(1)}`;
  }
  return fallback;
}

const CompactHabitListWidget = (props: CompactHabitListWidgetProps) => {
  'widget';
  const emptyColor = '#262936';
  const habits = (props.habits ?? []).slice(0, 3);
  const dayLabels = props.dayLabels ?? [];

  return (
    <Column modifiers={[fillMaxSize(), background('#15171E'), cornerRadius(18), paddingAll(10)]}>
      <Row verticalAlignment="center" horizontalArrangement="spaceBetween" modifiers={[fillMaxWidth(), padding(0, 0, 0, 4)]}>
        <Text color="#FFFFFF" maxLines={1} style={{ fontSize: 12, fontWeight: '700' }}>
          Compact Habit List
        </Text>
        <Text color="#9CA3AF" maxLines={1} style={{ fontSize: 10, fontWeight: '600' }}>
          12 Days
        </Text>
      </Row>

      {habits.length === 0 ? (
        <Column modifiers={[fillMaxSize(), padding(0, 6, 0, 0)]}>
          <Text color="#9CA3AF" maxLines={2} style={{ fontSize: 11 }}>
            Open Daymark to sync your habits to this widget.
          </Text>
        </Column>
      ) : (
        <Column>
          {dayLabels.length > 0 ? (
            <Row verticalAlignment="center" modifiers={[padding(0, 0, 0, 4)]}>
              <Spacer modifiers={[width(20)]} />
              {dayLabels.map((label, idx) => (
                <Row key={`d_${idx}`}>
                  <Box contentAlignment="center" modifiers={[size(16, 12)]}>
                    <Text color="#9CA3AF" style={{ fontSize: 9, fontWeight: '600' }}>
                      {label}
                    </Text>
                  </Box>
                  {idx < dayLabels.length - 1 ? <Spacer modifiers={[width(3)]} /> : null}
                </Row>
              ))}
            </Row>
          ) : null}

          {habits.map((habit, hIdx) => {
            const color = toAndroidHex(habit.color);
            const badgeBg = toAndroidAlphaHex(color, '33');
            return (
              <Column key={`h_${hIdx}`}>
                <Row verticalAlignment="center">
                  <Box contentAlignment="center" modifiers={[size(16, 16), cornerRadius(4), background(badgeBg)]}>
                    <Text color={color} style={{ fontSize: 9, fontWeight: '800' }}>
                      {(habit.name || 'H').slice(0, 1).toUpperCase()}
                    </Text>
                  </Box>
                  <Spacer modifiers={[width(4)]} />
                  {(habit.days ?? []).map((done, dIdx) => (
                    <Row key={`hd_${hIdx}_${dIdx}`}>
                      <Box modifiers={[size(16, 16), cornerRadius(4), background(done ? color : emptyColor)]} />
                      {dIdx < (habit.days ?? []).length - 1 ? <Spacer modifiers={[width(3)]} /> : null}
                    </Row>
                  ))}
                </Row>
                {hIdx < habits.length - 1 ? <Spacer modifiers={[height(4)]} /> : null}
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
    { name: 'Deep Work', color: '#7C83FF', days: [true, true, false, true, true, true, false, true, true, true, true, false] },
    { name: 'Hydrate', color: '#06B6D4', days: [true, false, true, true, true, false, true, true, true, false, true, true] },
    { name: 'Read', color: '#10B981', days: [false, true, true, true, false, true, true, true, true, true, false, true] },
  ],
});
