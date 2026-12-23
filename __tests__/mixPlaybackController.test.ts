import type { MixTrack } from '../src/type/mix';

type ProgressListener = (event: {
  track: number;
  position: number;
  duration: number;
}) => void;
type ActiveTrackListener = (event: { index?: number }) => void;

const mockListeners: Record<string, Array<(...args: any[]) => void>> = {};
const mockSetVolume = jest.fn((_volume: number) => Promise.resolve());
const mockSeekTo = jest.fn((_position: number) => Promise.resolve());
const mockSkipToNext = jest.fn(() => Promise.resolve());
const mockPlay = jest.fn(() => Promise.resolve());

jest.mock('react-native-track-player', () => ({
  __esModule: true,
  default: {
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
    setVolume: (volume: number) => mockSetVolume(volume),
    seekTo: (position: number) => mockSeekTo(position),
    skipToNext: () => mockSkipToNext(),
    skip: jest.fn(() => Promise.resolve()),
    play: () => mockPlay(),
  },
  Event: {
    PlaybackProgressUpdated: 'playback-progress-updated',
    PlaybackActiveTrackChanged: 'playback-active-track-changed',
  },
}));

import {
  setMixTransition,
  startMixPlaybackController,
  stopMixPlaybackController,
} from '../src/services/mixPlaybackController';

const makeTrack = (overrides: Partial<MixTrack> = {}): MixTrack => ({
  id: 'track-1',
  title: 'Song',
  artist: 'Artist',
  uri: 'file:///song.mp3',
  durationSec: 100,
  playMode: 'full',
  customDurationSec: 0,
  ...overrides,
});

const emitProgress = (position: number, duration = 100) => {
  const listeners = (mockListeners['playback-progress-updated'] ||
    []) as ProgressListener[];
  for (const listener of listeners) {
    listener({ track: 0, position, duration });
  }
};

const emitActiveTrackChange = (index: number) => {
  const listeners = (mockListeners['playback-active-track-changed'] ||
    []) as ActiveTrackListener[];
  for (const listener of listeners) {
    listener({ index });
  }
};

describe('mixPlaybackController', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    stopMixPlaybackController();
  });

  afterEach(() => {
    stopMixPlaybackController();
  });

  test('uses the selected transition even when fallback fadeOutSec is the 3s default', () => {
    startMixPlaybackController([makeTrack()], 'fade-10', 3);

    // 5 seconds remaining: fade-10 should be at 0.5, while smooth 3s would
    // still be at full volume.
    emitProgress(95);

    expect(mockSetVolume).toHaveBeenCalledWith(0.5);
  });

  test('changing transition while playing changes the active volume curve', () => {
    startMixPlaybackController([makeTrack()], 'fade-3', 3);
    emitProgress(98); // 2s remaining
    expect(mockSetVolume).toHaveBeenLastCalledWith(2 / 3);

    mockSetVolume.mockClear();
    setMixTransition('ease-out-3', 3);
    emitProgress(98); // same 2s remaining
    expect(mockSetVolume).toHaveBeenLastCalledWith(
      Math.pow(2 / 3, 1.8),
    );
  });

  test('switching to no transition restores full volume immediately', () => {
    startMixPlaybackController([makeTrack()], 'fade-3', 3);
    emitProgress(99);
    expect(mockSetVolume).toHaveBeenLastCalledWith(1 / 3);

    mockSetVolume.mockClear();
    setMixTransition('none', 0);

    expect(mockSetVolume).toHaveBeenCalledWith(1);
  });

  test('applies the selected fade window to timed songs before auto-skip', () => {
    const timedTrack = makeTrack({
      playMode: 'timer',
      customDurationSec: 30,
    });
    startMixPlaybackController([timedTrack], 'fade-10', 10);

    // 5 seconds before the 30s timer: longer effect fades, quick fade waits.
    emitProgress(25);
    expect(mockSetVolume).toHaveBeenLastCalledWith(0.5);

    mockSetVolume.mockClear();
    stopMixPlaybackController();
    startMixPlaybackController([timedTrack], 'fade-1-5', 3);
    emitProgress(25);
    expect(mockSetVolume).not.toHaveBeenCalled();
  });

  test('seeks each newly active song to its start offset', () => {
    const tracks = [
      makeTrack({ id: 'a', startOffsetSec: 50 }),
      makeTrack({ id: 'b', startOffsetSec: 20 }),
    ];
    startMixPlaybackController(tracks, 'fade-3', 3);

    emitActiveTrackChange(1);
    expect(mockSeekTo).toHaveBeenCalledWith(20);

    mockSeekTo.mockClear();
    emitActiveTrackChange(0);
    expect(mockSeekTo).toHaveBeenCalledWith(50);
  });

  test('auto-skips a timed song from its start offset after the timer length', async () => {
    const tracks = [
      makeTrack({ playMode: 'timer', customDurationSec: 30, startOffsetSec: 50 }),
      makeTrack({ id: 'track-2', durationSec: 100 }),
    ];
    startMixPlaybackController(tracks, 'fade-3', 3);

    emitProgress(50.5);
    emitProgress(70);
    expect(mockSkipToNext).not.toHaveBeenCalled();

    emitProgress(79.95);
    await new Promise<void>(resolve => setTimeout(() => resolve(), 0));
    expect(mockSkipToNext).toHaveBeenCalledTimes(1);
    expect(mockPlay).toHaveBeenCalled();
  });

  test('restarts a single timed song at its start offset', async () => {
    const track = makeTrack({
      playMode: 'timer',
      customDurationSec: 10,
      startOffsetSec: 50,
    });
    startMixPlaybackController([track], 'fade-3', 3);

    emitProgress(50.5);
    emitProgress(59.95);
    await new Promise<void>(resolve => setTimeout(() => resolve(), 0));

    expect(mockSeekTo).toHaveBeenLastCalledWith(50);
  });
});
