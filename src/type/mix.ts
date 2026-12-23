export type MixTrack = {
  id: string;
  title: string;
  artist: string;
  uri: string;
  durationSec: number;
  playMode: 'full' | 'timer';
  customDurationSec: number; // Used when playMode === 'timer'
  startOffsetSec?: number; // Position where playback starts; missing = 0
};

export type SavedMix = {
  id: string;
  name: string;
  tracks: MixTrack[];
  fadeOutSec: number; // e.g., 0, 3, or 5
  transition?: string; // transition id, e.g. "fade-3", "ease-in-3", "none"
};
