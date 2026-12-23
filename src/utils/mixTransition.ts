export type MixTransitionId =
  | 'none'
  | 'fade-1-5'
  | 'fade-3'
  | 'fade-5'
  | 'fade-10'
  | 'ease-in-3'
  | 'ease-out-3';

export type MixTransitionOption = {
  id: MixTransitionId;
  label: string;
  shortLabel: string;
  durationSec: number;
  curve: 'linear' | 'easeIn' | 'easeOut';
};

export const MIX_TRANSITIONS: MixTransitionOption[] = [
  { id: 'none', label: 'No transition', shortLabel: 'Off', durationSec: 0, curve: 'linear' },
  { id: 'fade-1-5', label: 'Quick fade (1.5s)', shortLabel: 'Quick 1.5s', durationSec: 1.5, curve: 'linear' },
  { id: 'fade-3', label: 'Smooth fade (3s)', shortLabel: 'Smooth 3s', durationSec: 3, curve: 'linear' },
  { id: 'fade-5', label: 'Long fade (5s)', shortLabel: 'Long 5s', durationSec: 5, curve: 'linear' },
  { id: 'fade-10', label: 'Extra long fade (10s)', shortLabel: 'Extra long 10s', durationSec: 10, curve: 'linear' },
  { id: 'ease-in-3', label: 'Ease-in fade (3s)', shortLabel: 'Ease-in 3s', durationSec: 3, curve: 'easeIn' },
  { id: 'ease-out-3', label: 'Ease-out fade (3s)', shortLabel: 'Ease-out 3s', durationSec: 3, curve: 'easeOut' },
];

export const DEFAULT_MIX_TRANSITION: MixTransitionId = 'fade-3';

export function getMixTransition(id: string | undefined | null): MixTransitionOption {
  return MIX_TRANSITIONS.find(option => option.id === id) ?? MIX_TRANSITIONS.find(o => o.id === DEFAULT_MIX_TRANSITION)!;
}

export function transitionFromFadeOutSec(fadeOutSec: number | undefined): MixTransitionId {
  if (!fadeOutSec || fadeOutSec <= 0) return 'none';
  if (fadeOutSec <= 2) return 'fade-1-5';
  if (fadeOutSec <= 3) return 'fade-3';
  if (fadeOutSec <= 5) return 'fade-5';
  return 'fade-10';
}

export function resolveMixTransition(
  transition: string | undefined,
  fadeOutSec: number | undefined,
): MixTransitionId {
  if (transition && MIX_TRANSITIONS.some(option => option.id === transition)) {
    return transition as MixTransitionId;
  }
  // Only fall back to the legacy duration when an explicit transition id is
  // absent/invalid. A valid id must never be overwritten by a stale duration.
  if (fadeOutSec !== undefined) return transitionFromFadeOutSec(fadeOutSec);
  return DEFAULT_MIX_TRANSITION;
}

export function transitionVolume(
  transitionId: MixTransitionId,
  remainingSec: number,
): number {
  const option = getMixTransition(transitionId);
  if (option.durationSec <= 0 || remainingSec <= 0) return 1;
  if (remainingSec > option.durationSec) return 1;
  const t = Math.max(0, Math.min(1, remainingSec / option.durationSec));
  let curved = t;
  switch (option.curve) {
    case 'easeIn':
      // Holds volume a bit longer, then drops faster near the end.
      curved = Math.pow(t, 0.55);
      break;
    case 'easeOut':
      // Drops earlier, then tails off gently.
      curved = Math.pow(t, 1.8);
      break;
    case 'linear':
    default:
      curved = t;
  }
  return Math.max(0.02, curved);
}
