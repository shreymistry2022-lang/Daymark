import React, { useMemo } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LiveHomeWidgetCard } from './HomeWidgetCards';
import { useHabits } from '../services/HabitContext';
import { HomeWidgetConfig } from '../services/homeWidgetsStorage';
import { radii, spacing } from '../theme/tokens';

interface HomeScreenPreviewModalProps {
  visible: boolean;
  widgets: HomeWidgetConfig[];
  onClose: () => void;
}

type WidgetRow =
  | { kind: 'pair'; items: HomeWidgetConfig[] }
  | { kind: 'full'; item: HomeWidgetConfig };

function buildWidgetRows(widgets: HomeWidgetConfig[]): WidgetRow[] {
  const rows: WidgetRow[] = [];
  let i = 0;
  while (i < widgets.length) {
    const current = widgets[i];
    const next = widgets[i + 1];
    if (current.size === '2x1' && next && next.size === '2x1') {
      rows.push({ kind: 'pair', items: [current, next] });
      i += 2;
    } else if (current.size === '2x1') {
      rows.push({ kind: 'pair', items: [current] });
      i += 1;
    } else {
      rows.push({ kind: 'full', item: current });
      i += 1;
    }
  }
  return rows;
}

export function HomeScreenPreviewModal({
  visible,
  widgets,
  onClose,
}: HomeScreenPreviewModalProps) {
  const insets = useSafeAreaInsets();
  const { habits, todayDateStr, toggleHabit } = useHabits();

  const rows = useMemo(() => buildWidgetRows(widgets), [widgets]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.backdrop,
          {
            paddingTop: Math.max(insets.top, spacing.md),
            paddingBottom: Math.max(insets.bottom, spacing.md),
          },
        ]}
      >
        <View style={styles.phoneFrame}>
          {/* Simulated phone status bar */}
          <View style={styles.statusBar}>
            <Text style={styles.statusTime}>9:41</Text>
            <View style={styles.dynamicIsland} />
            <View style={styles.statusIcons}>
              <Ionicons name="cellular" size={13} color="#F8FAFC" />
              <Ionicons name="wifi" size={13} color="#F8FAFC" />
              <Ionicons name="battery-full" size={15} color="#F8FAFC" />
            </View>
          </View>

          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Text style={styles.kicker}>SIMULATED HOME SCREEN</Text>
              <Text style={styles.title}>
                {widgets.length} Live Daymark Widget{widgets.length === 1 ? '' : 's'}
              </Text>
            </View>

            <Pressable
              onPress={onClose}
              style={({ pressed }) => [
                styles.backBtn,
                pressed && { opacity: 0.78 },
              ]}
              hitSlop={8}
            >
              <Ionicons name="arrow-back" size={14} color="#F8FAFC" />
              <Text style={styles.backBtnText}>Back to App</Text>
            </Pressable>
          </View>

          {/* Scrollable widget canvas */}
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {rows.length === 0 ? (
              <View style={styles.emptyCard}>
                <Ionicons name="apps-outline" size={32} color="#64748B" />
                <Text style={styles.emptyTitle}>No active widgets yet</Text>
                <Text style={styles.emptySubtitle}>
                  Go back and add widgets from the Home Widgets studio to preview them here.
                </Text>
                <Pressable
                  onPress={onClose}
                  style={({ pressed }) => [
                    styles.emptyBtn,
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  <Text style={styles.emptyBtnText}>Add Widgets</Text>
                </Pressable>
              </View>
            ) : (
              rows.map((row, idx) => {
                if (row.kind === 'pair') {
                  return (
                    <View key={`pair-${idx}`} style={styles.pairRow}>
                      <View style={styles.halfCol}>
                        <LiveHomeWidgetCard
                          config={row.items[0]}
                          habits={habits}
                          todayDateStr={todayDateStr}
                          onToggleHabit={(id) => toggleHabit(id, todayDateStr)}
                        />
                      </View>
                      <View style={styles.halfCol}>
                        {row.items[1] ? (
                          <LiveHomeWidgetCard
                            config={row.items[1]}
                            habits={habits}
                            todayDateStr={todayDateStr}
                            onToggleHabit={(id) => toggleHabit(id, todayDateStr)}
                          />
                        ) : null}
                      </View>
                    </View>
                  );
                }

                return (
                  <View key={row.item.id} style={styles.fullRow}>
                    <LiveHomeWidgetCard
                      config={row.item}
                      habits={habits}
                      todayDateStr={todayDateStr}
                      onToggleHabit={(id) => toggleHabit(id, todayDateStr)}
                    />
                  </View>
                );
              })
            )}

            <View style={styles.hintRow}>
              <Ionicons name="sparkles-outline" size={13} color="#64748B" />
              <Text style={styles.hintText}>
                Interactive preview — tapping habits updates your Daymark streaks immediately.
              </Text>
            </View>
          </ScrollView>

          {/* Home indicator */}
          <View style={styles.homeIndicatorWrap}>
            <View style={styles.homeIndicator} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: '#05060A',
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
  },
  phoneFrame: {
    flex: 1,
    width: '100%',
    maxWidth: 430,
    backgroundColor: '#0B0E17',
    borderRadius: 34,
    borderWidth: 2,
    borderColor: '#1E2436',
    overflow: 'hidden',
  },
  statusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  statusTime: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '700',
    width: 44,
  },
  dynamicIsland: {
    width: 88,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#020306',
    borderWidth: 1,
    borderColor: '#181D2B',
  },
  statusIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    width: 52,
    justifyContent: 'flex-end',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  headerLeft: {
    flex: 1,
  },
  kicker: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    marginTop: 2,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#1A2030',
    borderWidth: 1,
    borderColor: '#2B354E',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.full,
  },
  backBtnText: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '700',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.lg,
    gap: 12,
  },
  pairRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'stretch',
  },
  halfCol: {
    flex: 1,
  },
  fullRow: {
    width: '100%',
  },
  emptyCard: {
    backgroundColor: '#121622',
    borderWidth: 1,
    borderColor: '#1F2638',
    borderRadius: radii.lg,
    padding: spacing.xl,
    alignItems: 'center',
    marginTop: spacing.xl,
    gap: 8,
  },
  emptyTitle: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '700',
    marginTop: 4,
  },
  emptySubtitle: {
    color: '#94A3B8',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  emptyBtn: {
    marginTop: spacing.sm,
    backgroundColor: '#6366F1',
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    borderRadius: radii.full,
  },
  emptyBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  hintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingTop: spacing.xs,
  },
  hintText: {
    color: '#64748B',
    fontSize: 11,
    textAlign: 'center',
  },
  homeIndicatorWrap: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  homeIndicator: {
    width: 110,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#334155',
  },
});
