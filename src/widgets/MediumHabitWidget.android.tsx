import { Box, Column, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, fillMaxWidth, height, padding, paddingAll, size, width } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';
import type { HabitGridWidgetProps } from './widgetTypes';

const MediumHabitWidget = (props: HabitGridWidgetProps) => {
  'widget';
  const accent = props.color || '#38BDF8';
  const emptyColor = '#262936';
  return (
    <Column modifiers={[fillMaxSize(), background('#15171E'), cornerRadius(18), paddingAll(12)]}>
      <Row verticalAlignment="center" horizontalArrangement="spaceBetween" modifiers={[fillMaxWidth(), padding(0, 0, 0, 8)]}>
        <Row verticalAlignment="center">
          <Box modifiers={[size(18, 18), cornerRadius(5), background(accent)]} />
          <Spacer modifiers={[width(8)]} />
          <Column>
            <Text color="#FFFFFF" maxLines={1} style={{ fontSize: 13, fontWeight: '700' }}>
              {props.habitName || 'Daymark'}
            </Text>
            {props.description ? (
              <Text color="#9CA3AF" maxLines={1} style={{ fontSize: 10 }}>
                {props.description}
              </Text>
            ) : null}
          </Column>
        </Row>
        <Box
          contentAlignment="center"
          modifiers={[
            size(24, 24),
            cornerRadius(7),
            background(props.completedToday ? accent : '#262936'),
          ]}
        >
          <Text color="#FFFFFF" style={{ fontSize: 12, fontWeight: '800' }}>
            {props.completedToday ? '✓' : '○'}
          </Text>
        </Box>
      </Row>

      <Column>
        {(props.rows ?? []).map((row, rIdx) => (
          <Column key={`r_${rIdx}`}>
            <Row>
              {row.map((done, cIdx) => (
                <Row key={`c_${rIdx}_${cIdx}`}>
                  <Box modifiers={[size(10, 10), cornerRadius(3), background(done ? accent : emptyColor)]} />
                  {cIdx < row.length - 1 ? <Spacer modifiers={[width(3)]} /> : null}
                </Row>
              ))}
            </Row>
            {rIdx < (props.rows ?? []).length - 1 ? <Spacer modifiers={[height(3)]} /> : null}
          </Column>
        ))}
      </Column>
    </Column>
  );
};

export default createWidget('MediumHabitWidget', MediumHabitWidget, {
  habitName: 'Drink 2.5L Water',
  description: 'Stay hydrated daily',
  color: '#06B6D4',
  completedToday: true,
  rows: [
    [true, true, false, true, true, true, true, false, true, true, true, true, false, true, true, true, true, true],
    [true, false, true, true, true, false, true, true, true, true, false, true, true, true, true, false, true, true],
    [false, true, true, true, true, true, false, true, true, true, true, true, false, true, true, true, true, true],
    [true, true, true, false, true, true, true, true, false, true, true, true, true, false, true, true, true, true],
    [true, true, false, true, true, true, true, true, true, false, true, true, true, true, false, true, true, true],
  ],
});
