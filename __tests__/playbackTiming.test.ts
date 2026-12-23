import type { MixTrack } from '../src/type/mix';
import {
  clampStartOffsetSec,
  getTrackPlaybackWindow,
  getTrackStartOffsetSec,
} from '../src/utils/playbackTiming';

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

describe('playbackTiming', () => {
  test('legacy tracks without a start offset still begin at 0', () => {
    const legacy = makeTrack();
    delete legacy.startOffsetSec;

    expect(getTrackStartOffsetSec(legacy)).toBe(0);
    expect(getTrackPlaybackWindow(legacy)).toMatchObject({
      startSec: 0,
      endSec: 100,
      durationSec: 100,
      isTimed: false,
    });
  });

  test('full songs play from the start offset to the end', () => {
    const track = makeTrack({ startOffsetSec: 50 });

    expect(getTrackPlaybackWindow(track)).toMatchObject({
      startSec: 50,
      endSec: 100,
      durationSec: 50,
      isTimed: false,
    });
  });

  test('timers measure play length from the start offset', () => {
    const track = makeTrack({
      startOffsetSec: 50,
      playMode: 'timer',
      customDurationSec: 30,
    });

    expect(getTrackPlaybackWindow(track)).toMatchObject({
      startSec: 50,
      endSec: 80,
      durationSec: 30,
      isTimed: true,
    });
  });

  test('timers clamp to the end of the song', () => {
    const track = makeTrack({
      startOffsetSec: 60,
      playMode: 'timer',
      customDurationSec: 60,
    });

    expect(getTrackPlaybackWindow(track)).toMatchObject({
      startSec: 60,
      endSec: 100,
      durationSec: 40,
      isTimed: true,
    });
  });

  test('clamps start offsets beyond the end of a song', () => {
    expect(clampStartOffsetSec(150, 100)).toBe(99);
    expect(clampStartOffsetSec(50, 100)).toBe(50);
    expect(clampStartOffsetSec(-5, 100)).toBe(0);
    expect(clampStartOffsetSec(50, 0)).toBe(0);
    expect(
      getTrackPlaybackWindow(makeTrack({ startOffsetSec: 150 })),
    ).toMatchObject({
      startSec: 99,
      endSec: 100,
      durationSec: 1,
    });
  });
});
