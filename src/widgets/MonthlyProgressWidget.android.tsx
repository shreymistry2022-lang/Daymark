import { Box, Column, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, fillMaxWidth, height, padding, paddingAll, size } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';
import type { MonthlyProgressWidgetProps } from './widgetTypes';

const MonthlyProgressWidget = (props: MonthlyProgressWidgetProps) => {
  'widget';
  const weeks = props.weeks ?? [];
  const levelColor = (level: number) => {
    if (level >= 4) return '#10B981';
    if (level === 3) return '#AA10B981';
    if (level === 2) return '#5510B981';
    if (level === 1) return '#262936';
    return '#15171E';
  };

  return (
    <Column modifiers={[fillMaxSize(), background('#15171E'), cornerRadius(18), paddingAll(12)]}>
      <Row verticalAlignment="center" horizontalArrangement="spaceBetween" modifiers={[fillMaxWidth(), padding(0, 0, 0, 8)]}>
        <Column>
          <Text color="#FFFFFF" maxLines={1} style={{ fontSize: 13, fontWeight: '700' }}>
            Monthly Progress
          </Text>
          <Text color="#9CA3AF" maxLines={1} style={{ fontSize: 10 }}>
            {`${props.monthLabel || 'This month'} · ${props.totalCompleted ?? 0}/${props.totalScheduled ?? 0} done`}
          </Text>
        </Column>
        <Box contentAlignment="center" modifiers={[background('#2610B981'), cornerRadius(8), padding(8, 4, 8, 4)]}>
          <Text color="#10B981" style={{ fontSize: 12, fontWeight: '800' }}>
            {`${props.completionRate ?? 0}%`}
          </Text>
        </Box>
      </Row>

      <Row horizontalArrangement="spaceBetween" modifiers={[fillMaxWidth(), padding(0, 0, 0, 4)]}>
        {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((day, idx) => (
          <Box key={`mh_${idx}`} contentAlignment="center" modifiers={[size(22, 12)]}>
            <Text color="#6B7280" style={{ fontSize: 9, fontWeight: '600' }}>
              {day}
            </Text>
          </Box>
        ))}
      </Row>

      <Column>
        {weeks.map((week, wIdx) => (
          <Column key={`mw_${wIdx}`}>
            <Row horizontalArrangement="spaceBetween" modifiers={[fillMaxWidth()]}>
              {week.map((cell, dIdx) => (
                <Box
                  key={`mc_${wIdx}_${dIdx}`}
                  modifiers={[
                    size(22, 11),
                    cornerRadius(3),
                    background(levelColor(cell.level)),
                  ]}
                />
              ))}
            </Row>
            {wIdx < weeks.length - 1 ? <Spacer modifiers={[height(3)]} /> : null}
          </Column>
        ))}
      </Column>
    </Column>
  );
};

export default createWidget('MonthlyProgressWidget', MonthlyProgressWidget, {
  monthLabel: 'This month',
  completionRate: 69,
  totalCompleted: 18,
  totalScheduled: 26,
  weeks: [
    [
      { level: 3, isToday: false },
      { level: 4, isToday: false },
      { level: 2, isToday: false },
      { level: 4, isToday: false },
      { level: 3, isToday: false },
      { level: 1, isToday: false },
      { level: 4, isToday: false },
    ],
    [
      { level: 4, isToday: false },
      { level: 3, isToday: false },
      { level: 4, isToday: false },
      { level: 2, isToday: false },
      { level: 4, isToday: false },
      { level: 3, isToday: false },
      { level: 1, isToday: false },
    ],
    [
      { level: 2, isToday: false },
      { level: 4, isToday: false },
      { level: 3, isToday: false },
      { level: 4, isToday: false },
      { level: 4, isToday: false },
      { level: 2, isToday: false },
      { level: 3, isToday: false },
    ],
    [
      { level: 4, isToday: false },
      { level: 3, isToday: false },
      { level: 4, isToday: true },
      { level: 1, isToday: false },
      { level: 1, isToday: false },
      { level: 1, isToday: false },
      { level: 1, isToday: false },
    ],
  ],
});
