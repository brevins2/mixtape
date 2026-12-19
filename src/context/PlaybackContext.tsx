import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
import TrackPlayer, { RepeatMode, State } from 'react-native-track-player';
import type { MixTrack } from '../type/mix';
import { ensurePlayerReady } from '../services/player';
import {
  setMixFadeOut,
  startMixPlaybackController,
  stopMixPlaybackController,
} from '../services/mixPlaybackController';

export type PlaybackSession = {
  id: string;
  tracks: MixTrack[];
  title: string;
  mixId?: string;
  fadeOutSec: number;
  startIndex: number;
};

export type PlaybackStartInput = Omit<PlaybackSession, 'id'>;

type PlaybackContextValue = {
  session: PlaybackSession | null;
  startPlayback: (input: PlaybackStartInput) => Promise<void>;
  updateFadeOut: (enabled: boolean) => void;
};

const PlaybackContext = createContext<PlaybackContextValue | undefined>(
  undefined,
);

function buildSession(input: PlaybackStartInput): PlaybackSession | null {
  const tracks = input.tracks.filter(track => !!track.uri);
  if (tracks.length === 0) return null;

  const startIndex = Math.min(
    Math.max(0, Math.floor(input.startIndex || 0)),
    tracks.length - 1,
  );
  const trackKey = tracks
    .map(
      track =>
        `${track.id}|${track.uri}|${track.playMode}|${track.customDurationSec ?? 0}`,
    )
    .join('::');
  const id = `${input.mixId ?? 'phone'}::${input.title}::${startIndex}::${trackKey}`;

  return {
    ...input,
    tracks,
    startIndex,
    id,
  };
}

function toPlayerTrack(track: MixTrack) {
  return {
    id: track.id,
    url: track.uri,
    title: track.title,
    artist: track.artist,
    duration: track.durationSec,
  };
}

async function hasLiveQueue() {
  try {
    const state = await TrackPlayer.getState();
    return (
      state !== State.None &&
      state !== State.Stopped &&
      state !== State.Ended &&
      state !== State.Error
    );
  } catch {
    return false;
  }
}

export function PlaybackProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<PlaybackSession | null>(null);
  const sessionRef = useRef<PlaybackSession | null>(null);
  const loadRef = useRef<Promise<void> | null>(null);

  const clearSession = useCallback((id: string) => {
    if (sessionRef.current?.id === id) {
      sessionRef.current = null;
      setSession(null);
    }
  }, []);

  const startPlayback = useCallback(
    async (input: PlaybackStartInput) => {
      const next = buildSession(input);
      if (!next) return;

      // Wait for any in-flight load so two quick navigation events cannot
      // reset the same queue twice.
      if (loadRef.current) {
        try {
          await loadRef.current;
        } catch {
          // The failed load below clears its own session.
        }
      }

      if (sessionRef.current?.id === next.id && (await hasLiveQueue())) {
        // Re-opening the full player must not restart the current song.
        return;
      }

      sessionRef.current = next;
      setSession(next);

      const load = (async () => {
        await ensurePlayerReady();
        stopMixPlaybackController();
        await TrackPlayer.reset();
        await TrackPlayer.add(next.tracks.map(toPlayerTrack));
        await TrackPlayer.setVolume(1);
        await TrackPlayer.setRepeatMode(RepeatMode.Queue);
        if (next.startIndex > 0) {
          await TrackPlayer.skip(next.startIndex);
        }
        await TrackPlayer.play();
        startMixPlaybackController(next.tracks, next.fadeOutSec > 0);
        setMixFadeOut(next.fadeOutSec > 0);
      })();

      loadRef.current = load;
      try {
        await load;
      } catch (error) {
        clearSession(next.id);
        throw error;
      } finally {
        if (loadRef.current === load) {
          loadRef.current = null;
        }
      }
    },
    [clearSession],
  );

  const updateFadeOut = useCallback((enabled: boolean) => {
    const current = sessionRef.current;
    if (!current) return;
    const updated: PlaybackSession = {
      ...current,
      fadeOutSec: enabled ? current.fadeOutSec || 3 : 0,
    };
    sessionRef.current = updated;
    setSession(updated);
    setMixFadeOut(enabled);
  }, []);

  const value = useMemo<PlaybackContextValue>(
    () => ({ session, startPlayback, updateFadeOut }),
    [session, startPlayback, updateFadeOut],
  );

  return (
    <PlaybackContext.Provider value={value}>
      {children}
    </PlaybackContext.Provider>
  );
}

export function usePlayback(): PlaybackContextValue {
  const context = useContext(PlaybackContext);
  if (!context) {
    throw new Error('usePlayback must be used within a PlaybackProvider');
  }
  return context;
}
