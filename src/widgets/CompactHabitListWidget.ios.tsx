import { HStack, Text, VStack } from '@expo/ui/swift-ui';
import { background, containerBackground, cornerRadius, frame, padding } from '@expo/ui/swift-ui/modifiers';
import { createWidget } from 'expo-widgets';
import type { CompactHabitListWidgetProps } from './widgetTypes';

const CompactHabitListWidget = (props: CompactHabitListWidgetProps) => {
  'widget';
  return (
    <VStack alignment="leading" spacing={4} modifiers={[containerBackground('#15171E', 'widget'), padding({ all: 12 })]}>
      <HStack spacing={3}>
        <VStack modifiers={[frame({ width: 18, height: 12 })]}>{null}</VStack>
        {(props.dayLabels ?? []).map((label, idx) => (
          <Text key={`d_${idx}`} modifiers={[frame({ width: 16, height: 12 })]}>
            {label}
          </Text>
        ))}
      </HStack>
      {(props.habits ?? []).slice(0, 3).map((habit, hIdx) => (
        <HStack key={`h_${hIdx}`} spacing={3}>
          <Text modifiers={[frame({ width: 18, height: 16 })]}>{habit.name.slice(0, 1).toUpperCase()}</Text>
          {habit.days.map((done, dIdx) => (
            <VStack
              key={`hd_${hIdx}_${dIdx}`}
              modifiers={[
                frame({ width: 16, height: 16 }),
                background(done ? habit.color : '#262936'),
                cornerRadius(4),
              ]}
            >
              {null}
            </VStack>
          ))}
        </HStack>
      ))}
    </VStack>
  );
};

export default createWidget('CompactHabitListWidget', CompactHabitListWidget, {
  dayLabels: [],
  habits: [],
});
