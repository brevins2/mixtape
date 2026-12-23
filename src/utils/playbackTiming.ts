import type { MixTrack } from '../type/mix';

export type TrackPlaybackWindow = {
  startSec: number;
  endSec: number;
  fullDurationSec: number;
  durationSec: number;
  isTimed: boolean;
};

const toFiniteSec = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : 0;

export function getTrackStartOffsetSec(track: MixTrack): number {
  return toFiniteSec(track.startOffsetSec);
}

export function clampStartOffsetSec(
  startSec: number,
  durationSec: number,
): number {
  const safeStart = toFiniteSec(startSec);
  const safeDuration = toFiniteSec(durationSec);
  const maxStart = Math.max(0, Math.floor(safeDuration) - 1);
  return Math.min(Math.floor(safeStart), maxStart);
}

/**
 * Resolves the actual section of a track that should play.
 *
 * The timer value is a playback duration measured from the selected start
 * offset. A start offset of 0 keeps the legacy behavior where the timer value
 * is also the absolute end timestamp in the song.
 */
export function getTrackPlaybackWindow(
  track: MixTrack,
  reportedDurationSec = 0,
): TrackPlaybackWindow {
  const fullDurationSec = Math.max(
    toFiniteSec(reportedDurationSec),
    toFiniteSec(track.durationSec),
    1,
  );
  const startSec = Math.min(
    getTrackStartOffsetSec(track),
    Math.max(0, fullDurationSec - 1),
  );
  const isTimed =
    track.playMode === 'timer' && toFiniteSec(track.customDurationSec) > 0;
  const endSec = isTimed
    ? Math.min(fullDurationSec, startSec + toFiniteSec(track.customDurationSec))
    : fullDurationSec;

  return {
    startSec,
    endSec,
    fullDurationSec,
    durationSec: Math.max(0, endSec - startSec),
    isTimed,
  };
}
