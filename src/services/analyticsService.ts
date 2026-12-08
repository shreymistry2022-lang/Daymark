// src/services/analyticsService.ts
// Lightweight, privacy-first anonymous analytics via PostHog HTTP Capture API (OTA-compatible, zero native deps).
import { Platform } from 'react-native';
import Constants from 'expo-constants';

const POSTHOG_API_KEY = process.env.EXPO_PUBLIC_POSTHOG_API_KEY || '';
const POSTHOG_HOST = (process.env.EXPO_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com').replace(/\/+$/, '');

let currentDistinctId = 'anonymous';
let sessionStartedAt: number | null = null;

export const setAnalyticsDistinctId = (distinctId: string) => {
  if (distinctId && distinctId.trim()) {
    currentDistinctId = distinctId.trim();
  }
};

export const trackEvent = (
  event: string,
  properties: Record<string, string | number | boolean | null | undefined> = {}
) => {
  if (!POSTHOG_API_KEY) return;

  const payload = {
    api_key: POSTHOG_API_KEY,
    event,
    distinct_id: currentDistinctId,
    properties: {
      ...properties,
      platform: Platform.OS,
      app_version: Constants.expoConfig?.version ?? '1.0.5',
      $lib: 'daymark-http',
    },
    timestamp: new Date().toISOString(),
  };

  void fetch(`${POSTHOG_HOST}/capture/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  }).catch(() => {
    // Silent best-effort analytics: never interrupt user flow when offline
  });
};

export const trackAppOpen = (source: 'launch' | 'foreground') => {
  sessionStartedAt = Date.now();
  trackEvent('app_open', { source });
};

export const trackAppClose = () => {
  const durationSeconds = sessionStartedAt
    ? Math.max(0, Math.round((Date.now() - sessionStartedAt) / 1000))
    : 0;
  sessionStartedAt = null;
  trackEvent('app_close', { session_duration_seconds: durationSeconds });
};
