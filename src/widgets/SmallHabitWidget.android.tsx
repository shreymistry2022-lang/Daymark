import { Box, Column, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, fillMaxWidth, height, paddingAll, size } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';
import type { HabitGridWidgetProps } from './widgetTypes';

function toAndroidHex(hex: string, fallback = '#7C83FF'): string {
  return typeof hex === 'string' && /^#[0-9A-Fa-f]{6}$/.test(hex) ? hex : fallback;
}

function toAndroidAlphaHex(hex: string, alphaHex = '33', fallback = '#337C83FF'): string {
  return typeof hex === 'string' && /^#[0-9A-Fa-f]{6}$/.test(hex) ? `#${alphaHex}${hex.slice(1)}` : fallback;
}

const SmallHabitWidget = (props: HabitGridWidgetProps) => {
  'widget';
  const accent = toAndroidHex(props.color, '#7C83FF');
  const badgeBg = toAndroidAlphaHex(accent, '33');
  const streak = props.streak ?? 0;

  return (
    <Column modifiers={[fillMaxSize(), background('#15171E'), cornerRadius(18), paddingAll(12)]}>
      <Row verticalAlignment="center" horizontalArrangement="spaceBetween" modifiers={[fillMaxWidth()]}>
        <Box contentAlignment="center" modifiers={[size(28, 28), cornerRadius(14), background(badgeBg)]}>
          <Text color={accent} style={{ fontSize: 12, fontWeight: '800' }}>
            ⚡
          </Text>
        </Box>
        <Box
          contentAlignment="center"
          modifiers={[
            size(28, 28),
            cornerRadius(14),
            background(props.completedToday ? accent : '#262936'),
          ]}
        >
          <Text color={props.completedToday ? '#090D16' : '#9CA3AF'} style={{ fontSize: 13, fontWeight: '800' }}>
            {props.completedToday ? '✓' : '○'}
          </Text>
        </Box>
      </Row>

      <Spacer modifiers={[height(10)]} />

      <Text color="#FFFFFF" maxLines={1} style={{ fontSize: 14, fontWeight: '700' }}>
        {props.habitName || 'Add a habit'}
      </Text>

      <Spacer modifiers={[height(2)]} />

      <Text color="#9CA3AF" maxLines={1} style={{ fontSize: 11, fontWeight: '500' }}>
        {`🔥 ${streak}d · 2×1 Widget`}
      </Text>
    </Column>
  );
};

export default createWidget('SmallHabitWidget', SmallHabitWidget, {
  habitName: 'Deep Work Block',
  description: '',
  color: '#7C83FF',
  completedToday: true,
  streak: 28,
  rows: [],
});
