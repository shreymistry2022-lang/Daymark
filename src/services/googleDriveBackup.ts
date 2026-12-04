// src/services/googleDriveBackup.ts
// Google Drive AppDataFolder backup & restore using @react-native-google-signin/google-signin.
import { NativeModules, Platform, TurboModuleRegistry } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants, { ExecutionEnvironment } from 'expo-constants';

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const BACKUP_FILE_NAME = 'daymark-backup.json';
const DRIVE_STATE_KEY = '@daymark_gdrive_backup_state_v1';
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export interface GoogleDriveBackupState {
  enabled: boolean;
  email: string | null;
  lastBackupAt: string | null;
}

export interface DriveBackupFileInfo {
  id: string;
  name: string;
  modifiedTime?: string;
  size?: string;
}

const isExpoGo =
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
  Constants.appOwnership === 'expo';

let configured = false;
let lastLoadError: string | null = null;

const getGoogleSignin = () => {
  if (Platform.OS === 'web' || isExpoGo) {
    lastLoadError = isExpoGo ? 'Running inside Expo Go.' : 'Not supported on Web.';
    return null;
  }
  if (!TurboModuleRegistry.get('RNGoogleSignin') && !NativeModules?.RNGoogleSignin) {
    lastLoadError = 'This app binary does not include RNGoogleSignin. Please install the latest build.';
    return null;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('@react-native-google-signin/google-signin');
    if (mod?.GoogleSignin) {
      lastLoadError = null;
      return mod.GoogleSignin;
    }
    lastLoadError = 'GoogleSignin export not found.';
    return null;
  } catch (err: unknown) {
    lastLoadError = err instanceof Error ? err.message : 'Native RNGoogleSignin module not found.';
    return null;
  }
};

const ensureConfigured = () => {
  const gs = getGoogleSignin();
  if (!gs) return null;
  if (!configured) {
    const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || undefined;
    const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || undefined;
    gs.configure({
      scopes: [DRIVE_SCOPE],
      ...(webClientId ? { webClientId } : {}),
      ...(iosClientId ? { iosClientId } : {}),
      offlineAccess: false,
    });
    configured = true;
  }
  return gs;
};

export const isGoogleDriveSupported = (): boolean => Boolean(getGoogleSignin());

export const getGoogleDriveState = async (): Promise<GoogleDriveBackupState> => {
  try {
    const raw = await AsyncStorage.getItem(DRIVE_STATE_KEY);
    if (raw) return JSON.parse(raw) as GoogleDriveBackupState;
  } catch {
    // ignore
  }
  return { enabled: false, email: null, lastBackupAt: null };
};

const saveGoogleDriveState = async (state: GoogleDriveBackupState) => {
  await AsyncStorage.setItem(DRIVE_STATE_KEY, JSON.stringify(state)).catch(() => {});
};

const getAccessToken = async (
  interactive: boolean,
  forceAccountPicker = false
): Promise<{ token: string; email: string | null }> => {
  const gs = ensureConfigured();
  if (!gs) {
    throw new Error(
      `Google Drive backup requires a development or production build (${lastLoadError ?? 'not available in Expo Go or Web'}).`
    );
  }

  if (Platform.OS === 'android') {
    await gs.hasPlayServices({ showPlayServicesUpdateDialog: true });
  }

  if (forceAccountPicker && interactive) {
    await gs.signOut().catch(() => {});
  }

  let currentUser = forceAccountPicker ? null : gs.getCurrentUser();
  let email: string | null = currentUser?.user?.email ?? null;
  let scopes: string[] = currentUser?.scopes ?? [];

  if (!email) {
    const silent = forceAccountPicker ? null : await gs.signInSilently().catch(() => null);
    if (silent?.type === 'success') {
      email = silent.data.user.email;
      scopes = silent.data.scopes ?? [];
    } else if (interactive) {
      const res = await gs.signIn();
      if (res.type !== 'success') {
        throw new Error('CANCELLED');
      }
      email = res.data.user.email;
      scopes = res.data.scopes ?? [];
    } else {
      throw new Error('Not signed in to Google.');
    }
  }

  if (interactive && !scopes.includes(DRIVE_SCOPE)) {
    const added = await gs.addScopes({ scopes: [DRIVE_SCOPE] });
    if (added && added.type !== 'success') {
      throw new Error('Google Drive permission was not granted.');
    }
  }

  const tokens = await gs.getTokens();
  if (!tokens?.accessToken) {
    throw new Error('Could not obtain Google Drive access token.');
  }
  return { token: tokens.accessToken, email };
};

const fetchWithTokenRetry = async (
  url: string,
  init: RequestInit,
  token: string,
  interactive: boolean
): Promise<{ res: Response; token: string }> => {
  const res = await fetch(url, {
    ...init,
    headers: {
      ...(init.headers ?? {}),
      Authorization: `Bearer ${token}`,
    },
  });
  if (res.status !== 401) {
    return { res, token };
  }
  const gs = ensureConfigured();
  if (gs?.clearCachedAccessToken) {
    await gs.clearCachedAccessToken(token).catch(() => {});
  }
  const refreshed = await getAccessToken(interactive);
  const retryRes = await fetch(url, {
    ...init,
    headers: {
      ...(init.headers ?? {}),
      Authorization: `Bearer ${refreshed.token}`,
    },
  });
  return { res: retryRes, token: refreshed.token };
};

const findBackupFile = async (
  accessToken: string,
  interactive: boolean
): Promise<{ file: DriveBackupFileInfo | null; token: string }> => {
  const q = encodeURIComponent(`name='${BACKUP_FILE_NAME}' and trashed=false`);
  const url = `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&orderBy=modifiedTime%20desc&fields=files(id,name,modifiedTime,size)`;
  const { res, token } = await fetchWithTokenRetry(url, { method: 'GET' }, accessToken, interactive);
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Google Drive lookup failed (${res.status}): ${errText}`);
  }
  const data = (await res.json()) as { files?: DriveBackupFileInfo[] };
  return { file: data.files?.[0] ?? null, token };
};

export const connectAndBackupToGoogleDrive = async (
  jsonPayload: string
): Promise<{ state: GoogleDriveBackupState; error?: string; cancelled?: boolean }> => {
  try {
    const { token, email } = await getAccessToken(true, true);
    await uploadPayloadWithToken(token, jsonPayload, true);
    const next: GoogleDriveBackupState = {
      enabled: true,
      email,
      lastBackupAt: new Date().toISOString(),
    };
    await saveGoogleDriveState(next);
    return { state: next };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Google Drive backup failed.';
    if (msg === 'CANCELLED') {
      return { state: await getGoogleDriveState(), cancelled: true };
    }
    return { state: await getGoogleDriveState(), error: msg };
  }
};

const uploadPayloadWithToken = async (
  accessToken: string,
  jsonPayload: string,
  interactive: boolean
): Promise<void> => {
  const { file: existing, token } = await findBackupFile(accessToken, interactive);

  if (existing) {
    const { res } = await fetchWithTokenRetry(
      `https://www.googleapis.com/upload/drive/v3/files/${existing.id}?uploadType=media`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: jsonPayload,
      },
      token,
      interactive
    );
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Google Drive update failed (${res.status}): ${errText}`);
    }
    return;
  }

  const boundary = 'daymark_drive_boundary_v1';
  const metadata = JSON.stringify({
    name: BACKUP_FILE_NAME,
    parents: ['appDataFolder'],
    mimeType: 'application/json',
  });
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${metadata}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json\r\n\r\n` +
    `${jsonPayload}\r\n` +
    `--${boundary}--`;

  const { res } = await fetchWithTokenRetry(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
    {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    },
    token,
    interactive
  );
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Google Drive upload failed (${res.status}): ${errText}`);
  }
};

export const backupNowToGoogleDrive = async (
  jsonPayload: string
): Promise<{ state: GoogleDriveBackupState; error?: string }> => {
  try {
    const { token, email } = await getAccessToken(true);
    await uploadPayloadWithToken(token, jsonPayload, true);
    const next: GoogleDriveBackupState = {
      enabled: true,
      email,
      lastBackupAt: new Date().toISOString(),
    };
    await saveGoogleDriveState(next);
    return { state: next };
  } catch (err: unknown) {
    return {
      state: await getGoogleDriveState(),
      error: err instanceof Error ? err.message : 'Google Drive backup failed.',
    };
  }
};

export const restoreFromGoogleDrive = async (): Promise<{
  payload?: string;
  email?: string | null;
  modifiedTime?: string;
  state?: GoogleDriveBackupState;
  error?: string;
  cancelled?: boolean;
}> => {
  try {
    const currentState = await getGoogleDriveState();
    const { token, email } = await getAccessToken(true, !currentState.enabled);
    const { file: existing, token: activeToken } = await findBackupFile(token, true);
    if (!existing) {
      return { error: `No Daymark backup was found in ${email ?? 'this Google Drive account'}.` };
    }
    const { res } = await fetchWithTokenRetry(
      `https://www.googleapis.com/drive/v3/files/${existing.id}?alt=media`,
      { method: 'GET' },
      activeToken,
      true
    );
    if (!res.ok) {
      return { error: `Could not download backup (${res.status}).` };
    }
    const payload = await res.text();
    const nextState: GoogleDriveBackupState = {
      enabled: true,
      email: email ?? currentState.email,
      lastBackupAt: existing.modifiedTime ?? currentState.lastBackupAt ?? new Date().toISOString(),
    };
    await saveGoogleDriveState(nextState);
    return { payload, email, modifiedTime: existing.modifiedTime, state: nextState };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Could not restore from Google Drive.';
    if (msg === 'CANCELLED') return { cancelled: true };
    return { error: msg };
  }
};

export const disconnectGoogleDrive = async (): Promise<GoogleDriveBackupState> => {
  const gs = ensureConfigured();
  if (gs) {
    await gs.signOut().catch(() => {});
  }
  const next: GoogleDriveBackupState = { enabled: false, email: null, lastBackupAt: null };
  await saveGoogleDriveState(next);
  return next;
};

export const maybeRunDailyGoogleDriveBackup = async (getPayload: () => string): Promise<void> => {
  const state = await getGoogleDriveState();
  if (!state.enabled) return;
  if (!isGoogleDriveSupported()) return;

  if (state.lastBackupAt) {
    const elapsed = Date.now() - new Date(state.lastBackupAt).getTime();
    if (elapsed < ONE_DAY_MS) return;
  }

  try {
    const { token, email } = await getAccessToken(false);
    await uploadPayloadWithToken(token, getPayload(), false);
    await saveGoogleDriveState({
      enabled: true,
      email: email ?? state.email,
      lastBackupAt: new Date().toISOString(),
    });
  } catch {
    // Silent background retry next day / foreground
  }
};
