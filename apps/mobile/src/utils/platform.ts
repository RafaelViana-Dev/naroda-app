import * as Haptics from 'expo-haptics';
import * as KeepAwake from 'expo-keep-awake';
import * as ScreenOrientation from 'expo-screen-orientation';
import { Platform } from 'react-native';
import { getJoinBaseWebUrl, resolveApiUrl } from './serverUrl';

export { resolveApiUrl };

export async function triggerHapticLight(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {
    // Dispositivo sem suporte a háptico
  }
}

export async function triggerHapticSuccess(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch {
    // Ignora silenciosamente
  }
}

export async function triggerHapticWarning(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  } catch {
    // Ignora silenciosamente
  }
}

export async function lockLandscapeSafe(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
  } catch {
    // Ignora em emuladores/plataformas sem lock
  }
}

export async function lockPortraitSafe(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
  } catch {
    // Ignora em emuladores/plataformas sem lock
  }
}

const KEEP_AWAKE_TAG = 'naroda-active-round';

export function activateKeepAwakeSafe(): void {
  if (Platform.OS === 'web') return;
  try {
    void KeepAwake.activateKeepAwakeAsync(KEEP_AWAKE_TAG);
  } catch {
    // Ignora silenciosamente
  }
}

export function deactivateKeepAwakeSafe(): void {
  if (Platform.OS === 'web') return;
  try {
    void KeepAwake.deactivateKeepAwake(KEEP_AWAKE_TAG);
  } catch {
    // Ignora silenciosamente
  }
}

export function buildJoinUrl(roomCode: string): string {
  const baseWeb = getJoinBaseWebUrl().replace(/\/+$/, '');
  const api = resolveApiUrl();
  return `${baseWeb}/room/join?code=${encodeURIComponent(roomCode)}&api=${encodeURIComponent(api)}`;
}
