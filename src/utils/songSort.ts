import type { DeviceAudioFile } from '../native/AudioLibrary';

export type SongSortDirection = 'az' | 'za';

const normalizeSortText = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();

const compareText = (left: string, right: string): number => {
  const a = normalizeSortText(left);
  const b = normalizeSortText(right);
  if (a === b) return 0;
  return a < b ? -1 : 1;
};

/**
 * Sorts songs by title, then artist, then id so every queue stays stable
 * regardless of the order files were returned from the device.
 */
export function sortAudioFiles(
  files: DeviceAudioFile[],
  direction: SongSortDirection = 'az',
): DeviceAudioFile[] {
  const factor = direction === 'az' ? 1 : -1;

  return [...files].sort((a, b) => {
    const byTitle = compareText(a.title, b.title);
    if (byTitle !== 0) return byTitle * factor;

    const byArtist = compareText(a.artist, b.artist);
    if (byArtist !== 0) return byArtist * factor;

    return compareText(a.id, b.id) * factor;
  });
}
