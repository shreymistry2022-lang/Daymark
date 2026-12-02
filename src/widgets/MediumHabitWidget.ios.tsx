import { HStack, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { background, containerBackground, cornerRadius, frame, padding } from '@expo/ui/swift-ui/modifiers';
import { createWidget } from 'expo-widgets';
import type { HabitGridWidgetProps } from './widgetTypes';

const MediumHabitWidget = (props: HabitGridWidgetProps) => {
  'widget';
  const accent = props.color || '#38BDF8';
  return (
    <VStack alignment="leading" spacing={6} modifiers={[containerBackground('#15171E', 'widget'), padding({ all: 12 })]}>
      <HStack spacing={8}>
        <VStack modifiers={[frame({ width: 16, height: 16 }), background(accent), cornerRadius(4)]}>{null}</VStack>
        <VStack alignment="leading">
          <Text>{props.habitName || 'Daymark'}</Text>
          {props.description ? <Text>{props.description}</Text> : null}
        </VStack>
        <Spacer />
        <Text>{props.completedToday ? '✓' : '○'}</Text>
      </HStack>
      <VStack spacing={3}>
        {(props.rows ?? []).map((row, rIdx) => (
          <HStack key={`r_${rIdx}`} spacing={3}>
            {row.map((done, cIdx) => (
              <VStack
                key={`c_${rIdx}_${cIdx}`}
                modifiers={[
                  frame({ width: 9, height: 9 }),
                  background(done ? accent : '#262936'),
                  cornerRadius(2),
                ]}
              >
                {null}
              </VStack>
            ))}
          </HStack>
        ))}
      </VStack>
    </VStack>
  );
};

export default createWidget('MediumHabitWidget', MediumHabitWidget, {
  habitName: 'Reading',
  description: 'Read for at least 15 minutes',
  color: '#38BDF8',
  completedToday: false,
  rows: [],
});
