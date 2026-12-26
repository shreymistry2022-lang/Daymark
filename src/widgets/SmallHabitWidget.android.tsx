import { Box, Column, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, height, padding, paddingAll, size, width } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';
import type { HabitGridWidgetProps } from './widgetTypes';

const SmallHabitWidget = (props: HabitGridWidgetProps) => {
  'widget';
  const accent = props.color || '#38BDF8';
  const emptyColor = '#262936';
  return (
    <Column modifiers={[fillMaxSize(), background('#15171E'), cornerRadius(18), paddingAll(10)]}>
      <Row verticalAlignment="center" modifiers={[padding(0, 0, 0, 6)]}>
        <Box modifiers={[size(10, 10), cornerRadius(3), background(accent)]} />
        <Spacer modifiers={[width(6)]} />
        <Text
          color="#FFFFFF"
          maxLines={1}
          style={{ fontSize: 12, fontWeight: '700' }}
        >
          {props.habitName || 'Daymark'}
        </Text>
      </Row>
      <Column>
        {(props.rows ?? []).map((row, rIdx) => (
          <Column key={`r_${rIdx}`}>
            <Row>
              {row.map((done, cIdx) => (
                <Row key={`c_${rIdx}_${cIdx}`}>
                  <Box modifiers={[size(8, 8), cornerRadius(2), background(done ? accent : emptyColor)]} />
                  {cIdx < row.length - 1 ? <Spacer modifiers={[width(2)]} /> : null}
                </Row>
              ))}
            </Row>
            {rIdx < (props.rows ?? []).length - 1 ? <Spacer modifiers={[height(2)]} /> : null}
          </Column>
        ))}
      </Column>
    </Column>
  );
};

export default createWidget('SmallHabitWidget', SmallHabitWidget, {
  habitName: 'Deep Work',
  description: '',
  color: '#7C83FF',
  completedToday: true,
  rows: [
    [true, true, false, true, true, true, true, false, true, true],
    [true, false, true, true, true, false, true, true, true, true],
    [false, true, true, true, true, true, false, true, true, true],
    [true, true, true, false, true, true, true, true, false, true],
    [true, true, false, true, true, true, true, true, true, false],
  ],
});
