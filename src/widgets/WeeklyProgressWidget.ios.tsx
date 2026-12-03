import { HStack, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { background, containerBackground, cornerRadius, frame, padding } from '@expo/ui/swift-ui/modifiers';
import { createWidget } from 'expo-widgets';
import type { WeeklyProgressWidgetProps } from './widgetTypes';

const WeeklyProgressWidget = (props: WeeklyProgressWidgetProps) => {
  'widget';
  const days = props.days ?? [];
  return (
    <VStack alignment="leading" spacing={8} modifiers={[containerBackground('#15171E', 'widget'), padding({ all: 12 })]}>
      <HStack>
        <VStack alignment="leading" spacing={2}>
          <Text>Weekly Progress</Text>
          <Text>{props.rangeLabel || 'Last 7 days'}</Text>
        </VStack>
        <Spacer />
        <Text>{`${props.completionRate ?? 0}%`}</Text>
      </HStack>

      <HStack spacing={8}>
        {days.map((day, idx) => {
          const ratio = day.scheduled > 0 ? day.completed / day.scheduled : 0;
          const barHeight = ratio >= 1 ? 32 : ratio >= 0.5 ? 20 : ratio > 0 ? 10 : 4;
          const barColor = ratio >= 1 ? '#10B981' : ratio > 0 ? '#7C83FF' : '#262936';
          return (
            <VStack key={`wd_${idx}`} alignment="center" spacing={3}>
              <VStack modifiers={[frame({ width: 14, height: barHeight }), background(barColor), cornerRadius(4)]}>
                {null}
              </VStack>
              <Text>{day.label}</Text>
            </VStack>
          );
        })}
      </HStack>
    </VStack>
  );
};

export default createWidget('WeeklyProgressWidget', WeeklyProgressWidget, {
  rangeLabel: 'Last 7 days',
  completionRate: 0,
  totalCompleted: 0,
  totalScheduled: 0,
  days: [],
});
