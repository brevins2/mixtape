import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState } from 'react-native';
import { DeviceAudioFile, getDeviceAudioFiles } from '../native/AudioLibrary';
import {
  hasAudioPermission,
  requestAudioPermissions,
} from '../utils/permissions';
import {
  sortAudioFiles,
  type SongSortDirection,
} from '../utils/songSort';

export type AudioPermissionStatus = 'checking' | 'granted' | 'denied';

type AudioLibraryContextValue = {
  files: DeviceAudioFile[];
  loading: boolean;
  error: string | null;
  permissionStatus: AudioPermissionStatus;
  songSort: SongSortDirection;
  toggleSongSort: () => void;
  requestPermission: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AudioLibraryContext = createContext<AudioLibraryContextValue | undefined>(
  undefined,
);

export function AudioLibraryProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [files, setFiles] = useState<DeviceAudioFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [permissionStatus, setPermissionStatus] =
    useState<AudioPermissionStatus>('checking');
  const [songSort, setSongSort] = useState<SongSortDirection>('az');
  const appState = useRef<string | null>(AppState.currentState ?? null);

  const toggleSongSort = useCallback(() => {
    setSongSort(prev => (prev === 'az' ? 'za' : 'az'));
  }, []);

  const loadFiles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const audioFiles = await getDeviceAudioFiles();
      setFiles(sortAudioFiles(audioFiles));
    } catch (e) {
      setFiles([]);
      setError(
        e instanceof Error ? e.message : 'Unable to read audio files.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const requestPermission = useCallback(async () => {
    setPermissionStatus('checking');
    setError(null);
    const granted = await requestAudioPermissions();
    if (granted) {
      setPermissionStatus('granted');
      await loadFiles();
    } else {
      setPermissionStatus('denied');
      setFiles([]);
      setLoading(false);
    }
  }, [loadFiles]);

  const refresh = useCallback(async () => {
    const granted = await hasAudioPermission();
    if (granted) {
      setPermissionStatus('granted');
      await loadFiles();
    } else {
      setPermissionStatus('denied');
      setFiles([]);
      setLoading(false);
    }
  }, [loadFiles]);

  // Check permission and ask automatically on first launch.
  useEffect(() => {
    let active = true;

    (async () => {
      const granted = await hasAudioPermission();
      if (!active) return;

      if (granted) {
        setPermissionStatus('granted');
        await loadFiles();
        return;
      }

      const result = await requestAudioPermissions();
      if (!active) return;

      if (result) {
        setPermissionStatus('granted');
        await loadFiles();
      } else {
        setPermissionStatus('denied');
        setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [loadFiles]);

  // Re-check after the user returns from system settings.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextState => {
      const previousState = appState.current;
      appState.current = nextState;

      if (
        (previousState === 'background' || previousState === 'inactive') &&
        nextState === 'active'
      ) {
        refresh();
      }
    });

    return () => subscription.remove();
  }, [refresh]);

  const value = useMemo<AudioLibraryContextValue>(
    () => ({
      files,
      loading,
      error,
      permissionStatus,
      songSort,
      toggleSongSort,
      requestPermission,
      refresh,
    }),
    [
      files,
      loading,
      error,
      permissionStatus,
      songSort,
      toggleSongSort,
      requestPermission,
      refresh,
    ],
  );

  return (
    <AudioLibraryContext.Provider value={value}>
      {children}
    </AudioLibraryContext.Provider>
  );
}

export function useAudioLibrary(): AudioLibraryContextValue {
  const context = useContext(AudioLibraryContext);
  if (!context) {
    throw new Error(
      'useAudioLibrary must be used within an AudioLibraryProvider',
    );
  }
  return context;
}
