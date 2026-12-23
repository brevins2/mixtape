import type { DeviceAudioFile } from '../native/AudioLibrary';
import type { MixTrack } from '../type/mix';
import { MOOD_PRESETS, type MoodId, type MoodPreset } from './moodPresets';

export const MOOD_MATCH_LIMIT = 20;

export type MoodMixes = Record<MoodId, MixTrack[]>;

type IndexedFile = {
  file: DeviceAudioFile;
  index: number;
  genre: string;
  searchText: string;
};

type NormalizedPreset = {
  genreKeywords: string[];
  textKeywords: string[];
};

const normalize = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const normalizeKeywords = (keywords: string[]): string[] =>
  Array.from(
    new Set(keywords.map(normalize).filter(keyword => keyword.length > 0)),
  );

const containsPhrase = (haystack: string, phrase: string): boolean =>
  ` ${haystack} `.includes(` ${phrase} `);

const preparePreset = (preset: MoodPreset): NormalizedPreset => ({
  genreKeywords: normalizeKeywords(preset.genreKeywords),
  textKeywords: normalizeKeywords(preset.textKeywords),
});

const indexFiles = (files: DeviceAudioFile[]): IndexedFile[] => {
  const seenIds = new Set<string>();
  const indexed: IndexedFile[] = [];

  files.forEach((file, index) => {
    if (seenIds.has(file.id)) return;
    seenIds.add(file.id);
    indexed.push({
      file,
      index,
      genre: normalize(file.genre ?? ''),
      searchText: normalize(`${file.title} ${file.artist}`),
    });
  });

  return indexed;
};

const scoreFile = (file: IndexedFile, preset: NormalizedPreset): number => {
  let score = 0;

  for (const keyword of preset.genreKeywords) {
    if (containsPhrase(file.genre, keyword)) score += 4;
  }

  for (const keyword of preset.textKeywords) {
    if (containsPhrase(file.searchText, keyword)) score += 2;
  }

  return score;
};

const toMixTrack = (file: DeviceAudioFile): MixTrack => ({
  id: file.id,
  title: file.title,
  artist: file.artist,
  uri: file.uri,
  durationSec: file.durationSec,
  playMode: 'full',
  customDurationSec: 0,
  startOffsetSec: 0,
});

/**
 * Builds a queue for every preset from the device library.
 * Regular presets only receive songs that match their genre or text keywords;
 * the catch-all preset collects every song that matches no regular preset.
 */
export function buildMoodMixes(
  files: DeviceAudioFile[],
  limit: number = MOOD_MATCH_LIMIT,
): MoodMixes {
  const indexedFiles = indexFiles(files);
  const cap = Math.max(0, Math.floor(limit));
  const mixes = {} as MoodMixes;

  const matchedIds = new Set<string>();

  for (const preset of MOOD_PRESETS) {
    if (preset.isCatchAll) continue;

    const normalizedPreset = preparePreset(preset);
    const matches = indexedFiles
      .map(file => ({ file, score: scoreFile(file, normalizedPreset) }))
      .filter(match => match.score > 0)
      .sort((a, b) => b.score - a.score || a.file.index - b.file.index);
    matches.forEach(match => matchedIds.add(match.file.file.id));
    mixes[preset.id] = matches
      .slice(0, cap)
      .map(match => toMixTrack(match.file.file));
  }

  for (const preset of MOOD_PRESETS) {
    if (!preset.isCatchAll) continue;

    mixes[preset.id] = indexedFiles
      .filter(file => !matchedIds.has(file.file.id))
      .slice(0, cap)
      .map(file => toMixTrack(file.file));
  }

  return mixes;
}
