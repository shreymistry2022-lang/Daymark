import { HStack, Text, VStack } from '@expo/ui/swift-ui';
import { background, containerBackground, cornerRadius, frame, padding } from '@expo/ui/swift-ui/modifiers';
import { createWidget } from 'expo-widgets';
import type { HabitGridWidgetProps } from './widgetTypes';

const SmallHabitWidget = (props: HabitGridWidgetProps) => {
  'widget';
  const accent = props.color || '#38BDF8';
  return (
    <VStack alignment="leading" spacing={6} modifiers={[containerBackground('#15171E', 'widget'), padding({ all: 12 })]}>
      <HStack spacing={6}>
        <VStack modifiers={[frame({ width: 10, height: 10 }), background(accent), cornerRadius(3)]}>{null}</VStack>
        <Text modifiers={[padding({ leading: 2 })]}>{props.habitName || 'Daymark'}</Text>
      </HStack>
      <VStack spacing={3}>
        {(props.rows ?? []).map((row, rIdx) => (
          <HStack key={`r_${rIdx}`} spacing={3}>
            {row.map((done, cIdx) => (
              <VStack
                key={`c_${rIdx}_${cIdx}`}
                modifiers={[
                  frame({ width: 8, height: 8 }),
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

export default createWidget('SmallHabitWidget', SmallHabitWidget, {
  habitName: 'Reading',
  description: '',
  color: '#38BDF8',
  completedToday: false,
  rows: [],
});
