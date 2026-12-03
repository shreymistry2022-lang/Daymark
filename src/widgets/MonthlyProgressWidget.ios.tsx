import { HStack, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { background, containerBackground, cornerRadius, frame, padding } from '@expo/ui/swift-ui/modifiers';
import { createWidget } from 'expo-widgets';
import type { MonthlyProgressWidgetProps } from './widgetTypes';

const MonthlyProgressWidget = (props: MonthlyProgressWidgetProps) => {
  'widget';
  const weeks = props.weeks ?? [];
  const levelColor = (level: number) => {
    if (level >= 4) return '#10B981';
    if (level === 3) return '#10B981AA';
    if (level === 2) return '#10B98155';
    if (level === 1) return '#262936';
    return '#15171E';
  };

  return (
    <VStack alignment="leading" spacing={6} modifiers={[containerBackground('#15171E', 'widget'), padding({ all: 12 })]}>
      <HStack>
        <VStack alignment="leading" spacing={2}>
          <Text>Monthly Progress</Text>
          <Text>{props.monthLabel || 'This month'}</Text>
        </VStack>
        <Spacer />
        <Text>{`${props.completionRate ?? 0}%`}</Text>
      </HStack>

      <VStack spacing={4}>
        {weeks.map((week, wIdx) => (
          <HStack key={`mw_${wIdx}`} spacing={4}>
            {week.map((cell, dIdx) => (
              <VStack
                key={`mc_${wIdx}_${dIdx}`}
                modifiers={[
                  frame({ width: 16, height: 12 }),
                  background(levelColor(cell.level)),
                  cornerRadius(3),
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

export default createWidget('MonthlyProgressWidget', MonthlyProgressWidget, {
  monthLabel: 'This month',
  completionRate: 0,
  totalCompleted: 0,
  totalScheduled: 0,
  weeks: [],
});
