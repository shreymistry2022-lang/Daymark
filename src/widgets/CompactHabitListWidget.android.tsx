import { Box, Column, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, height, padding, paddingAll, size, width } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';
import type { CompactHabitListWidgetProps } from './widgetTypes';

const CompactHabitListWidget = (props: CompactHabitListWidgetProps) => {
  'widget';
  const emptyColor = '#262936';
  return (
    <Column modifiers={[fillMaxSize(), background('#15171E'), cornerRadius(18), paddingAll(10)]}>
      {/* Day headers */}
      <Row verticalAlignment="center" modifiers={[padding(0, 0, 0, 4)]}>
        <Spacer modifiers={[width(20)]} />
        {(props.dayLabels ?? []).map((label, idx) => (
          <Row key={`d_${idx}`}>
            <Box contentAlignment="center" modifiers={[size(16, 12)]}>
              <Text color="#9CA3AF" style={{ fontSize: 9, fontWeight: '600' }}>
                {label}
              </Text>
            </Box>
            {idx < (props.dayLabels ?? []).length - 1 ? <Spacer modifiers={[width(3)]} /> : null}
          </Row>
        ))}
      </Row>

      {/* Up to 3 habit rows */}
      {(props.habits ?? []).slice(0, 3).map((habit, hIdx) => (
        <Column key={`h_${hIdx}`}>
          <Row verticalAlignment="center">
            <Box contentAlignment="center" modifiers={[size(16, 16), cornerRadius(4), background(`${habit.color}30`)]}>
              <Text color={habit.color} style={{ fontSize: 9, fontWeight: '800' }}>
                {habit.name.slice(0, 1).toUpperCase()}
              </Text>
            </Box>
            <Spacer modifiers={[width(4)]} />
            {habit.days.map((done, dIdx) => (
              <Row key={`hd_${hIdx}_${dIdx}`}>
                <Box modifiers={[size(16, 16), cornerRadius(4), background(done ? habit.color : emptyColor)]} />
                {dIdx < habit.days.length - 1 ? <Spacer modifiers={[width(3)]} /> : null}
              </Row>
            ))}
          </Row>
          {hIdx < Math.min(3, (props.habits ?? []).length) - 1 ? <Spacer modifiers={[height(4)]} /> : null}
        </Column>
      ))}
    </Column>
  );
};

export default createWidget('CompactHabitListWidget', CompactHabitListWidget, {
  dayLabels: [],
  habits: [],
});
