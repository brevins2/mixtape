import { NativeModules, Platform } from 'react-native';

export type DeviceAudioFile = {
  id: string;
  title: string;
  artist: string;
  uri: string;
  durationSec: number;
};

type AudioLibraryNativeModule = {
  getAudioFiles: () => Promise<DeviceAudioFile[]>;
};

const AudioLibrary = NativeModules.AudioLibrary as
  | AudioLibraryNativeModule
  | undefined;

export async function getDeviceAudioFiles(): Promise<DeviceAudioFile[]> {
  if (Platform.OS !== 'android' || !AudioLibrary?.getAudioFiles) {
    return [];
  }

  return AudioLibrary.getAudioFiles();
}
