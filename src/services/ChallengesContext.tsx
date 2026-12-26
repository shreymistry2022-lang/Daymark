import React, { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  CHALLENGE_CATALOG,
  CompletionSoundPack,
  MYSTERY_QUESTS,
  MysteryQuest,
} from '../domain/challengesEngine';

export interface ActiveChallenge {
  id: string;
  startedAt: string;
  completedDays: string[];
}

interface ChallengesState {
  xp: number;
  shields: number;
  activeChallenges: ActiveChallenge[];
  unlockedBadges: string[];
  dailySpinDate: string | null;
  dailyQuestId: string | null;
  dailyQuestDone: boolean;
  soundPack: CompletionSoundPack;
}

interface ChallengesContextValue extends ChallengesState {
  joinChallenge: (challengeId: string) => void;
  leaveChallenge: (challengeId: string) => void;
  checkInChallenge: (challengeId: string, dateStr: string) => void;
  spinMysteryQuest: (todayStr: string) => MysteryQuest;
  completeMysteryQuest: (todayStr: string) => void;
  unlockSecretBadge: (badgeId: string) => void;
  awardXp: (amount: number) => void;
  earnShield: () => void;
  useShield: () => boolean;
  setSoundPack: (pack: CompletionSoundPack) => void;
  currentMysteryQuest: MysteryQuest | null;
}

const STORAGE_KEY = '@daymark_challenges_v1';

const defaultState = (): ChallengesState => ({
  xp: 0,
  shields: 1,
  activeChallenges: [
    { id: 'reset_72h', startedAt: new Date().toISOString().slice(0, 10), completedDays: [] },
  ],
  unlockedBadges: ['shield_keeper'],
  dailySpinDate: null,
  dailyQuestId: null,
  dailyQuestDone: false,
  soundPack: 'default',
});

const ChallengesContext = createContext<ChallengesContextValue | null>(null);

export const useChallenges = () => {
  const ctx = useContext(ChallengesContext);
  if (!ctx) throw new Error('useChallenges must be used within ChallengesProvider');
  return ctx;
};

export const ChallengesProvider = ({ children }: { children: ReactNode }) => {
  const [state, setState] = useState<ChallengesState>(defaultState);

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw && mounted) {
          const parsed = JSON.parse(raw) as Partial<ChallengesState>;
          setState({ ...defaultState(), ...parsed });
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const updateState = useCallback((updater: (prev: ChallengesState) => ChallengesState) => {
    setState((prev) => {
      const next = updater(prev);
      void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const joinChallenge = useCallback(
    (challengeId: string) => {
      const template = CHALLENGE_CATALOG.find((c) => c.id === challengeId);
      if (!template) return;
      updateState((prev) => {
        if (prev.activeChallenges.some((c) => c.id === challengeId)) return prev;
        const badges =
          template.isBoss && !prev.unlockedBadges.includes('boss_slayer')
            ? [...prev.unlockedBadges, 'boss_slayer']
            : prev.unlockedBadges;
        return {
          ...prev,
          unlockedBadges: badges,
          activeChallenges: [
            ...prev.activeChallenges,
            {
              id: challengeId,
              startedAt: new Date().toISOString().slice(0, 10),
              completedDays: [],
            },
          ],
        };
      });
    },
    [updateState]
  );

  const leaveChallenge = useCallback(
    (challengeId: string) => {
      updateState((prev) => ({
        ...prev,
        activeChallenges: prev.activeChallenges.filter((c) => c.id !== challengeId),
      }));
    },
    [updateState]
  );

  const checkInChallenge = useCallback(
    (challengeId: string, dateStr: string) => {
      updateState((prev) => ({
        ...prev,
        xp: prev.xp + 25,
        activeChallenges: prev.activeChallenges.map((c) => {
          if (c.id !== challengeId) return c;
          if (c.completedDays.includes(dateStr)) return c;
          return { ...c, completedDays: [...c.completedDays, dateStr] };
        }),
      }));
    },
    [updateState]
  );

  const spinMysteryQuest = useCallback(
    (todayStr: string): MysteryQuest => {
      const picked = MYSTERY_QUESTS[Math.floor(Math.random() * MYSTERY_QUESTS.length)];
      updateState((prev) => ({
        ...prev,
        dailySpinDate: todayStr,
        dailyQuestId: picked.id,
        dailyQuestDone: false,
      }));
      return picked;
    },
    [updateState]
  );

  const completeMysteryQuest = useCallback(
    (todayStr: string) => {
      updateState((prev) => {
        if (prev.dailySpinDate !== todayStr || prev.dailyQuestDone) return prev;
        const quest = MYSTERY_QUESTS.find((q) => q.id === prev.dailyQuestId);
        const badges = prev.unlockedBadges.includes('spin_winner')
          ? prev.unlockedBadges
          : [...prev.unlockedBadges, 'spin_winner'];
        return {
          ...prev,
          xp: prev.xp + (quest?.xp ?? 25),
          dailyQuestDone: true,
          unlockedBadges: badges,
        };
      });
    },
    [updateState]
  );

  const unlockSecretBadge = useCallback(
    (badgeId: string) => {
      updateState((prev) => {
        if (prev.unlockedBadges.includes(badgeId)) return prev;
        return {
          ...prev,
          xp: prev.xp + 40,
          unlockedBadges: [...prev.unlockedBadges, badgeId],
        };
      });
    },
    [updateState]
  );

  const awardXp = useCallback(
    (amount: number) => {
      updateState((prev) => ({ ...prev, xp: Math.max(0, prev.xp + amount) }));
    },
    [updateState]
  );

  const earnShield = useCallback(() => {
    updateState((prev) => ({
      ...prev,
      shields: Math.min(3, prev.shields + 1),
      unlockedBadges: prev.unlockedBadges.includes('shield_keeper')
        ? prev.unlockedBadges
        : [...prev.unlockedBadges, 'shield_keeper'],
    }));
  }, [updateState]);

  const useShield = useCallback((): boolean => {
    if (state.shields <= 0) return false;
    updateState((prev) => ({ ...prev, shields: Math.max(0, prev.shields - 1) }));
    return true;
  }, [state.shields, updateState]);

  const setSoundPack = useCallback(
    (soundPack: CompletionSoundPack) => {
      updateState((prev) => ({ ...prev, soundPack }));
    },
    [updateState]
  );

  const currentMysteryQuest =
    MYSTERY_QUESTS.find((q) => q.id === state.dailyQuestId) ?? null;

  return (
    <ChallengesContext.Provider
      value={{
        ...state,
        joinChallenge,
        leaveChallenge,
        checkInChallenge,
        spinMysteryQuest,
        completeMysteryQuest,
        unlockSecretBadge,
        awardXp,
        earnShield,
        useShield,
        setSoundPack,
        currentMysteryQuest,
      }}
    >
      {children}
    </ChallengesContext.Provider>
  );
};
