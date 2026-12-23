import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import TrackPlayer from 'react-native-track-player';
import type { MixTrack } from '../src/type/mix';

type ProgressListener = (event: {
  track: number;
  position: number;
  duration: number;
}) => void;

const mockListeners: Record<string, Array<(...args: any[]) => void>> = {};

jest.mock('react-native-track-player', () => {
  const player = {
    setupPlayer: jest.fn(() => Promise.resolve()),
    updateOptions: jest.fn(() => Promise.resolve()),
    setRepeatMode: jest.fn(() => Promise.resolve()),
    getState: jest.fn(() => Promise.resolve('playing')),
    reset: jest.fn(() => Promise.resolve()),
    add: jest.fn(() => Promise.resolve()),
    setVolume: jest.fn((_volume: number) => Promise.resolve()),
    skip: jest.fn(() => Promise.resolve()),
    play: jest.fn(() => Promise.resolve()),
    pause: jest.fn(() => Promise.resolve()),
    stop: jest.fn(() => Promise.resolve()),
    seekTo: jest.fn(() => Promise.resolve()),
    skipToNext: jest.fn(() => Promise.resolve()),
    addEventListener: jest.fn(
      (event: string, listener: (...args: any[]) => void) => {
        const list = (mockListeners[event] ||= []);
        list.push(listener);
        return {
          remove: () => {
            const index = list.indexOf(listener);
            if (index >= 0) list.splice(index, 1);
          },
        };
      },
    ),
  };

  return {
    __esModule: true,
    default: player,
    RepeatMode: { Queue: 0 },
    State: {
      None: 'none',
      Stopped: 'stopped',
      Ended: 'ended',
      Error: 'error',
      Playing: 'playing',
    },
    Event: {
      PlaybackProgressUpdated: 'playback-progress-updated',
      PlaybackActiveTrackChanged: 'playback-active-track-changed',
    },
    AppKilledPlaybackBehavior: {
      StopPlaybackAndRemoveNotification: 'stop',
    },
    Capability: {
      Play: 1,
      Pause: 2,
      Stop: 3,
      SkipToNext: 4,
      SkipToPrevious: 5,
      SeekTo: 6,
    },
  };
});

import { PlaybackProvider, usePlayback } from '../src/context/PlaybackContext';

type PlaybackContextValue = ReturnType<typeof usePlayback>;

const playerMock = TrackPlayer as unknown as {
  reset: jest.Mock;
  add: jest.Mock;
  setVolume: jest.Mock;
  seekTo: jest.Mock;
};

const makeTrack = (overrides: Partial<MixTrack> = {}): MixTrack => ({
  id: 'track-1',
  title: 'Song',
  artist: 'Artist',
  uri: 'file:///song.mp3',
  durationSec: 100,
  playMode: 'full',
  customDurationSec: 0,
  startOffsetSec: 0,
  ...overrides,
});

const emitProgress = (position: number, duration = 100) => {
  const listeners = (mockListeners['playback-progress-updated'] ||
    []) as ProgressListener[];
  for (const listener of listeners) {
    listener({ track: 0, position, duration });
  }
};

describe('PlaybackProvider transition handling', () => {
  let captured: PlaybackContextValue | undefined;

  function Probe() {
    captured = usePlayback();
    return null;
  }

  beforeEach(() => {
    jest.clearAllMocks();
    captured = undefined;
    Object.keys(mockListeners).forEach(key => delete mockListeners[key]);
  });

  test('starting an already-live mix with a new transition applies it without reloading the queue', async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
      true;
    let renderer: ReactTestRenderer | undefined;
    await act(async () => {
      renderer = create(
        <PlaybackProvider>
          <Probe />
        </PlaybackProvider>,
      );
    });

    const tracks = [makeTrack()];
    await act(async () => {
      await captured?.startPlayback({
        tracks,
        title: 'Mix',
        mixId: 'mix-1',
        fadeOutSec: 3,
        transition: 'fade-3',
        startIndex: 0,
      });
    });
    expect(captured?.session?.transition).toBe('fade-3');

    await act(async () => {
      await captured?.startPlayback({
        tracks,
        title: 'Mix',
        mixId: 'mix-1',
        fadeOutSec: 10,
        transition: 'fade-10',
        startIndex: 0,
      });
    });

    expect(captured?.session?.transition).toBe('fade-10');
    expect(captured?.session?.fadeOutSec).toBe(10);
    expect(playerMock.reset).toHaveBeenCalledTimes(1);
    expect(playerMock.add).toHaveBeenCalledTimes(1);

    playerMock.setVolume.mockClear();
    emitProgress(95); // 5s remaining: fade-10 applies, smooth 3s would not.
    expect(playerMock.setVolume).toHaveBeenCalledWith(0.5);

    await act(async () => {
      await captured?.resetPlayback();
    });
    await act(async () => {
      renderer?.unmount();
    });
  });

  test('seeks the initial song to its start offset and reloads when the offset changes', async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
      true;
    let renderer: ReactTestRenderer | undefined;
    await act(async () => {
      renderer = create(
        <PlaybackProvider>
          <Probe />
        </PlaybackProvider>,
      );
    });

    await act(async () => {
      await captured?.startPlayback({
        tracks: [makeTrack({ startOffsetSec: 50 })],
        title: 'Mix',
        mixId: 'mix-offset',
        fadeOutSec: 3,
        transition: 'fade-3',
        startIndex: 0,
      });
    });
    expect(playerMock.seekTo).toHaveBeenLastCalledWith(50);
    expect(captured?.session?.tracks[0].startOffsetSec).toBe(50);

    playerMock.reset.mockClear();
    playerMock.add.mockClear();
    playerMock.seekTo.mockClear();
    await act(async () => {
      await captured?.startPlayback({
        tracks: [makeTrack({ startOffsetSec: 20 })],
        title: 'Mix',
        mixId: 'mix-offset',
        fadeOutSec: 3,
        transition: 'fade-3',
        startIndex: 0,
      });
    });
    expect(playerMock.reset).toHaveBeenCalledTimes(1);
    expect(playerMock.add).toHaveBeenCalledTimes(1);
    expect(playerMock.seekTo).toHaveBeenLastCalledWith(20);

    await act(async () => {
      await captured?.resetPlayback();
    });
    await act(async () => {
      renderer?.unmount();
    });
  });
});
