// App.tsx
import './src/services/backgroundNotificationTask';
import React, { Component, ErrorInfo, ReactNode, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Platform, Text, TouchableOpacity, UIManager, View } from 'react-native';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}
import * as Updates from 'expo-updates';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DarkTheme, DefaultTheme, useNavigationContainerRef } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, useTheme } from './src/theme/ThemeProvider';
import { DeviceIdentityProvider, useDeviceIdentity } from './src/services/DeviceIdentityProvider';
import { HabitProvider, useHabits } from './src/services/HabitContext';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import BottomTabNavigator from './src/navigation/BottomTabNavigator';
import { OnboardingScreen } from './src/screens/onboarding/OnboardingScreen';
import { CelebrationOverlay } from './src/components/CelebrationOverlay';
import { NotificationPermissionModal } from './src/components/NotificationPermissionModal';
import { AppAlert, AppDialogHost } from './src/components/AppDialog';
import {
  checkNotificationPermissionStatus,
  COMPLETE_HABIT_ACTION,
  setupNotificationChannelsAsync,
  subscribeToReminderAlerts,
} from './src/services/localReminders';
import { checkForAppUpdates } from './src/services/updateService';
import { maybeRunDailyGoogleDriveBackup } from './src/services/googleDriveBackup';
import { setAnalyticsDistinctId, trackAppClose, trackAppOpen } from './src/services/analyticsService';
import { SubscriptionProvider } from './src/services/SubscriptionProvider';
import { RoutinesProvider } from './src/services/RoutinesContext';
import { GoalsProvider } from './src/services/GoalsContext';
import { JournalProvider } from './src/services/JournalContext';
import { AchievementsProvider } from './src/services/AchievementsContext';
import { ReportsProvider } from './src/services/ReportsContext';
import { PreferencesProvider } from './src/services/PreferencesContext';
import { ChallengesProvider } from './src/services/ChallengesContext';

const queryClient = new QueryClient();

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, errorMessage: error?.message ?? '' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled app render error:', error, info.componentStack);
  }

  private handleRecover = () => {
    this.setState({ hasError: false, errorMessage: '' });
    if (!__DEV__ && Updates.isEnabled) {
      void Updates.reloadAsync().catch(() => {});
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <View style={{ flex: 1, backgroundColor: '#0D0E12', alignItems: 'center', justifyContent: 'center', padding: 28 }}>
          <Text style={{ color: '#FFFFFF', fontSize: 20, fontWeight: '700', marginBottom: 8 }}>
            Something went wrong
          </Text>
          <Text style={{ color: '#9CA3AF', fontSize: 14, textAlign: 'center', marginBottom: 20 }}>
            Daymark hit an unexpected display error. Tap below to reload cleanly.
            {this.state.errorMessage ? `\n(${this.state.errorMessage})` : ''}
          </Text>
          <TouchableOpacity
            onPress={this.handleRecover}
            activeOpacity={0.8}
            style={{ backgroundColor: '#7C3AED', paddingHorizontal: 22, paddingVertical: 12, borderRadius: 999 }}
          >
            <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '700' }}>Reload Daymark</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

function RootNavigator() {
  const { deviceOwnerId, isReady: isIdentityReady } = useDeviceIdentity();
  const {
    habits,
    hasCompletedOnboarding,
    completeOnboarding,
    isLoadingData,
    isCelebrationVisible,
    dismissCelebration,
    toggleHabit,
    todayDateStr,
    exportDataJson,
    stats,
  } = useHabits();
  const { isDark, colors } = useTheme();
  const [showPermissionPrompt, setShowPermissionPrompt] = useState(false);
  const navigationRef = useNavigationContainerRef<any>();

  useEffect(() => {
    if (isLoadingData || !hasCompletedOnboarding) return;
    const handleUrl = (url: string | null | undefined) => {
      if (!url) return;
      const match = url.match(/^daymark:\/\/habit\/([^/?#]+)/i);
      if (match && match[1] && navigationRef.isReady()) {
        navigationRef.navigate('Habits', { focusHabitId: decodeURIComponent(match[1]) });
      }
    };
    void Linking.getInitialURL().then(handleUrl).catch(() => {});
    const sub = Linking.addEventListener('url', ({ url }) => handleUrl(url));
    return () => sub.remove();
  }, [isLoadingData, hasCompletedOnboarding, navigationRef]);

  useEffect(() => {
    void setupNotificationChannelsAsync();
    return subscribeToReminderAlerts(alert => {
      AppAlert.alert(
        alert.title,
        alert.body,
        [{ text: 'OK' }]
      );
    });
  }, []);

  const handledNotificationIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!isIdentityReady) return;
    setAnalyticsDistinctId(deviceOwnerId);
    trackAppOpen('launch');
    let lastState = AppState.currentState;
    const sub = AppState.addEventListener('change', nextState => {
      if (lastState !== 'active' && nextState === 'active') {
        trackAppOpen('foreground');
      } else if (lastState === 'active' && (nextState === 'background' || nextState === 'inactive')) {
        trackAppClose();
      }
      lastState = nextState;
    });
    return () => sub.remove();
  }, [isIdentityReady, deviceOwnerId]);

  useEffect(() => {
    if (isLoadingData) return;
    const handleResponse = (response: Notifications.NotificationResponse | null) => {
      if (!response) return;
      if (response.actionIdentifier !== COMPLETE_HABIT_ACTION) return;
      const notifId = response.notification.request.identifier;
      if (handledNotificationIdsRef.current.has(notifId)) return;
      const ownerId = response.notification.request.content.data?.ownerId;
      if (typeof ownerId !== 'string') return;
      handledNotificationIdsRef.current.add(notifId);
      const target = habits.find(h => h.id === ownerId);
      if (target && !target.completedDates.includes(todayDateStr)) {
        toggleHabit(ownerId, todayDateStr);
      }
      void Notifications.dismissNotificationAsync(notifId).catch(() => {});
    };

    void Notifications.getLastNotificationResponseAsync().then(handleResponse).catch(() => {});
    const sub = Notifications.addNotificationResponseReceivedListener(handleResponse);
    return () => sub.remove();
  }, [isLoadingData, habits, todayDateStr, toggleHabit]);

  useEffect(() => {
    // Check for OTA updates in background shortly after launch
    const timer = setTimeout(() => {
      void checkForAppUpdates(false);
    }, 2500);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (isLoadingData) return;
    void maybeRunDailyGoogleDriveBackup(exportDataJson);
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') {
        void maybeRunDailyGoogleDriveBackup(exportDataJson);
      }
    });
    return () => sub.remove();
  }, [isLoadingData, exportDataJson]);

  useEffect(() => {
    let active = true;
    const checkPermissionNeeded = async () => {
      if (!isIdentityReady || !hasCompletedOnboarding) return;
      try {
        const storageKey = `@daymark_permission_prompted_${deviceOwnerId}`;
        const alreadyPrompted = await AsyncStorage.getItem(storageKey);
        if (alreadyPrompted) return;

        const { granted } = await checkNotificationPermissionStatus();
        if (!granted && active) {
          const timer = setTimeout(() => {
            if (active) setShowPermissionPrompt(true);
          }, 800);
          return () => clearTimeout(timer);
        }
      } catch (err) {
        console.warn('Error checking permission prompt state:', err);
      }
    };

    void checkPermissionNeeded();
    return () => {
      active = false;
    };
  }, [deviceOwnerId, isIdentityReady, hasCompletedOnboarding]);

  const handleDismissPermission = async () => {
    setShowPermissionPrompt(false);
    await AsyncStorage.setItem(`@daymark_permission_prompted_${deviceOwnerId}`, 'true').catch(() => {});
  };

  const baseTheme = isDark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...baseTheme,
    dark: isDark,
    colors: {
      ...baseTheme.colors,
      primary: colors.accent,
      background: colors.background,
      card: colors.secondaryBackground,
      text: colors.primaryText,
      border: colors.border,
      notification: colors.accent,
    },
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      {isIdentityReady && !isLoadingData && (
        <NavigationContainer ref={navigationRef} theme={navTheme}>
          {!hasCompletedOnboarding ? (
            <OnboardingScreen onComplete={completeOnboarding} />
          ) : (
            <BottomTabNavigator />
          )}
          <CelebrationOverlay
            visible={isCelebrationVisible}
            onDismiss={dismissCelebration}
            totalHabits={stats.totalToday}
          />
          <NotificationPermissionModal
            visible={showPermissionPrompt}
            onClose={handleDismissPermission}
            onGranted={handleDismissPermission}
          />
        </NavigationContainer>
      )}
      <AppDialogHost />
    </View>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <SafeAreaProvider>
        <DeviceIdentityProvider>
          <SubscriptionProvider>
            <PreferencesProvider>
              <ThemeProvider>
                <ChallengesProvider>
                  <HabitProvider>
                    <RoutinesProvider>
                      <GoalsProvider>
                        <JournalProvider>
                          <AchievementsProvider>
                            <ReportsProvider>
                              <QueryClientProvider client={queryClient}>
                                <RootNavigator />
                              </QueryClientProvider>
                            </ReportsProvider>
                          </AchievementsProvider>
                        </JournalProvider>
                      </GoalsProvider>
                    </RoutinesProvider>
                  </HabitProvider>
                </ChallengesProvider>
              </ThemeProvider>
            </PreferencesProvider>
          </SubscriptionProvider>
        </DeviceIdentityProvider>
      </SafeAreaProvider>
    </AppErrorBoundary>
  );
}
