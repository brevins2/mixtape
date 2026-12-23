import { sortAudioFiles } from '../src/utils/songSort';
import type { DeviceAudioFile } from '../src/native/AudioLibrary';

const makeFile = (
  input: Pick<DeviceAudioFile, 'id' | 'title'> & Partial<DeviceAudioFile>,
): DeviceAudioFile => ({
  artist: 'Artist',
  uri: `content://media/external/audio/media/${input.id}`,
  durationSec: 180,
  ...input,
});

describe('sortAudioFiles', () => {
  const songs = [
    makeFile({ id: '3', title: 'Zebra', artist: 'Zed' }),
    makeFile({ id: '1', title: 'apple', artist: 'Amy' }),
    makeFile({ id: '2', title: 'Café', artist: 'Cam' }),
  ];

  test('sorts A-Z by title regardless of file order', () => {
    expect(sortAudioFiles(songs, 'az').map(file => file.id)).toEqual([
      '1',
      '2',
      '3',
    ]);
    expect(sortAudioFiles([...songs].reverse(), 'az').map(file => file.id)).toEqual(
      ['1', '2', '3'],
    );
  });

  test('sorts Z-A by title when requested', () => {
    expect(sortAudioFiles(songs, 'za').map(file => file.id)).toEqual([
      '3',
      '2',
      '1',
    ]);
  });

  test('orders ties by artist and then id so the order is deterministic', () => {
    const tied = [
      makeFile({ id: 'b', title: 'Same', artist: 'Zed' }),
      makeFile({ id: 'a', title: 'Same', artist: 'Amy' }),
      makeFile({ id: 'c', title: 'Same', artist: 'Amy' }),
    ];

    expect(sortAudioFiles(tied).map(file => file.id)).toEqual(['a', 'c', 'b']);
  });
});
