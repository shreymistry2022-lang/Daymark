// src/domain/challengesEngine.ts

export interface HabitEvolution {
  emoji: string;
  stage: string;
}

export function getHabitEvolutionStage(
  streak: number,
  doneToday: boolean,
  missedYesterday: boolean
): HabitEvolution {
  if (missedYesterday && !doneToday && streak === 0) {
    return { emoji: '😵‍💫', stage: 'Needs Coffee' };
  }
  if (streak >= 100) return { emoji: '😎', stage: 'Legend' };
  if (streak >= 30) return { emoji: '🐉', stage: 'Habit Dragon' };
  if (streak >= 14) return { emoji: '🔥', stage: 'On Fire' };
  if (streak >= 7) return { emoji: '⚡', stage: 'Sparking' };
  if (streak >= 3) return { emoji: '🐣', stage: 'Hatching' };
  return { emoji: doneToday ? '🌱' : '🥚', stage: doneToday ? 'Sprouted' : 'Sleepy Egg' };
}

export interface ChallengeTemplate {
  id: string;
  title: string;
  subtitle: string;
  emoji: string;
  durationDays: number;
  accentColor: string;
  isBoss?: boolean;
  bossName?: string;
  tag: string;
}

export const CHALLENGE_CATALOG: ChallengeTemplate[] = [
  {
    id: 'reset_72h',
    title: '72-Hour Emergency Reset',
    subtitle: '3 fast days of showing up to restart momentum.',
    emoji: '🚀',
    durationDays: 3,
    accentColor: '#38BDF8',
    tag: '3 DAYS',
  },
  {
    id: 'hydration_7d',
    title: '7-Day Hydration Hero',
    subtitle: 'Keep your water bottle winning for a full week.',
    emoji: '💧',
    durationDays: 7,
    accentColor: '#06B6D4',
    tag: '7 DAYS',
  },
  {
    id: 'sugar_boss_14d',
    title: '14-Day No Sugar Boss Fight',
    subtitle: 'Drain the Sugar Monster HP bar to zero.',
    emoji: '👾',
    durationDays: 14,
    accentColor: '#EC4899',
    isBoss: true,
    bossName: 'Sugar Monster',
    tag: 'BOSS FIGHT',
  },
  {
    id: 'weekend_survival',
    title: 'Weekend Survival Challenge',
    subtitle: 'Conquer Friday–Sunday without breaking your streak.',
    emoji: '🛡️',
    durationDays: 3,
    accentColor: '#F59E0B',
    tag: '2× XP',
  },
  {
    id: 'early_bird_21d',
    title: '21-Day Early Bird Club',
    subtitle: 'Win the morning before the world wakes up.',
    emoji: '🌅',
    durationDays: 21,
    accentColor: '#A855F7',
    tag: '21 DAYS',
  },
  {
    id: 'monk_mode_30d',
    title: '30-Day Deep Work Monk Mode',
    subtitle: 'One focused month of zero-excuse consistency.',
    emoji: '🐉',
    durationDays: 30,
    accentColor: '#10B981',
    tag: '30 DAYS',
  },
];

export interface MysteryQuest {
  id: string;
  title: string;
  emoji: string;
  xp: number;
}

export const MYSTERY_QUESTS: MysteryQuest[] = [
  { id: 'q_walk', title: '10-min walk without your phone', emoji: '🚶', xp: 30 },
  { id: 'q_water', title: 'Drink a full glass of water right now', emoji: '💧', xp: 20 },
  { id: 'q_compliment', title: 'Send a genuine compliment to someone', emoji: '💬', xp: 25 },
  { id: 'q_stretch', title: '2-minute desk stretch & deep breaths', emoji: '🧘', xp: 20 },
  { id: 'q_clean', title: 'Clear 5 things off your desk or room', emoji: '✨', xp: 25 },
  { id: 'q_read', title: 'Read 5 pages of any book today', emoji: '📖', xp: 30 },
  { id: 'q_nocaffeine', title: 'Zero caffeine after 2:00 PM today', emoji: '☕', xp: 35 },
];

export const FORTUNE_QUOTES: string[] = [
  'Fortune Cookie: Your future self just high-fived you ✋',
  'Motivation Drop: 1% better today beats 0% perfection tomorrow ⚡',
  'Plot Twist: Discipline is actually just self-respect in disguise 🧠',
  'Reminder: Drink water. You are basically a complicated houseplant 🪴',
  'Daily Dare: Do the hardest 2-minute habit right after reading this 🎯',
  'Streak Wisdom: Even dragons started as sleepy eggs 🐉',
];

export interface SecretBadge {
  id: string;
  title: string;
  emoji: string;
  hint: string;
}

export const SECRET_BADGES: SecretBadge[] = [
  { id: 'buzzer_beater', title: 'Buzzer Beater', emoji: '🏀', hint: 'Check in between 11:00 PM and 11:59 PM' },
  { id: 'early_bird', title: 'Early Bird', emoji: '🌅', hint: 'Check in before 6:30 AM' },
  { id: 'combo_x3', title: 'Combo Master', emoji: '⚡', hint: 'Complete 3 habits in one session' },
  { id: 'spin_winner', title: 'Roulette Champion', emoji: '🎰', hint: 'Complete a Mystery Spin quest' },
  { id: 'boss_slayer', title: 'Boss Slayer', emoji: '👾', hint: 'Join & progress a Boss Fight challenge' },
  { id: 'shield_keeper', title: 'Shield Keeper', emoji: '🛡️', hint: 'Earn a Streak Freeze Shield' },
];

export function getFunnyCheckinReaction(
  habitName: string,
  comboCount: number,
  hour: number
): { emoji: string; message: string; badge?: string } {
  if (hour === 23) {
    return {
      emoji: '🏀',
      message: `Buzzer Beater! "${habitName}" saved at 11 PM!`,
      badge: 'BUZZER BEATER',
    };
  }
  if (hour < 7) {
    return {
      emoji: '🌅',
      message: `Before 7 AM?! "${habitName}" — unstoppable!`,
      badge: 'EARLY BIRD',
    };
  }
  if (comboCount >= 3) {
    return {
      emoji: '🔥',
      message: `Combo ×${comboCount}! "${habitName}" crushed!`,
      badge: `COMBO ×${comboCount}`,
    };
  }

  const lower = habitName.toLowerCase();
  if (lower.includes('water') || lower.includes('hydrat')) {
    return { emoji: '💧', message: 'Your kidneys just gave you a standing ovation!' };
  }
  if (lower.includes('read') || lower.includes('book')) {
    return { emoji: '📚', message: 'Brain cells upgraded. +10 Wisdom!' };
  }
  if (lower.includes('sugar') || lower.includes('junk')) {
    return { emoji: '👾', message: 'Sugar Monster took critical damage!' };
  }
  if (lower.includes('run') || lower.includes('gym') || lower.includes('workout') || lower.includes('walk')) {
    return { emoji: '💪', message: 'Couch defeated. Endorphins unlocked!' };
  }

  const pool = [
    { emoji: '👾', message: `Streak monster fed! "${habitName}" done!` },
    { emoji: '✉️', message: 'Future you just sent a thank-you note!' },
    { emoji: '⚡', message: `Boom! "${habitName}" checked off like a pro.` },
    { emoji: '🏆', message: 'Tiny step today, massive flex later.' },
  ];
  return pool[habitName.length % pool.length];
}

export function getUndoReaction(): { emoji: string; message: string } {
  const pool = [
    { emoji: '👀', message: 'Wait… did you actually not do it?' },
    { emoji: '🕵️', message: 'Plot twist! Unchecked for now.' },
    { emoji: '☕', message: 'No worries — take a breather and come back.' },
  ];
  return pool[Math.floor(Math.random() * pool.length)];
}

export function getWeeklyRoastLabel(ratePercent: number): { emoji: string; title: string; subtitle: string } {
  if (ratePercent >= 90) {
    return { emoji: '🤖', title: 'Basically a Robot', subtitle: `${ratePercent}% consistency — unreal discipline!` };
  }
  if (ratePercent >= 70) {
    return { emoji: '🔥', title: 'Certified Habit Wizard', subtitle: `${ratePercent}% consistency — strong momentum!` };
  }
  if (ratePercent >= 45) {
    return { emoji: '⚡', title: 'Chaotic Good Energy', subtitle: `${ratePercent}% consistency — respectable hustle!` };
  }
  return { emoji: '🥚', title: 'Warming Up the Engines', subtitle: `${ratePercent}% consistency — time for a 72h Reset!` };
}

export type CompletionSoundPack = 'default' | 'retro_coin' | 'bubble_pop' | 'mech_click' | 'victory_horn';

export const SOUND_PACKS: { id: CompletionSoundPack; label: string; emoji: string; isPro: boolean }[] = [
  { id: 'default', label: 'Daymark Classic', emoji: '✨', isPro: false },
  { id: 'retro_coin', label: '8-Bit Coin', emoji: '🪙', isPro: true },
  { id: 'bubble_pop', label: 'Bubble Pop', emoji: '🫧', isPro: true },
  { id: 'mech_click', label: 'Mech Click', emoji: '⌨️', isPro: true },
  { id: 'victory_horn', label: 'Victory Horn', emoji: '📯', isPro: true },
];
