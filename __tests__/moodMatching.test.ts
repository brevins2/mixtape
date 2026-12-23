import { buildMoodMixes, MOOD_MATCH_LIMIT } from '../src/moods/moodMatching';
import { MOOD_PRESETS } from '../src/moods/moodPresets';
import type { DeviceAudioFile } from '../src/native/AudioLibrary';

const makeFile = (
  input: Pick<DeviceAudioFile, 'id' | 'title'> & Partial<DeviceAudioFile>,
): DeviceAudioFile => ({
  artist: 'Test Artist',
  uri: `content://media/external/audio/media/${input.id}`,
  durationSec: 180,
  ...input,
});

describe('buildMoodMixes', () => {
  test('collects unmatched songs in the catch-all mood without padding other moods', () => {
    const mixes = buildMoodMixes([
      makeFile({ id: '1', title: 'Ordinary Day', artist: 'Nobody', genre: '' }),
      makeFile({ id: '2', title: 'Country Road', artist: 'Singer', genre: '' }),
    ]);

    expect(Object.keys(mixes).sort()).toEqual(
      MOOD_PRESETS.map(preset => preset.id).sort(),
    );
    for (const preset of MOOD_PRESETS) {
      if (preset.id === 'other-uncategorized') continue;
      if (preset.id === 'country-folk') continue;
      expect(mixes[preset.id]).toEqual([]);
    }
    expect(mixes['country-folk'].map(track => track.id)).toEqual(['2']);
    expect(mixes['other-uncategorized'].map(track => track.id)).toEqual(['1']);
  });

  test('catch-all mood holds only unmatched songs and respects its limit', () => {
    const files = Array.from({ length: 25 }, (_, index) =>
      makeFile({
        id: `unknown-${index}`,
        title: `Untitled Track ${index}`,
        artist: 'Unknown Artist',
        genre: '',
      }),
    );
    files.push(makeFile({ id: 'party', title: 'Party Anthem', artist: 'DJ' }));

    const mixes = buildMoodMixes(files, 5);
    expect(mixes['club-afrobeat-party'].map(track => track.id)).toEqual([
      'party',
    ]);
    expect(mixes['other-uncategorized'].map(track => track.id)).toEqual([
      'unknown-0',
      'unknown-1',
      'unknown-2',
      'unknown-3',
      'unknown-4',
    ]);
  });

  test('matches genre tags, titles, and artists while ranking genre higher', () => {
    const countryGenre = makeFile({
      id: 'country-genre',
      title: 'Back Home',
      artist: 'Someone',
      genre: 'Country',
    });
    const countryTitle = makeFile({
      id: 'country-title',
      title: 'Country Song',
      artist: 'Singer',
      genre: '',
    });
    const afrobeatTitle = makeFile({
      id: 'afrobeat-title',
      title: 'Afrobeat Fire',
      artist: 'Singer',
      genre: '',
    });
    const amapianoGenre = makeFile({
      id: 'amapiano-genre',
      title: 'Track Two',
      artist: 'Producer',
      genre: 'Amapiano',
    });
    const gospelSong = makeFile({
      id: 'gospel',
      title: 'House of the Lord',
      artist: 'Worship Crew',
      genre: '',
    });
    const rnbSong = makeFile({
      id: 'rnb',
      title: 'Untitled',
      artist: 'Voice',
      genre: 'R&B/Soul',
    });

    const mixes = buildMoodMixes([
      countryTitle,
      gospelSong,
      countryGenre,
      afrobeatTitle,
      amapianoGenre,
      rnbSong,
    ]);

    expect(mixes['country-folk'].map(track => track.id)).toEqual([
      'country-genre',
      'country-title',
    ]);
    expect(mixes['club-afrobeat-party'].map(track => track.id)).toEqual([
      'amapiano-genre',
      'afrobeat-title',
    ]);
    expect(mixes['gospel-inspirational'].map(track => track.id)).toEqual([
      'gospel',
    ]);
    expect(mixes['smooth-soul'].map(track => track.id)).toEqual(['rnb']);
  });

  test('normalizes accents, respects word boundaries, and deduplicates ids', () => {
    const accented = makeFile({
      id: 'accented',
      title: 'Coupé Décalé Party',
      artist: 'DJ',
      genre: '',
    });
    const slowdown = makeFile({
      id: 'slowdown',
      title: 'Slowdown',
      artist: 'Band',
      genre: '',
    });

    const mixes = buildMoodMixes([
      accented,
      { ...accented, title: 'Coupé Décalé Party (Copy)' },
      slowdown,
    ]);

    expect(mixes['club-afrobeat-party'].map(track => track.id)).toEqual([
      'accented',
    ]);
    expect(mixes['slow-chill']).toEqual([]);
  });

  test('caps results and preserves library order when scores tie', () => {
    const files = Array.from({ length: 25 }, (_, index) =>
      makeFile({
        id: `party-${index}`,
        title: `Party ${index}`,
        artist: 'Artist',
        genre: '',
      }),
    );

    const mixes = buildMoodMixes(files);
    const partyTracks = mixes['club-afrobeat-party'];

    expect(MOOD_MATCH_LIMIT).toBe(20);
    expect(partyTracks).toHaveLength(20);
    expect(partyTracks[0].id).toBe('party-0');
    expect(partyTracks[19].id).toBe('party-19');

    const limited = buildMoodMixes(files, 5);
    expect(limited['club-afrobeat-party'].map(track => track.id)).toEqual([
      'party-0',
      'party-1',
      'party-2',
      'party-3',
      'party-4',
    ]);
  });

  test('converts matched files into full-song mix tracks', () => {
    const file = makeFile({
      id: '1',
      title: 'Afrobeat Night',
      artist: 'DJ Test',
      genre: 'Afrobeat',
      durationSec: 215,
    });

    const track = buildMoodMixes([file])['club-afrobeat-party'][0];

    expect(track).toEqual({
      id: '1',
      title: 'Afrobeat Night',
      artist: 'DJ Test',
      uri: 'content://media/external/audio/media/1',
      durationSec: 215,
      playMode: 'full',
      customDurationSec: 0,
      startOffsetSec: 0,
    });
  });
});
