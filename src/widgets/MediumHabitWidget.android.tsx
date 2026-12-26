import { Box, Column, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, fillMaxWidth, height, paddingAll, size, width } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';
import type { HabitGridWidgetProps } from './widgetTypes';

function toAndroidHex(hex: string, fallback = '#06B6D4'): string {
  return typeof hex === 'string' && /^#[0-9A-Fa-f]{6}$/.test(hex) ? hex : fallback;
}

function toAndroidAlphaHex(hex: string, alphaHex = '33', fallback = '#3306B6D4'): string {
  return typeof hex === 'string' && /^#[0-9A-Fa-f]{6}$/.test(hex) ? `#${alphaHex}${hex.slice(1)}` : fallback;
}

const MediumHabitWidget = (props: HabitGridWidgetProps) => {
  'widget';
  const accent = toAndroidHex(props.color, '#06B6D4');
  const badgeBg = toAndroidAlphaHex(accent, '33');
  const streak = props.streak ?? 0;
  const segments = (props.segments && props.segments.length > 0
    ? props.segments
    : Array.from({ length: 12 }, (_, i) => i < 7)
  ).slice(0, 12);

  return (
    <Column modifiers={[fillMaxSize(), background('#15171E'), cornerRadius(18), paddingAll(12)]}>
      <Row verticalAlignment="center" horizontalArrangement="spaceBetween" modifiers={[fillMaxWidth()]}>
        <Row verticalAlignment="center">
          <Box contentAlignment="center" modifiers={[size(30, 30), cornerRadius(15), background(badgeBg)]}>
            <Text color={accent} style={{ fontSize: 13, fontWeight: '800' }}>
              💧
            </Text>
          </Box>
          <Spacer modifiers={[width(10)]} />
          <Column>
            <Text color="#FFFFFF" maxLines={1} style={{ fontSize: 14, fontWeight: '700' }}>
              {props.habitName || 'Add a habit'}
            </Text>
            <Text color="#9CA3AF" maxLines={1} style={{ fontSize: 11 }}>
              {`Medium Widget (4×1) · ${streak}d streak`}
            </Text>
          </Column>
        </Row>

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

      <Spacer modifiers={[height(12)]} />

      <Row verticalAlignment="center" horizontalArrangement="spaceBetween" modifiers={[fillMaxWidth()]}>
        {segments.map((done, idx) => (
          <Box
            key={`seg_${idx}`}
            modifiers={[
              size(18, 12),
              cornerRadius(4),
              background(done ? accent : '#262936'),
            ]}
          />
        ))}
      </Row>
    </Column>
  );
};

export default createWidget('MediumHabitWidget', MediumHabitWidget, {
  habitName: 'Drink 2.5L Water',
  description: 'Stay hydrated daily',
  color: '#06B6D4',
  completedToday: true,
  streak: 7,
  segments: [true, true, true, true, true, true, true, false, false, false, false, false],
  rows: [],
});
