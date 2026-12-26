import { Box, Column, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, fillMaxWidth, height, padding, paddingAll, size } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';
import type { WeeklyProgressWidgetProps } from './widgetTypes';

const WeeklyProgressWidget = (props: WeeklyProgressWidgetProps) => {
  'widget';
  const days = props.days ?? [];
  return (
    <Column modifiers={[fillMaxSize(), background('#15171E'), cornerRadius(18), paddingAll(12)]}>
      <Row verticalAlignment="center" horizontalArrangement="spaceBetween" modifiers={[fillMaxWidth(), padding(0, 0, 0, 8)]}>
        <Column>
          <Text color="#FFFFFF" maxLines={1} style={{ fontSize: 13, fontWeight: '700' }}>
            Weekly Progress
          </Text>
          <Text color="#9CA3AF" maxLines={1} style={{ fontSize: 10 }}>
            {props.rangeLabel || 'This week'}
          </Text>
        </Column>
        <Row verticalAlignment="center">
          <Box contentAlignment="center" modifiers={[background('#2610B981'), cornerRadius(8), padding(8, 4, 8, 4)]}>
            <Text color="#10B981" style={{ fontSize: 12, fontWeight: '800' }}>
              {`${props.completionRate ?? 0}%`}
            </Text>
          </Box>
        </Row>
      </Row>

      <Row verticalAlignment="bottom" horizontalArrangement="spaceBetween" modifiers={[fillMaxWidth()]}>
        {days.map((day, idx) => {
          const ratio = day.scheduled > 0 ? day.completed / day.scheduled : 0;
          const barHeight = ratio >= 1 ? 34 : ratio >= 0.66 ? 24 : ratio >= 0.33 ? 15 : ratio > 0 ? 9 : 4;
          const barColor = ratio >= 1 ? '#10B981' : ratio > 0 ? '#7C83FF' : '#262936';
          return (
            <Column key={`wd_${idx}`} horizontalAlignment="center">
              <Text color="#9CA3AF" style={{ fontSize: 9 }}>
                {day.scheduled > 0 ? `${day.completed}/${day.scheduled}` : '—'}
              </Text>
              <Spacer modifiers={[height(3)]} />
              <Box contentAlignment="bottomCenter" modifiers={[size(18, 34), cornerRadius(5), background('#1E222D')]}>
                <Box modifiers={[size(18, barHeight), cornerRadius(5), background(barColor)]} />
              </Box>
              <Spacer modifiers={[height(4)]} />
              <Text
                color={day.isToday ? '#10B981' : '#9CA3AF'}
                style={{ fontSize: 10, fontWeight: day.isToday ? '700' : '500' }}
              >
                {day.label}
              </Text>
            </Column>
          );
        })}
      </Row>
    </Column>
  );
};

export default createWidget('WeeklyProgressWidget', WeeklyProgressWidget, {
  rangeLabel: 'Last 7 days',
  completionRate: 71,
  totalCompleted: 15,
  totalScheduled: 21,
  days: [
    { label: 'Mo', completed: 3, scheduled: 3, isToday: false },
    { label: 'Tu', completed: 2, scheduled: 3, isToday: false },
    { label: 'We', completed: 3, scheduled: 3, isToday: false },
    { label: 'Th', completed: 1, scheduled: 3, isToday: false },
    { label: 'Fr', completed: 2, scheduled: 3, isToday: false },
    { label: 'Sa', completed: 2, scheduled: 3, isToday: false },
    { label: 'Su', completed: 2, scheduled: 3, isToday: true },
  ],
});
