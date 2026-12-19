import { Linking, PermissionsAndroid, Platform } from 'react-native';

export const AUDIO_PERMISSION =
  Platform.OS === 'android' && Platform.Version < 33
    ? PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE
    : PermissionsAndroid.PERMISSIONS.READ_MEDIA_AUDIO;

export async function hasAudioPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  return PermissionsAndroid.check(AUDIO_PERMISSION);
}

export async function requestAudioPermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;

  if (await PermissionsAndroid.check(AUDIO_PERMISSION)) {
    return true;
  }

  const result = await PermissionsAndroid.request(AUDIO_PERMISSION, {
    title: 'Allow MixTape to access your audio',
    message:
      'MixTape needs access to the music files on your phone so you can browse, create, and play local mixes.',
    buttonPositive: 'Allow',
    buttonNegative: 'Not now',
  });

  if (result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) {
    await Linking.openSettings();
    return false;
  }

  return result === PermissionsAndroid.RESULTS.GRANTED;
}
