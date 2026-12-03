// src/components/WidgetSettingsModal.tsx
import React, { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { useHabits } from '../services/HabitContext';
import { radii, spacing } from '../theme/tokens';

interface WidgetSettingsModalProps {
  visible: boolean;
  onClose: () => void;
}

export const WidgetSettingsModal = ({ visible, onClose }: WidgetSettingsModalProps) => {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { habits, widgetHabitIds, setWidgetHabitId } = useHabits();
  const [activeSlot, setActiveSlot] = useState<'small' | 'medium'>('small');

  const selectedId = activeSlot === 'small' ? widgetHabitIds.small : widgetHabitIds.medium;
  const effectiveSelectedId =
    habits.find(h => h.id === selectedId)?.id ?? habits[0]?.id ?? null;

  const smallHabit = habits.find(h => h.id === widgetHabitIds.small) ?? habits[0];
  const mediumHabit = habits.find(h => h.id === widgetHabitIds.medium) ?? habits[0];

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Close Widgets"
            onPress={onClose}
            style={[styles.circleBackBtn, { backgroundColor: colors.secondaryBackground, borderColor: colors.border }]}
            activeOpacity={0.75}
          >
            <Ionicons name="chevron-back" size={20} color={colors.primaryText} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.primaryText }]}>Home Screen Widgets</Text>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={[styles.sectionLabel, { color: colors.secondaryText }]}>SINGLE-HABIT WIDGETS</Text>
          <View style={styles.slotTabs}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setActiveSlot('small')}
              style={[
                styles.slotTab,
                {
                  backgroundColor: activeSlot === 'small' ? `${colors.accent}20` : colors.card,
                  borderColor: activeSlot === 'small' ? colors.accent : colors.border,
                },
              ]}
            >
              <Text style={[styles.slotTitle, { color: colors.primaryText }]}>Small Widget (2×1)</Text>
              <Text style={[styles.slotSub, { color: colors.secondaryText }]} numberOfLines={1}>
                {smallHabit?.name ?? 'No habit'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setActiveSlot('medium')}
              style={[
                styles.slotTab,
                {
                  backgroundColor: activeSlot === 'medium' ? `${colors.accent}20` : colors.card,
                  borderColor: activeSlot === 'medium' ? colors.accent : colors.border,
                },
              ]}
            >
              <Text style={[styles.slotTitle, { color: colors.primaryText }]}>Medium Widget (4×1)</Text>
              <Text style={[styles.slotSub, { color: colors.secondaryText }]} numberOfLines={1}>
                {mediumHabit?.name ?? 'No habit'}
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={[styles.helperText, { color: colors.secondaryText }]}>
            Choose which habit appears on your {activeSlot === 'small' ? 'Small (2×1)' : 'Medium (4×1)'} widget:
          </Text>

          <View style={[styles.habitListCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {habits.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
                  Add a habit first to display it on a widget.
                </Text>
              </View>
            ) : (
              habits.map((habit, index) => {
                const isSelected = habit.id === effectiveSelectedId;
                return (
                  <TouchableOpacity
                    key={habit.id}
                    activeOpacity={0.75}
                    onPress={() => setWidgetHabitId(activeSlot, habit.id)}
                    style={[
                      styles.habitRow,
                      index < habits.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border },
                    ]}
                  >
                    <View style={[styles.habitIconBox, { backgroundColor: `${habit.color}22` }]}>
                      <Ionicons name={habit.icon} size={18} color={habit.color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.habitName, { color: colors.primaryText }]} numberOfLines={1}>
                        {habit.name}
                      </Text>
                      <Text style={[styles.habitMeta, { color: colors.secondaryText }]} numberOfLines={1}>
                        {habit.targetFrequency} · {habit.streak}d streak
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.checkCircle,
                        {
                          borderColor: isSelected ? habit.color : colors.border,
                          backgroundColor: isSelected ? habit.color : 'transparent',
                        },
                      ]}
                    >
                      {isSelected && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </View>

          <Text style={[styles.sectionLabel, { color: colors.secondaryText, marginTop: spacing.xl }]}>
            PROGRESS & MULTI-HABIT WIDGETS
          </Text>
          <View style={[styles.habitListCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {[
              {
                name: 'Weekly Progress (4×1)',
                desc: 'Last 7 days completion bars & overall weekly %',
                icon: 'bar-chart-outline' as const,
                color: '#10B981',
              },
              {
                name: 'Monthly Progress (4×2)',
                desc: 'Full month calendar heatmap shaded by daily progress',
                icon: 'calendar-outline' as const,
                color: '#7C83FF',
              },
              {
                name: 'Compact Habit List (4×1)',
                desc: '12-day grid across your top 3 habits',
                icon: 'grid-outline' as const,
                color: '#38BDF8',
              },
              {
                name: 'Daymark Today (4×2)',
                desc: 'Today’s completed count & up to 3 scheduled habits',
                icon: 'today-outline' as const,
                color: '#F59E0B',
              },
            ].map((item, idx, arr) => (
              <View
                key={item.name}
                style={[
                  styles.habitRow,
                  idx < arr.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border },
                ]}
              >
                <View style={[styles.habitIconBox, { backgroundColor: `${item.color}22` }]}>
                  <Ionicons name={item.icon} size={18} color={item.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.habitName, { color: colors.primaryText }]}>{item.name}</Text>
                  <Text style={[styles.habitMeta, { color: colors.secondaryText }]}>{item.desc}</Text>
                </View>
              </View>
            ))}
          </View>

          <Text style={[styles.footerNote, { color: colors.mutedText }]}>
            Long-press your home screen, tap Widgets → Daymark, and place any widget. Changes here update your home screen automatically.
          </Text>
        </ScrollView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  circleBackBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '700' },
  headerSpacer: { width: 38 },
  scrollContent: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
    marginBottom: spacing.sm,
  },
  slotTabs: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  slotTab: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: radii.lg,
    padding: spacing.md,
  },
  slotTitle: { fontSize: 13, fontWeight: '700', marginBottom: 2 },
  slotSub: { fontSize: 12 },
  helperText: { fontSize: 13, marginBottom: spacing.sm },
  habitListCard: {
    borderWidth: 1,
    borderRadius: radii.lg,
    overflow: 'hidden',
  },
  habitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: 13,
    gap: spacing.md,
  },
  habitIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  habitName: { fontSize: 15, fontWeight: '600' },
  habitMeta: { fontSize: 12, marginTop: 1 },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBox: { padding: spacing.lg, alignItems: 'center' },
  emptyText: { fontSize: 13 },
  footerNote: { fontSize: 12, lineHeight: 18, marginTop: spacing.md, textAlign: 'center' },
});
