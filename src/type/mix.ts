export type MixTrack = {
  id: string;
  title: string;
  artist: string;
  uri: string;
  durationSec: number;
  playMode: 'full' | 'timer';
  customDurationSec: number; // Used when playMode === 'timer'
};

export type SavedMix = {
  id: string;
  name: string;
  tracks: MixTrack[];
  fadeOutSec: number; // e.g., 0, 3, or 5
};
