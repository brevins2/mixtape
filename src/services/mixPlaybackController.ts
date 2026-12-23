import TrackPlayer, { Event } from 'react-native-track-player';
import type { MixTrack } from '../type/mix';
import {
  resolveMixTransition,
  transitionVolume,
  type MixTransitionId,
} from '../utils/mixTransition';
import { getTrackPlaybackWindow } from '../utils/playbackTiming';

let controllerActive = false;
let activeTracks: MixTrack[] = [];
let transitionId: MixTransitionId = 'fade-3';
let lastVolume = 1;
let armedIndex = -1;
let skipInFlight = false;
let subscriptions: Array<{ remove: () => void }> = [];

/**
 * Runs queued-mix timing, auto-skip, and smooth fade-out using native player
 * events (not JS timers) so it keeps working while the app is backgrounded or
 * the screen is locked.
 */
export function startMixPlaybackController(
  tracks: MixTrack[],
  initialTransition: string | undefined,
  fallbackFadeOutSec?: number,
) {
  stopMixPlaybackController();
  activeTracks = tracks;
  transitionId = resolveMixTransition(initialTransition, fallbackFadeOutSec);
  lastVolume = 1;
  armedIndex = -1;
  skipInFlight = false;
  controllerActive = true;

  subscriptions = [
    TrackPlayer.addEventListener(Event.PlaybackProgressUpdated, async data => {
      if (!controllerActive) return;
      try {
        await tick(data);
      } catch {
        // Ignore transient player errors; next progress event will retry.
      }
    }),
    TrackPlayer.addEventListener(
      Event.PlaybackActiveTrackChanged,
      event => {
        if (!controllerActive) return;
        // New track: disarm until we observe it near start.
        armedIndex = -1;
        skipInFlight = false;
        if (lastVolume !== 1) {
          lastVolume = 1;
          TrackPlayer.setVolume(1).catch(() => {});
        }
        const nextIndex =
          typeof event.index === 'number' ? event.index : -1;
        const nextTrack = activeTracks[nextIndex];
        if (!nextTrack) return;
        const startSec = getTrackPlaybackWindow(nextTrack).startSec;
        if (startSec > 0) {
          TrackPlayer.seekTo(startSec).catch(() => {});
        }
      },
    ),
  ];
}

export function stopMixPlaybackController() {
  controllerActive = false;
  for (const sub of subscriptions) {
    try {
      sub.remove();
    } catch {
      // ignore
    }
  }
  subscriptions = [];
  activeTracks = [];
  armedIndex = -1;
  skipInFlight = false;
}

export function setMixTransition(
  nextTransition: string | undefined,
  fallbackFadeOutSec?: number,
) {
  transitionId = resolveMixTransition(nextTransition, fallbackFadeOutSec);
  if (transitionId === 'none' && lastVolume !== 1) {
    lastVolume = 1;
    TrackPlayer.setVolume(1).catch(() => {});
  }
}

async function tick(event: {
  position: number;
  duration: number;
  track: number;
}) {
  if (!controllerActive || activeTracks.length === 0) return;

  // Prefer the event's own track/position/duration. getProgress() can briefly
  // return stale values while the native player is switching tracks, which
  // caused immediate or duplicate skips.
  const activeIndex =
    typeof event.track === 'number' &&
    event.track >= 0 &&
    event.track < activeTracks.length
      ? event.track
      : 0;
  const track = activeTracks[activeIndex];
  if (!track) return;

  const playbackWindow = getTrackPlaybackWindow(
    track,
    event.duration || 0,
  );
  const { startSec, endSec: targetSec, isTimed } = playbackWindow;
  const position = Math.max(0, event.position || 0);

  const remaining = targetSec - position;
  const desiredVolume = transitionVolume(transitionId, remaining);
  if (Math.abs(desiredVolume - lastVolume) > 0.02) {
    lastVolume = desiredVolume;
    TrackPlayer.setVolume(desiredVolume).catch(() => {});
  }

  if (!isTimed) {
    armedIndex = -1;
    return;
  }

  // Only arm after observing this track near its start, preventing stale
  // progress from a previous track from skipping multiple songs.
  if (position < targetSec - 0.5 || position <= startSec + 0.5) {
    armedIndex = activeIndex;
    return;
  }
  if (
    armedIndex !== activeIndex ||
    skipInFlight ||
    position < targetSec - 0.1
  ) {
    return;
  }

  skipInFlight = true;
  armedIndex = -1;
  try {
    if (activeTracks.length <= 1) {
      await TrackPlayer.seekTo(startSec);
    } else {
      try {
        await TrackPlayer.skipToNext();
      } catch {
        await TrackPlayer.skip((activeIndex + 1) % activeTracks.length);
      }
    }
    lastVolume = 1;
    await TrackPlayer.setVolume(1);
    await TrackPlayer.play();
  } catch {
    // Allow retry on next progress event.
    armedIndex = activeIndex;
  } finally {
    skipInFlight = false;
  }
}
