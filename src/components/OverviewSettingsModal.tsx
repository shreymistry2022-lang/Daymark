import React, { useState } from 'react';
import {
  LayoutAnimation,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import {
  CompletedHabitsBehavior,
  OverviewPreferences,
  usePreferences,
} from '../services/PreferencesContext';
import { useSubscription } from '../services/SubscriptionProvider';
import { canAccessFeature } from '../services/subscriptionEntitlements';
import { radii, spacing } from '../theme/tokens';

interface OverviewSettingsModalProps {
  onClose: () => void;
  onRequirePro: () => void;
}

const COMPLETED_MODE_LABELS: Record<CompletedHabitsBehavior, string> = {
  show_in_place: 'Show in place',
  move_to_bottom: 'Move to bottom',
  hide: 'Hide',
};

const COMPLETED_MODE_ORDER: CompletedHabitsBehavior[] = [
  'show_in_place',
  'move_to_bottom',
  'hide',
];

function ProSectionHeader({
  title,
  isPro,
  mutedColor,
  borderColor,
}: {
  title: string;
  isPro?: boolean;
  mutedColor: string;
  borderColor: string;
}) {
  return (
    <View style={styles.sectionHeaderRow}>
      {isPro ? (
        <View style={[styles.proBadge, { borderColor }]}>
          <Text style={[styles.proBadgeText, { color: mutedColor }]}>PRO</Text>
        </View>
      ) : null}
      <Text style={[styles.sectionTitle, { color: mutedColor }]}>{title}</Text>
    </View>
  );
}

export function OverviewSettingsModal({ onClose, onRequirePro }: OverviewSettingsModalProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { preferences, updatePreferences } = usePreferences();
  const { isPro } = useSubscription();
  const [completedPickerOpen, setCompletedPickerOpen] = useState(false);

  const overview = preferences.overview;
  const hasProAccess = canAccessFeature('dashboard_customization', isPro);

  const updateOverview = (patch: Partial<OverviewPreferences>, requiresPro = false) => {
    if (requiresPro && !hasProAccess) {
      onRequirePro();
      return;
    }
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    updatePreferences({ overview: patch });
  };

  const renderToggleRow = (
    label: string,
    key: keyof OverviewPreferences,
    requiresPro = false,
    isLast = false
  ) => {
    const val = Boolean(overview[key]);
    const locked = requiresPro && !hasProAccess;
    return (
      <Pressable
        key={String(key)}
        onPress={() => updateOverview({ [key]: !val }, requiresPro)}
        style={[
          styles.row,
          !isLast && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
        ]}
      >
        <Text style={[styles.rowLabel, { color: colors.primaryText }]}>{label}</Text>
        <Switch
          value={locked ? false : val}
          onValueChange={(next) => updateOverview({ [key]: next }, requiresPro)}
          trackColor={{ false: colors.secondaryBackground, true: colors.accent }}
          thumbColor="#FFFFFF"
          ios_backgroundColor={colors.secondaryBackground}
        />
      </Pressable>
    );
  };

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.background, paddingTop: Math.max(insets.top, spacing.md) },
      ]}
    >
      {/* Top Bar */}
      <View style={styles.header}>
        <Pressable
          onPress={onClose}
          style={[styles.backBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
          hitSlop={8}
        >
          <Ionicons name="chevron-back" size={20} color={colors.primaryText} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.primaryText }]}>Overview</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, spacing.xl) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Normal Options: DASHBOARD VIEW MODES */}
        <ProSectionHeader
          title="DASHBOARD VIEW MODES"
          mutedColor={colors.secondaryText}
          borderColor={colors.border}
        />
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {renderToggleRow('Show View Mode Bottom Bar', 'showViewModeBottomBar')}
          {renderToggleRow('Swipe Between View Modes', 'swipeBetweenViewModes')}
          {renderToggleRow('Show Category Filter', 'showCategoryFilter')}
          {renderToggleRow('Show Category Names', 'showCategoryNames')}
          {renderToggleRow('Show Completed Habits Filter', 'showCompletedHabitsFilter')}
          {renderToggleRow('Show Search Button', 'showSearchButton')}

          {/* Completed habits mode row */}
          <Pressable
            onPress={() => {
              LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
              setCompletedPickerOpen((prev) => !prev);
            }}
            style={[
              styles.row,
              { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowLabel, { color: colors.primaryText }]}>Completed habits</Text>
              <Text style={[styles.rowSub, { color: colors.secondaryText }]}>
                {COMPLETED_MODE_LABELS[overview.completedHabitsMode]}
              </Text>
            </View>
            <Ionicons
              name={completedPickerOpen ? 'chevron-down' : 'chevron-forward'}
              size={18}
              color={colors.secondaryText}
            />
          </Pressable>

          {completedPickerOpen ? (
            <View
              style={[
                styles.pickerDrawer,
                { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
              ]}
            >
              {COMPLETED_MODE_ORDER.map((mode) => {
                const active = overview.completedHabitsMode === mode;
                return (
                  <Pressable
                    key={mode}
                    onPress={() => {
                      updateOverview({ completedHabitsMode: mode });
                      setCompletedPickerOpen(false);
                    }}
                    style={[
                      styles.modeChip,
                      {
                        backgroundColor: active ? `${colors.accent}24` : colors.secondaryBackground,
                        borderColor: active ? colors.accent : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.modeChipText,
                        { color: active ? colors.accent : colors.primaryText },
                      ]}
                    >
                      {COMPLETED_MODE_LABELS[mode]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {renderToggleRow('Drag To Reorder', 'dragToReorder', false, true)}
        </View>

        {/* PRO: SHOW STREAK COUNT */}
        <ProSectionHeader
          title="SHOW STREAK COUNT"
          isPro
          mutedColor={colors.secondaryText}
          borderColor={colors.border}
        />
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {renderToggleRow('Card view', 'streakCountCardView', true)}
          {renderToggleRow('Compact view', 'streakCountCompactView', true)}
          {renderToggleRow('Month view', 'streakCountMonthView', true, true)}
        </View>

        {/* PRO: DASHBOARD CUSTOMIZATION */}
        <ProSectionHeader
          title="DASHBOARD CUSTOMIZATION"
          isPro
          mutedColor={colors.secondaryText}
          borderColor={colors.border}
        />
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {renderToggleRow('Show Streak Goal', 'showStreakGoal', true)}
          {renderToggleRow('Show Month Labels', 'showMonthLabels', true)}
          {renderToggleRow('Show Day Labels', 'showDayLabels', true)}
          {renderToggleRow('Show Categories', 'showCategories', true, true)}
        </View>

        {/* PRO: COMPACT LIST */}
        <ProSectionHeader
          title="COMPACT LIST"
          isPro
          mutedColor={colors.secondaryText}
          borderColor={colors.border}
        />
        <View style={[styles.card, styles.compactCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.compactLabel, { color: colors.primaryText }]}>Days Shown</Text>

          <View style={[styles.segmentedWrap, { backgroundColor: colors.secondaryBackground, borderColor: colors.border }]}>
            {([
              { id: 'last_days', label: 'Last Days' },
              { id: 'this_week', label: 'This Week' },
            ] as const).map((opt) => {
              const active = overview.compactDaysMode === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => updateOverview({ compactDaysMode: opt.id }, true)}
                  style={[
                    styles.segmentedBtn,
                    active && { backgroundColor: colors.elevatedCard },
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentedText,
                      { color: active ? colors.primaryText : colors.secondaryText },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.daysCountRow}>
            {[1, 2, 3, 4, 5, 6, 7].map((num) => {
              const active = overview.compactDaysCount === num;
              return (
                <Pressable
                  key={num}
                  onPress={() => updateOverview({ compactDaysCount: num }, true)}
                  style={[
                    styles.dayNumBtn,
                    {
                      backgroundColor: active ? colors.accent : colors.secondaryBackground,
                      borderColor: active ? colors.accent : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.dayNumText,
                      { color: active ? '#FFFFFF' : colors.secondaryText },
                    ]}
                  >
                    {num}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.compactLabel, { color: colors.primaryText, marginTop: spacing.sm }]}>
            Habit Names
          </Text>
          <View style={[styles.segmentedWrap, { backgroundColor: colors.secondaryBackground, borderColor: colors.border }]}>
            {([
              { id: false, label: 'Hidden' },
              { id: true, label: 'Shown' },
            ] as const).map((opt) => {
              const active = overview.compactHabitNamesShown === opt.id;
              return (
                <Pressable
                  key={opt.label}
                  onPress={() => updateOverview({ compactHabitNamesShown: opt.id }, true)}
                  style={[
                    styles.segmentedBtn,
                    active && { backgroundColor: colors.elevatedCard },
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentedText,
                      { color: active ? colors.primaryText : colors.secondaryText },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  headerSpacer: { width: 38 },
  scrollContent: {
    paddingHorizontal: spacing.md,
    gap: spacing.xs,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: spacing.md,
    marginBottom: 8,
    marginLeft: 4,
  },
  proBadge: {
    borderWidth: 1,
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  proBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  card: {
    borderRadius: radii.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 13,
    gap: 12,
  },
  rowLabel: {
    fontSize: 15,
    fontWeight: '600',
    flex: 1,
  },
  rowSub: {
    fontSize: 12,
    marginTop: 2,
  },
  pickerDrawer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  modeChip: {
    borderWidth: 1,
    borderRadius: radii.full,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  modeChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  compactCard: {
    padding: 16,
    gap: 10,
  },
  compactLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  segmentedWrap: {
    flexDirection: 'row',
    borderRadius: radii.md,
    borderWidth: 1,
    padding: 3,
    gap: 4,
  },
  segmentedBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: radii.sm,
  },
  segmentedText: {
    fontSize: 13,
    fontWeight: '600',
  },
  daysCountRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 2,
  },
  dayNumBtn: {
    flex: 1,
    height: 38,
    borderRadius: radii.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayNumText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
