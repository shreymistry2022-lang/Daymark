import { Box, Column, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, fillMaxWidth, height, padding, paddingAll, size } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';
import type { DaymarkTodayWidgetProps } from './widgetTypes';

const DaymarkTodayWidget = (props: DaymarkTodayWidgetProps) => {
  'widget';
  const habits = props.habits ?? [];
  const total = props.total ?? 0;
  const completed = props.completed ?? 0;

  return (
    <Column modifiers={[fillMaxSize(), background('#15171E'), cornerRadius(18), paddingAll(12)]}>
      <Row verticalAlignment="center" horizontalArrangement="spaceBetween" modifiers={[fillMaxWidth(), padding(0, 0, 0, 6)]}>
        <Column>
          <Text color="#FFFFFF" maxLines={1} style={{ fontSize: 13, fontWeight: '700' }}>
            Daymark Today
          </Text>
          <Text color="#9CA3AF" maxLines={1} style={{ fontSize: 10 }}>
            {props.dateLabel || 'Today'}
          </Text>
        </Column>
        <Box contentAlignment="center" modifiers={[background('#2610B981'), cornerRadius(8), padding(8, 4, 8, 4)]}>
          <Text color="#10B981" style={{ fontSize: 11, fontWeight: '800' }}>
            {`${completed}/${total}`}
          </Text>
        </Box>
      </Row>

      {habits.length === 0 ? (
        <Text color="#9CA3AF" maxLines={2} style={{ fontSize: 11 }}>
          {total === 0 ? 'No habits scheduled today. Open Daymark to add habits.' : `${completed} of ${total} complete`}
        </Text>
      ) : (
        <Column>
          {habits.slice(0, 4).map((habit, index) => {
            const isDone = habit.startsWith('✓');
            return (
              <Column key={`${index}-${habit}`}>
                <Row
                  verticalAlignment="center"
                  modifiers={[fillMaxWidth(), background('#1E222D'), cornerRadius(8), padding(8, 6, 8, 6)]}
                >
                  <Box modifiers={[size(8, 8), cornerRadius(4), background(isDone ? '#10B981' : '#64748B')]} />
                  <Text
                    color={isDone ? '#9CA3AF' : '#FFFFFF'}
                    maxLines={1}
                    modifiers={[padding(8, 0, 0, 0)]}
                    style={{ fontSize: 11, fontWeight: '600' }}
                  >
                    {habit}
                  </Text>
                </Row>
                {index < Math.min(4, habits.length) - 1 ? <Spacer modifiers={[height(4)]} /> : null}
              </Column>
            );
          })}
        </Column>
      )}
    </Column>
  );
};

export default createWidget('DaymarkTodayWidget', DaymarkTodayWidget, {
  completed: 1,
  total: 3,
  habits: ['✓ Deep Work Block', '○ Drink 2.5L Water', '○ Read 20 Pages'],
  dateLabel: 'Today',
});
