import {
  DEFAULT_MIX_TRANSITION,
  MIX_TRANSITIONS,
  getMixTransition,
  resolveMixTransition,
  transitionFromFadeOutSec,
  transitionVolume,
} from '../src/utils/mixTransition';

describe('mix transitions', () => {
  test('a selected transition id always wins over a fallback duration', () => {
    for (const option of MIX_TRANSITIONS) {
      expect(resolveMixTransition(option.id, 3)).toBe(option.id);
      expect(resolveMixTransition(option.id, 0)).toBe(option.id);
      expect(resolveMixTransition(option.id, 10)).toBe(option.id);
    }
  });

  test('resolves defaults and legacy fadeOutSec values when no id is stored', () => {
    expect(resolveMixTransition(undefined, undefined)).toBe(
      DEFAULT_MIX_TRANSITION,
    );
    expect(resolveMixTransition(undefined, 0)).toBe('none');
    expect(resolveMixTransition(undefined, 1.5)).toBe('fade-1-5');
    expect(resolveMixTransition(undefined, 3)).toBe('fade-3');
    expect(resolveMixTransition(undefined, 5)).toBe('fade-5');
    expect(resolveMixTransition(undefined, 10)).toBe('fade-10');
    expect(resolveMixTransition('not-a-transition', 5)).toBe('fade-5');
    expect(resolveMixTransition('not-a-transition', undefined)).toBe(
      DEFAULT_MIX_TRANSITION,
    );
    expect(transitionFromFadeOutSec(3)).toBe('fade-3');
  });

  test('each selectable effect produces a distinct volume curve', () => {
    const volumes = MIX_TRANSITIONS.map(option =>
      option.id === 'none'
        ? transitionVolume(option.id, 0.5)
        : transitionVolume(option.id, 1),
    );

    expect(new Set(volumes).size).toBe(MIX_TRANSITIONS.length);
  });

  test('fade lengths affect different windows of the end of a track', () => {
    expect(transitionVolume('fade-1-5', 2)).toBe(1);
    expect(transitionVolume('fade-3', 2)).toBeCloseTo(2 / 3);
    expect(transitionVolume('fade-5', 2)).toBeCloseTo(0.4);
    expect(transitionVolume('fade-10', 2)).toBeCloseTo(0.2);
    expect(transitionVolume('none', 0.2)).toBe(1);
  });

  test('ease curves differ from a linear fade', () => {
    const linear = transitionVolume('fade-3', 1);
    const easeIn = transitionVolume('ease-in-3', 1);
    const easeOut = transitionVolume('ease-out-3', 1);

    expect(easeIn).toBeGreaterThan(linear);
    expect(easeOut).toBeLessThan(linear);
  });

  test('getMixTransition falls back to the default option', () => {
    expect(getMixTransition('ease-in-3').id).toBe('ease-in-3');
    expect(getMixTransition('missing').id).toBe(DEFAULT_MIX_TRANSITION);
    expect(getMixTransition(undefined).id).toBe(DEFAULT_MIX_TRANSITION);
  });
});
