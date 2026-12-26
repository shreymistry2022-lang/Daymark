import React, { useMemo, useState } from 'react';
import {
  Animated,
  Easing,
  LayoutAnimation,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { useHabits } from '../services/HabitContext';
import { useChallenges } from '../services/ChallengesContext';
import { useSubscription } from '../services/SubscriptionProvider';
import {
  CHALLENGE_CATALOG,
  FORTUNE_QUOTES,
  SECRET_BADGES,
  SOUND_PACKS,
  getWeeklyRoastLabel,
} from '../domain/challengesEngine';
import { addLocalDays, getHabitDayStatus, isTrackableOnDate, parseLocalDate } from '../domain/habitEngine';
import { radii, spacing } from '../theme/tokens';

interface ChallengesModalProps {
  onClose: () => void;
  onRequirePro: () => void;
}

export function ChallengesModal({ onClose, onRequirePro }: ChallengesModalProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { habits, todayDateStr } = useHabits();
  const { isPro } = useSubscription();
  const {
    xp,
    shields,
    activeChallenges,
    unlockedBadges,
    dailySpinDate,
    dailyQuestDone,
    currentMysteryQuest,
    soundPack,
    joinChallenge,
    leaveChallenge,
    checkInChallenge,
    spinMysteryQuest,
    completeMysteryQuest,
    setSoundPack,
  } = useChallenges();

  const [spinAnim] = useState(() => new Animated.Value(0));
  const [spinning, setSpinning] = useState(false);
  const [fortuneText, setFortuneText] = useState<string | null>(null);

  const dateReference = useMemo(() => parseLocalDate(todayDateStr) ?? new Date(), [todayDateStr]);

  // Ghost Mode: This Week (last 7 days) vs Last Week (7 days before that)
  const ghostStats = useMemo(() => {
    let thisWeekDone = 0;
    let thisWeekScheduled = 0;
    let lastWeekDone = 0;
    for (let i = 0; i < 7; i++) {
      const thisDay = addLocalDays(todayDateStr, -i);
      const prevDay = addLocalDays(todayDateStr, -(i + 7));
      for (const h of habits) {
        if (isTrackableOnDate(h, thisDay, dateReference)) {
          thisWeekScheduled += 1;
          if (getHabitDayStatus(h, thisDay, dateReference) === 'completed') thisWeekDone += 1;
        }
        if (isTrackableOnDate(h, prevDay, dateReference)) {
          if (getHabitDayStatus(h, prevDay, dateReference) === 'completed') lastWeekDone += 1;
        }
      }
    }
    const rate = thisWeekScheduled > 0 ? Math.round((thisWeekDone / thisWeekScheduled) * 100) : 0;
    return { thisWeekDone, lastWeekDone, rate };
  }, [habits, todayDateStr, dateReference]);

  const roast = useMemo(() => getWeeklyRoastLabel(ghostStats.rate), [ghostStats.rate]);

  const handleSpin = () => {
    if (spinning) return;
    setSpinning(true);
    spinAnim.setValue(0);
    Animated.timing(spinAnim, {
      toValue: 1,
      duration: 650,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      spinMysteryQuest(todayDateStr);
      setSpinning(false);
    });
  };

  const handleShareRoast = async () => {
    try {
      await Share.share({
        message: `Daymark Weekly Vibe: ${roast.emoji} ${roast.title} — ${roast.subtitle} (${xp} XP, ${shields} Streak Shields 🛡️)`,
      });
    } catch {
      // Ignore share cancellation
    }
  };

  const handleFortune = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    const next = FORTUNE_QUOTES[Math.floor(Math.random() * FORTUNE_QUOTES.length)];
    setFortuneText(next);
  };

  const hasSpunToday = dailySpinDate === todayDateStr && Boolean(currentMysteryQuest);
  const spinDeg = spinAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '720deg'] });

  return (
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
          style={[styles.backBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
          hitSlop={8}
        >
          <Ionicons name="chevron-back" size={20} color={colors.primaryText} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.primaryText }]}>Challenges & Play</Text>
        <View style={styles.statsPills}>
          <View style={[styles.miniPill, { backgroundColor: `${colors.accent}20` }]}>
            <Text style={[styles.miniPillText, { color: colors.accent }]}>⚡ {xp}</Text>
          </View>
          <View style={[styles.miniPill, { backgroundColor: '#10B98122' }]}>
            <Text style={[styles.miniPillText, { color: '#10B981' }]}>🛡️ {shields}</Text>
          </View>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, spacing.xl) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Mystery Spin / Habit Roulette */}
        <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>
          MYSTERY SPIN · HABIT ROULETTE
        </Text>
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.spinTop}>
            <Animated.View
              style={[
                styles.spinWheel,
                { backgroundColor: `${colors.accent}22`, transform: [{ rotate: spinDeg }] },
              ]}
            >
              <Text style={{ fontSize: 24 }}>{currentMysteryQuest?.emoji ?? '🎰'}</Text>
            </Animated.View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: colors.primaryText }]}>
                {hasSpunToday && currentMysteryQuest
                  ? currentMysteryQuest.title
                  : 'Spin for a 1-day bonus quest!'}
              </Text>
              <Text style={[styles.cardSub, { color: colors.secondaryText }]}>
                {hasSpunToday && currentMysteryQuest
                  ? dailyQuestDone
                    ? `Completed! +${currentMysteryQuest.xp} XP earned`
                    : `Reward: +${currentMysteryQuest.xp} XP & Roulette Badge`
                  : 'Random fun micro-challenge to keep momentum high.'}
              </Text>
            </View>
          </View>

          <View style={styles.spinActions}>
            {!hasSpunToday ? (
              <Pressable
                onPress={handleSpin}
                style={[styles.primaryBtn, { backgroundColor: colors.accent }]}
              >
                <Text style={styles.primaryBtnText}>
                  {spinning ? 'Spinning…' : '🎰 Spin Today’s Quest'}
                </Text>
              </Pressable>
            ) : !dailyQuestDone ? (
              <Pressable
                onPress={() => {
                  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                  completeMysteryQuest(todayDateStr);
                }}
                style={[styles.primaryBtn, { backgroundColor: '#10B981' }]}
              >
                <Text style={styles.primaryBtnText}>✓ Claim +{currentMysteryQuest?.xp ?? 25} XP</Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={handleFortune}
                style={[styles.secondaryBtn, { borderColor: colors.border, backgroundColor: colors.secondaryBackground }]}
              >
                <Text style={[styles.secondaryBtnText, { color: colors.primaryText }]}>
                  🥠 Open Fortune Cookie
                </Text>
              </Pressable>
            )}
          </View>

          {fortuneText ? (
            <Text style={[styles.fortuneBox, { color: colors.accent, backgroundColor: `${colors.accent}15` }]}>
              {fortuneText}
            </Text>
          ) : null}
        </View>

        {/* Ghost Mode + Weekly Roast Card */}
        <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>
          GHOST MODE · WEEKLY HYPE CARD
        </Text>
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.ghostRow}>
            <View style={[styles.ghostBox, { backgroundColor: colors.secondaryBackground }]}>
              <Text style={[styles.ghostLabel, { color: colors.secondaryText }]}>LAST WEEK YOU</Text>
              <Text style={[styles.ghostVal, { color: colors.primaryText }]}>
                👻 {ghostStats.lastWeekDone}
              </Text>
            </View>
            <View style={[styles.ghostBox, { backgroundColor: colors.secondaryBackground }]}>
              <Text style={[styles.ghostLabel, { color: colors.secondaryText }]}>THIS WEEK YOU</Text>
              <Text style={[styles.ghostVal, { color: colors.accent }]}>
                ⚡ {ghostStats.thisWeekDone}
              </Text>
            </View>
          </View>

          <View style={[styles.roastBanner, { backgroundColor: colors.secondaryBackground }]}>
            <Text style={{ fontSize: 26 }}>{roast.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: colors.primaryText }]}>{roast.title}</Text>
              <Text style={[styles.cardSub, { color: colors.secondaryText }]}>{roast.subtitle}</Text>
            </View>
            <Pressable
              onPress={() => void handleShareRoast()}
              style={[styles.shareChip, { backgroundColor: `${colors.accent}24` }]}
            >
              <Ionicons name="share-outline" size={14} color={colors.accent} />
              <Text style={[styles.shareChipText, { color: colors.accent }]}>Share</Text>
            </Pressable>
          </View>
        </View>

        {/* Timed Challenges & Boss Fights */}
        <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>
          CHALLENGES & BOSS FIGHTS
        </Text>
        {CHALLENGE_CATALOG.map((item) => {
          const active = activeChallenges.find((c) => c.id === item.id);
          const doneCount = active?.completedDays.length ?? 0;
          const checkedToday = active?.completedDays.includes(todayDateStr) ?? false;
          const progressPct = Math.min(100, Math.round((doneCount / item.durationDays) * 100));
          const bossHpPct = Math.max(0, 100 - progressPct);

          return (
            <View
              key={item.id}
              style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
            >
              <View style={styles.challengeHeader}>
                <View style={[styles.emojiBox, { backgroundColor: `${item.accentColor}22` }]}>
                  <Text style={{ fontSize: 20 }}>{item.emoji}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.titleRow}>
                    <Text style={[styles.cardTitle, { color: colors.primaryText }]} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <View style={[styles.tagPill, { backgroundColor: `${item.accentColor}22` }]}>
                      <Text style={[styles.tagText, { color: item.accentColor }]}>{item.tag}</Text>
                    </View>
                  </View>
                  <Text style={[styles.cardSub, { color: colors.secondaryText }]}>
                    {item.subtitle}
                  </Text>
                </View>
              </View>

              {active ? (
                <View style={{ gap: 8 }}>
                  <View style={styles.progressMeta}>
                    <Text style={[styles.progressText, { color: colors.secondaryText }]}>
                      {item.isBoss
                        ? `${item.bossName ?? 'Boss'} HP: ${bossHpPct}%`
                        : `${doneCount}/${item.durationDays} days completed`}
                    </Text>
                    <Text style={[styles.progressText, { color: item.accentColor }]}>
                      {progressPct}%
                    </Text>
                  </View>
                  <View style={[styles.progressTrack, { backgroundColor: colors.secondaryBackground }]}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${item.isBoss ? bossHpPct : progressPct}%`,
                          backgroundColor: item.accentColor,
                        },
                      ]}
                    />
                  </View>
                  <View style={styles.challengeBtns}>
                    <Pressable
                      disabled={checkedToday}
                      onPress={() => {
                        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                        checkInChallenge(item.id, todayDateStr);
                      }}
                      style={[
                        styles.primaryBtn,
                        {
                          flex: 1,
                          backgroundColor: checkedToday ? colors.secondaryBackground : item.accentColor,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.primaryBtnText,
                          checkedToday && { color: colors.secondaryText },
                        ]}
                      >
                        {checkedToday ? '✓ Checked In Today' : 'Check In (+25 XP)'}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                        leaveChallenge(item.id);
                      }}
                      style={[styles.leaveBtn, { borderColor: colors.border }]}
                    >
                      <Text style={[styles.leaveBtnText, { color: colors.secondaryText }]}>Leave</Text>
                    </Pressable>
                  </View>
                </View>
              ) : (
                <Pressable
                  onPress={() => {
                    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                    joinChallenge(item.id);
                  }}
                  style={[
                    styles.secondaryBtn,
                    { backgroundColor: `${item.accentColor}1C`, borderColor: item.accentColor },
                  ]}
                >
                  <Text style={[styles.secondaryBtnText, { color: item.accentColor }]}>
                    Join Challenge
                  </Text>
                </Pressable>
              )}
            </View>
          );
        })}

        {/* Secret Hidden Badges */}
        <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>
          SECRET BADGES ({unlockedBadges.length}/{SECRET_BADGES.length})
        </Text>
        <View style={styles.badgesGrid}>
          {SECRET_BADGES.map((badge) => {
            const unlocked = unlockedBadges.includes(badge.id);
            return (
              <View
                key={badge.id}
                style={[
                  styles.badgeCard,
                  {
                    backgroundColor: colors.card,
                    borderColor: unlocked ? colors.accent : colors.border,
                    opacity: unlocked ? 1 : 0.6,
                  },
                ]}
              >
                <Text style={{ fontSize: 22 }}>{unlocked ? badge.emoji : '🔒'}</Text>
                <Text style={[styles.badgeTitle, { color: colors.primaryText }]} numberOfLines={1}>
                  {badge.title}
                </Text>
                <Text style={[styles.badgeHint, { color: colors.secondaryText }]} numberOfLines={2}>
                  {badge.hint}
                </Text>
              </View>
            );
          })}
        </View>

        {/* Completion Sound Packs */}
        <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>
          COMPLETION SOUND PACKS
        </Text>
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.soundRow}>
            {SOUND_PACKS.map((pack) => {
              const active = soundPack === pack.id;
              return (
                <Pressable
                  key={pack.id}
                  onPress={() => {
                    if (pack.isPro && !isPro) {
                      onRequirePro();
                      return;
                    }
                    setSoundPack(pack.id);
                  }}
                  style={[
                    styles.soundChip,
                    {
                      backgroundColor: active ? `${colors.accent}24` : colors.secondaryBackground,
                      borderColor: active ? colors.accent : colors.border,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 14 }}>{pack.emoji}</Text>
                  <Text
                    style={[
                      styles.soundChipText,
                      { color: active ? colors.accent : colors.primaryText },
                    ]}
                  >
                    {pack.label}
                  </Text>
                  {pack.isPro && !isPro ? (
                    <Text style={[styles.proMini, { color: colors.secondaryText }]}>PRO</Text>
                  ) : null}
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
    gap: 8,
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
    flex: 1,
  },
  statsPills: {
    flexDirection: 'row',
    gap: 6,
  },
  miniPill: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radii.full,
  },
  miniPillText: {
    fontSize: 12,
    fontWeight: '800',
  },
  scrollContent: {
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
    marginTop: spacing.sm,
    marginLeft: 4,
  },
  card: {
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: spacing.md,
    gap: 10,
  },
  spinTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  spinWheel: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700',
    flexShrink: 1,
  },
  cardSub: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
  spinActions: {
    flexDirection: 'row',
  },
  primaryBtn: {
    flex: 1,
    borderRadius: radii.full,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  secondaryBtn: {
    flex: 1,
    borderRadius: radii.full,
    borderWidth: 1,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  fortuneBox: {
    fontSize: 12,
    fontWeight: '600',
    padding: 10,
    borderRadius: radii.md,
    lineHeight: 17,
  },
  ghostRow: {
    flexDirection: 'row',
    gap: 10,
  },
  ghostBox: {
    flex: 1,
    borderRadius: radii.md,
    padding: 12,
    alignItems: 'center',
    gap: 4,
  },
  ghostLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  ghostVal: {
    fontSize: 20,
    fontWeight: '800',
  },
  roastBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: radii.md,
    padding: 12,
  },
  shareChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.full,
  },
  shareChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  challengeHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  emojiBox: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  tagPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radii.full,
  },
  tagText: {
    fontSize: 10,
    fontWeight: '800',
  },
  progressMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressText: {
    fontSize: 11,
    fontWeight: '700',
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  challengeBtns: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  leaveBtn: {
    borderWidth: 1,
    borderRadius: radii.full,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  leaveBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  badgesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  badgeCard: {
    width: '48%',
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: 12,
    gap: 4,
  },
  badgeTitle: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 2,
  },
  badgeHint: {
    fontSize: 11,
    lineHeight: 15,
  },
  soundRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  soundChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: radii.full,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  soundChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  proMini: {
    fontSize: 9,
    fontWeight: '800',
  },
});
