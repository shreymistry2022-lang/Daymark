import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { useHabits } from '../services/HabitContext';
import { radii, spacing } from '../theme/tokens';
import {
  HOME_WIDGET_COLORS,
  HomeWidgetConfig,
  HomeWidgetSize,
  HomeWidgetType,
  WIDGET_CATALOG,
  WidgetCatalogEntry,
  loadHomeWidgets,
  saveHomeWidgets,
} from '../services/homeWidgetsStorage';
import { LiveHomeWidgetCard } from './HomeWidgetCards';
import { HomeScreenPreviewModal } from './HomeScreenPreviewModal';

interface WidgetSettingsModalProps {
  visible: boolean;
  onClose: () => void;
}

function sizeLabel(size: HomeWidgetSize): string {
  return size.replace('x', '×');
}

function createWidgetId(type: HomeWidgetType): string {
  return `widget_${type}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

const WIDGET_ICONS: Record<HomeWidgetType, keyof typeof Ionicons.glyphMap> = {
  small_habit: 'flash-outline',
  weekly_progress: 'bar-chart-outline',
  medium_habit: 'water-outline',
  monthly_progress: 'calendar-outline',
  compact_list: 'list-outline',
  daymark_today: 'checkbox-outline',
};

export function WidgetSettingsModal({ visible, onClose }: WidgetSettingsModalProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { habits, todayDateStr, toggleHabit, setWidgetHabitId } = useHabits();

  const [widgets, setWidgets] = useState<HomeWidgetConfig[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [previewVisible, setPreviewVisible] = useState(false);

  const catalogByType = useMemo(() => {
    const map: Record<string, WidgetCatalogEntry> = {};
    for (const entry of WIDGET_CATALOG) {
      map[entry.type] = entry;
    }
    return map;
  }, []);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    loadHomeWidgets(habits).then((loadedWidgets) => {
      if (!active) return;
      setWidgets(loadedWidgets);
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [visible, habits]);

  const persistWidgets = useCallback(
    (next: HomeWidgetConfig[]) => {
      setWidgets(next);
      void saveHomeWidgets(next);

      const firstSmall = next.find((w) => w.type === 'small_habit');
      if (firstSmall) {
        void setWidgetHabitId('small', firstSmall.habitId ?? null);
      }
      const firstMedium = next.find((w) => w.type === 'medium_habit');
      if (firstMedium) {
        void setWidgetHabitId('medium', firstMedium.habitId ?? null);
      }
    },
    [setWidgetHabitId]
  );

  const handleMove = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= widgets.length) return;
    const next = [...widgets];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    persistWidgets(next);
  };

  const handleRemove = (id: string) => {
    const next = widgets.filter((w) => w.id !== id);
    if (expandedId === id) setExpandedId(null);
    persistWidgets(next);
  };

  const handleUpdateWidget = (id: string, patch: Partial<HomeWidgetConfig>) => {
    const next = widgets.map((w) => (w.id === id ? { ...w, ...patch } : w));
    persistWidgets(next);
  };

  const handleToggleMultiHabit = (widget: HomeWidgetConfig, habitId: string) => {
    const current = widget.habitIds ?? [];
    const exists = current.includes(habitId);
    const updated = exists
      ? current.filter((id) => id !== habitId)
      : [...current, habitId];
    handleUpdateWidget(widget.id, { habitIds: updated });
  };

  const getUsedSingleHabits = (type: WidgetCatalogEntry['type'], excludeId?: string) => {
    return new Set(
      widgets
        .filter((w) => w.type === type && w.id !== excludeId && w.habitId)
        .map((w) => w.habitId as string)
    );
  };

  const canAddCatalogEntry = (entry: WidgetCatalogEntry): { allowed: boolean; reason?: string } => {
    if (!entry.allowMultiple) {
      const exists = widgets.some((w) => w.type === entry.type);
      if (exists) return { allowed: false, reason: 'Added' };
      return { allowed: true };
    }

    if (entry.selectionMode === 'single' && habits.length > 0) {
      const used = getUsedSingleHabits(entry.type);
      const hasUnused = habits.some((h) => !used.has(h.id));
      if (!hasUnused) return { allowed: false, reason: 'All Habits Added' };
    }
    return { allowed: true };
  };

  const handleAddWidget = (entry: WidgetCatalogEntry) => {
    const check = canAddCatalogEntry(entry);
    if (!check.allowed) return;

    const newId = createWidgetId(entry.type);
    let habitId: string | null | undefined;
    let habitIds: string[] | undefined;

    if (entry.selectionMode === 'single') {
      const used = getUsedSingleHabits(entry.type);
      const available = habits.find((h) => !used.has(h.id)) ?? habits[0];
      habitId = available?.id ?? null;
    } else if (entry.selectionMode === 'multi') {
      const limit = entry.type === 'compact_list' ? 3 : 6;
      habitIds = habits.slice(0, limit).map((h) => h.id);
    }

    const created: HomeWidgetConfig = {
      id: newId,
      type: entry.type,
      size: entry.defaultSize,
      accentColor: entry.defaultAccent,
      ...(habitId !== undefined ? { habitId } : {}),
      ...(habitIds !== undefined ? { habitIds } : {}),
    };

    const next = [...widgets, created];
    persistWidgets(next);
    setExpandedId(newId);
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View
        style={[
          styles.container,
          { backgroundColor: colors.background, paddingTop: Math.max(insets.top, spacing.md) },
        ]}
      >
        {/* Header */}
        <View style={styles.header}>
          <Pressable
            onPress={onClose}
            style={[styles.iconBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
            hitSlop={8}
          >
            <Ionicons name="close" size={20} color={colors.primaryText} />
          </Pressable>

          <View style={styles.headerCenter}>
            <Text style={[styles.title, { color: colors.primaryText }]}>Home Widgets</Text>
            <Text style={[styles.subtitle, { color: colors.mutedText }]}>
              {widgets.length} active widget{widgets.length === 1 ? '' : 's'}
            </Text>
          </View>

          <Pressable
            onPress={() => setPreviewVisible(true)}
            style={({ pressed }) => [
              styles.previewBtn,
              {
                backgroundColor: colors.accent,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <Ionicons name="phone-portrait-outline" size={15} color="#FFFFFF" />
            <Text style={styles.previewBtnText}>Preview Home</Text>
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, spacing.xl) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Preview Banner */}
          <Pressable
            onPress={() => setPreviewVisible(true)}
            style={({ pressed }) => [
              styles.bannerCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                opacity: pressed ? 0.9 : 1,
              },
            ]}
          >
            <View style={[styles.bannerIcon, { backgroundColor: `${colors.accent}22` }]}>
              <Ionicons name="sparkles" size={18} color={colors.accent} />
            </View>
            <View style={styles.bannerTextWrap}>
              <Text style={[styles.bannerTitle, { color: colors.primaryText }]}>
                Simulated Home Screen Preview
              </Text>
              <Text style={[styles.bannerSub, { color: colors.secondaryText }]}>
                See all {widgets.length} configured widgets in a live interactive smartphone frame.
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.mutedText} />
          </Pressable>

          {/* Active Widgets Section */}
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>
              ACTIVE WIDGETS ({widgets.length})
            </Text>
            <Text style={[styles.sectionHint, { color: colors.mutedText }]}>
              Tap habits to test live sync
            </Text>
          </View>

          {!loaded ? (
            <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.emptyText, { color: colors.secondaryText }]}>Loading widgets…</Text>
            </View>
          ) : widgets.length === 0 ? (
            <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Ionicons name="grid-outline" size={28} color={colors.mutedText} />
              <Text style={[styles.emptyTitle, { color: colors.primaryText }]}>No Active Widgets</Text>
              <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
                Add any widget from the catalog below to customize your Home Screen layout.
              </Text>
            </View>
          ) : (
            widgets.map((widget, index) => {
              const entry = catalogByType[widget.type];
              const isExpanded = expandedId === widget.id;
              const usedByOthers =
                entry?.selectionMode === 'single'
                  ? getUsedSingleHabits(widget.type, widget.id)
                  : new Set<string>();

              return (
                <View
                  key={widget.id}
                  style={[
                    styles.activeWidgetWrap,
                    { backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                >
                  {/* Toolbar */}
                  <View style={styles.widgetToolbar}>
                    <View style={styles.widgetMeta}>
                      <View style={[styles.dot, { backgroundColor: widget.accentColor }]} />
                      <Text style={[styles.widgetLabel, { color: colors.primaryText }]}>
                        {entry?.title ?? widget.type}
                      </Text>
                      <View style={[styles.sizeBadge, { backgroundColor: colors.background, borderColor: colors.border }]}>
                        <Text style={[styles.sizeBadgeText, { color: colors.secondaryText }]}>
                          {sizeLabel(widget.size)}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.toolbarActions}>
                      <Pressable
                        onPress={() => handleMove(index, -1)}
                        disabled={index === 0}
                        style={[styles.smallIconBtn, { opacity: index === 0 ? 0.3 : 1 }]}
                        hitSlop={6}
                      >
                        <Ionicons name="arrow-up" size={16} color={colors.secondaryText} />
                      </Pressable>
                      <Pressable
                        onPress={() => handleMove(index, 1)}
                        disabled={index === widgets.length - 1}
                        style={[styles.smallIconBtn, { opacity: index === widgets.length - 1 ? 0.3 : 1 }]}
                        hitSlop={6}
                      >
                        <Ionicons name="arrow-down" size={16} color={colors.secondaryText} />
                      </Pressable>
                      <Pressable
                        onPress={() => setExpandedId(isExpanded ? null : widget.id)}
                        style={[
                          styles.customizeBtn,
                          {
                            backgroundColor: isExpanded ? `${colors.accent}22` : colors.background,
                            borderColor: isExpanded ? colors.accent : colors.border,
                          },
                        ]}
                      >
                        <Ionicons
                          name="options-outline"
                          size={14}
                          color={isExpanded ? colors.accent : colors.primaryText}
                        />
                        <Text
                          style={[
                            styles.customizeBtnText,
                            { color: isExpanded ? colors.accent : colors.primaryText },
                          ]}
                        >
                          {isExpanded ? 'Done' : 'Customize'}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => handleRemove(widget.id)}
                        style={styles.smallIconBtn}
                        hitSlop={6}
                      >
                        <Ionicons name="trash-outline" size={16} color="#EF4444" />
                      </Pressable>
                    </View>
                  </View>

                  {/* Live Widget Card */}
                  <View style={styles.livePreviewBox}>
                    <LiveHomeWidgetCard
                      config={widget}
                      habits={habits}
                      todayDateStr={todayDateStr}
                      onToggleHabit={(id) => toggleHabit(id, todayDateStr)}
                    />
                  </View>

                  {/* Customization Drawer */}
                  {isExpanded && entry ? (
                    <View style={[styles.drawer, { borderTopColor: colors.border }]}>
                      {/* Size Picker */}
                      {entry.supportedSizes.length > 1 ? (
                        <View style={styles.drawerBlock}>
                          <Text style={[styles.drawerLabel, { color: colors.secondaryText }]}>
                            Widget Size
                          </Text>
                          <View style={styles.chipRow}>
                            {entry.supportedSizes.map((sz) => {
                              const active = widget.size === sz;
                              return (
                                <Pressable
                                  key={sz}
                                  onPress={() => handleUpdateWidget(widget.id, { size: sz })}
                                  style={[
                                    styles.sizeChip,
                                    {
                                      backgroundColor: active ? `${colors.accent}24` : colors.background,
                                      borderColor: active ? colors.accent : colors.border,
                                    },
                                  ]}
                                >
                                  <Text
                                    style={[
                                      styles.sizeChipText,
                                      { color: active ? colors.accent : colors.primaryText },
                                    ]}
                                  >
                                    {sizeLabel(sz)}
                                  </Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>
                      ) : null}

                      {/* Accent Color Picker */}
                      <View style={styles.drawerBlock}>
                        <Text style={[styles.drawerLabel, { color: colors.secondaryText }]}>
                          Accent Color
                        </Text>
                        <View style={styles.colorRow}>
                          {HOME_WIDGET_COLORS.map((hex) => {
                            const selected = widget.accentColor.toLowerCase() === hex.toLowerCase();
                            return (
                              <Pressable
                                key={hex}
                                onPress={() => handleUpdateWidget(widget.id, { accentColor: hex })}
                                style={[
                                  styles.colorSwatch,
                                  {
                                    backgroundColor: hex,
                                    borderColor: selected ? '#FFFFFF' : 'transparent',
                                    borderWidth: selected ? 2.5 : 0,
                                  },
                                ]}
                              >
                                {selected ? (
                                  <Ionicons name="checkmark" size={14} color="#090D16" />
                                ) : null}
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>

                      {/* Habit Selector */}
                      {entry.selectionMode === 'single' ? (
                        <View style={styles.drawerBlock}>
                          <Text style={[styles.drawerLabel, { color: colors.secondaryText }]}>
                            Select Habit
                          </Text>
                          {habits.length === 0 ? (
                            <Text style={[styles.emptyText, { color: colors.mutedText }]}>
                              Create a habit first to bind it to this widget.
                            </Text>
                          ) : (
                            <View style={styles.chipRow}>
                              {habits.map((h) => {
                                const selected = widget.habitId === h.id;
                                const takenElsewhere = usedByOthers.has(h.id);
                                return (
                                  <Pressable
                                    key={h.id}
                                    disabled={takenElsewhere}
                                    onPress={() => handleUpdateWidget(widget.id, { habitId: h.id })}
                                    style={[
                                      styles.habitChip,
                                      {
                                        backgroundColor: selected ? `${widget.accentColor}24` : colors.background,
                                        borderColor: selected ? widget.accentColor : colors.border,
                                        opacity: takenElsewhere ? 0.4 : 1,
                                      },
                                    ]}
                                  >
                                    <View
                                      style={[styles.habitDot, { backgroundColor: h.color }]}
                                    />
                                    <Text
                                      style={[
                                        styles.habitChipText,
                                        { color: selected ? colors.primaryText : colors.secondaryText },
                                      ]}
                                      numberOfLines={1}
                                    >
                                      {h.name}
                                    </Text>
                                  </Pressable>
                                );
                              })}
                            </View>
                          )}
                        </View>
                      ) : null}

                      {entry.selectionMode === 'multi' ? (
                        <View style={styles.drawerBlock}>
                          <Text style={[styles.drawerLabel, { color: colors.secondaryText }]}>
                            Included Habits ({(widget.habitIds ?? []).length} selected)
                          </Text>
                          {habits.length === 0 ? (
                            <Text style={[styles.emptyText, { color: colors.mutedText }]}>
                              Create habits to include them in this widget.
                            </Text>
                          ) : (
                            <View style={styles.chipRow}>
                              {habits.map((h) => {
                                const selected = (widget.habitIds ?? []).includes(h.id);
                                return (
                                  <Pressable
                                    key={h.id}
                                    onPress={() => handleToggleMultiHabit(widget, h.id)}
                                    style={[
                                      styles.habitChip,
                                      {
                                        backgroundColor: selected ? `${h.color}24` : colors.background,
                                        borderColor: selected ? h.color : colors.border,
                                      },
                                    ]}
                                  >
                                    <Ionicons
                                      name={selected ? 'checkbox' : 'square-outline'}
                                      size={14}
                                      color={selected ? h.color : colors.mutedText}
                                    />
                                    <Text
                                      style={[
                                        styles.habitChipText,
                                        { color: selected ? colors.primaryText : colors.secondaryText },
                                      ]}
                                      numberOfLines={1}
                                    >
                                      {h.name}
                                    </Text>
                                  </Pressable>
                                );
                              })}
                            </View>
                          )}
                        </View>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              );
            })
          )}

          {/* Add Widget Catalog */}
          <View style={[styles.sectionHeader, { marginTop: spacing.lg }]}>
            <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>
              ADD WIDGET (6 STYLES)
            </Text>
          </View>

          <View style={styles.catalogList}>
            {WIDGET_CATALOG.map((entry) => {
              const check = canAddCatalogEntry(entry);
              return (
                <View
                  key={entry.type}
                  style={[
                    styles.catalogCard,
                    { backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                >
                  <View style={styles.catalogTop}>
                    <View
                      style={[
                        styles.catalogIcon,
                        { backgroundColor: `${entry.defaultAccent}22` },
                      ]}
                    >
                      <Ionicons
                        name={WIDGET_ICONS[entry.type]}
                        size={18}
                        color={entry.defaultAccent}
                      />
                    </View>
                    <View style={styles.catalogInfo}>
                      <View style={styles.catalogTitleRow}>
                        <Text style={[styles.catalogTitle, { color: colors.primaryText }]}>
                          {entry.title}
                        </Text>
                        <Text style={[styles.catalogSizes, { color: colors.mutedText }]}>
                          {entry.supportedSizes.map(sizeLabel).join(' / ')}
                        </Text>
                      </View>
                      <Text style={[styles.catalogDesc, { color: colors.secondaryText }]}>
                        {entry.subtitle}
                      </Text>
                    </View>
                  </View>

                  <Pressable
                    disabled={!check.allowed}
                    onPress={() => handleAddWidget(entry)}
                    style={({ pressed }) => [
                      styles.addBtn,
                      {
                        backgroundColor: check.allowed ? `${entry.defaultAccent}22` : colors.background,
                        borderColor: check.allowed ? entry.defaultAccent : colors.border,
                        opacity: !check.allowed ? 0.55 : pressed ? 0.8 : 1,
                      },
                    ]}
                  >
                    <Ionicons
                      name={check.allowed ? 'add-circle-outline' : 'checkmark-circle-outline'}
                      size={16}
                      color={check.allowed ? entry.defaultAccent : colors.mutedText}
                    />
                    <Text
                      style={[
                        styles.addBtnText,
                        { color: check.allowed ? entry.defaultAccent : colors.mutedText },
                      ]}
                    >
                      {check.allowed ? 'Add Widget' : check.reason}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>

          {/* Native Widget Hint */}
          <View style={[styles.tipBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Ionicons name="information-circle-outline" size={18} color={colors.secondaryText} />
            <Text style={[styles.tipText, { color: colors.secondaryText }]}>
              {Platform.OS === 'android'
                ? 'On Android, you can also long-press your home screen → Widgets → Daymark to pin native Small & Medium widgets synced with your top habits.'
                : Platform.OS === 'ios'
                  ? 'On iOS, long-press your home screen → + → Daymark to pin native widgets synced with your habits.'
                  : 'Use Preview Home above to interact with your configured Daymark widgets in a live smartphone frame.'}
            </Text>
          </View>
        </ScrollView>

        <HomeScreenPreviewModal
          visible={previewVisible}
          widgets={widgets}
          onClose={() => setPreviewVisible(false)}
        />
      </View>
    </Modal>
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
    gap: spacing.sm,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: radii.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    paddingLeft: 4,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 12,
    marginTop: 1,
  },
  previewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: radii.full,
  },
  previewBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  scrollContent: {
    paddingHorizontal: spacing.md,
    gap: spacing.md,
  },
  bannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    gap: spacing.sm,
  },
  bannerIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerTextWrap: {
    flex: 1,
  },
  bannerTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  bannerSub: {
    fontSize: 12,
    marginTop: 2,
    lineHeight: 17,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  sectionHint: {
    fontSize: 11,
  },
  emptyCard: {
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: spacing.lg,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  emptyText: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  activeWidgetWrap: {
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: spacing.sm,
    gap: spacing.sm,
  },
  widgetToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    gap: 8,
  },
  widgetMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  widgetLabel: {
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 1,
  },
  sizeBadge: {
    borderWidth: 1,
    borderRadius: radii.full,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  sizeBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  toolbarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  smallIconBtn: {
    padding: 5,
  },
  customizeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: radii.full,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  customizeBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  livePreviewBox: {
    width: '100%',
  },
  drawer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.sm,
    paddingHorizontal: 4,
    gap: spacing.sm,
  },
  drawerBlock: {
    gap: 6,
  },
  drawerLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  sizeChip: {
    borderWidth: 1,
    borderRadius: radii.full,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  sizeChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  colorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  colorSwatch: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  habitChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: radii.full,
    paddingHorizontal: 10,
    paddingVertical: 6,
    maxWidth: '48%',
  },
  habitDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  habitChipText: {
    fontSize: 12,
    fontWeight: '600',
    flexShrink: 1,
  },
  catalogList: {
    gap: spacing.sm,
  },
  catalogCard: {
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.sm,
  },
  catalogTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  catalogIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catalogInfo: {
    flex: 1,
    gap: 2,
  },
  catalogTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  catalogTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  catalogSizes: {
    fontSize: 11,
    fontWeight: '600',
  },
  catalogDesc: {
    fontSize: 12,
    lineHeight: 17,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: radii.full,
    paddingVertical: 8,
  },
  addBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  tipBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: spacing.md,
    marginTop: spacing.xs,
  },
  tipText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
});
