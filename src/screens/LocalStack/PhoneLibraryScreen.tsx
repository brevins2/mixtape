import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { LocalStackParamList } from '../LocalScreen';
import type { MixTrack } from '../../type/mix';
import { ThemeColors, useTheme } from '../../theme/ThemeContext';
import { useAudioLibrary } from '../../context/AudioLibraryContext';
import { useMixes } from '../../context/MixesContext';
import { usePlayback } from '../../context/PlaybackContext';
import type { DeviceAudioFile } from '../../native/AudioLibrary';
import { sortAudioFiles } from '../../utils/songSort';

type Props = NativeStackScreenProps<LocalStackParamList, 'PhoneLibrary'>;

const formatTime = (sec: number) => {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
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

export default function PhoneLibraryScreen({ navigation, route }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const {
    mode,
    mixId,
    mixName,
    tracks: routeTracks,
    transition: routeTransition,
  } = route.params;
  const {
    files,
    loading,
    error,
    permissionStatus,
    songSort,
    toggleSongSort,
    requestPermission,
    refresh,
  } = useAudioLibrary();
  const { getMix } = useMixes();
  const { session } = usePlayback();
  const [query, setQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});

  const currentMix = mixId ? getMix(mixId) : undefined;
  const existingTracks = useMemo(
    () => routeTracks ?? currentMix?.tracks ?? [],
    [routeTracks, currentMix],
  );
  const existingKeys = useMemo(
    () => new Set(existingTracks.map(track => track.uri || track.id)),
    [existingTracks],
  );

  const sortedFiles = useMemo(
    () => sortAudioFiles(files, songSort),
    [files, songSort],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sortedFiles;
    return sortedFiles.filter(
      f =>
        f.title.toLowerCase().includes(q) ||
        f.artist.toLowerCase().includes(q),
    );
  }, [sortedFiles, query]);

  const selectedCount = useMemo(
    () => Object.values(selectedIds).filter(Boolean).length,
    [selectedIds],
  );

  const isAlreadyAdded = (file: DeviceAudioFile) =>
    mode === 'pick' && existingKeys.has(file.uri || file.id);

  const toggleSelect = (file: DeviceAudioFile) => {
    if (isAlreadyAdded(file)) return;
    setSelectedIds(prev => ({ ...prev, [file.id]: !prev[file.id] }));
  };

  const playQueue = (startIndex: number) => {
    if (filtered.length === 0) return;
    navigation.navigate('NowPlayingMix', {
      tracks: filtered.map(toMixTrack),
      startIndex,
      sourceTitle: query.trim() ? 'Phone Music Search' : 'Phone Music',
      isMix: false,
    });
  };

  const handleAddToMix = () => {
    const pickedTracks = sortedFiles
      .filter(file => selectedIds[file.id] && !isAlreadyAdded(file))
      .map(toMixTrack)
      .filter(track => !existingKeys.has(track.uri || track.id));

    navigation.popTo(
      'CreateEditMix',
      {
        mixId,
        mixName: mixName ?? currentMix?.name,
        tracks: [...existingTracks, ...pickedTracks],
        transition: routeTransition,
      },
      { merge: true },
    );
  };

  if (loading || permissionStatus === 'checking') {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} size="large" />
        <Text style={styles.muted}>Scanning device audio...</Text>
      </View>
    );
  }

  if (permissionStatus === 'denied') {
    return (
      <View style={styles.center}>
        <Text style={styles.deniedTitle}>Audio Access Needed</Text>
        <Text style={styles.muted}>
          Allow MixTape to access your phone audio so it can read the songs
          stored on this device.
        </Text>
        <TouchableOpacity
          style={styles.retryBtn}
          onPress={requestPermission}
        >
          <Text style={styles.retryText}>Grant Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <View style={styles.searchWrap}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search phone songs or artists..."
          placeholderTextColor={colors.textSubtle}
          value={query}
          onChangeText={setQuery}
        />
        <View style={styles.resultRow}>
          <Text style={styles.resultCount}>
            {filtered.length} {filtered.length === 1 ? 'song' : 'songs'}
          </Text>
          <TouchableOpacity
            style={styles.sortBtn}
            onPress={toggleSongSort}
            accessibilityRole="button"
            accessibilityLabel={`Sort songs ${
              songSort === 'az' ? 'Z to A' : 'A to Z'
            }`}
          >
            <Text style={styles.sortBtnText}>
              {songSort === 'az' ? 'A-Z' : 'Z-A'}
            </Text>
          </TouchableOpacity>
        </View>
        {mode === 'browse' && filtered.length > 0 && (
          <TouchableOpacity
            style={styles.playAllButton}
            onPress={() => playQueue(0)}
          >
            <Text style={styles.playAllText}>▶ Play all in this order</Text>
          </TouchableOpacity>
        )}
      </View>

      {!!error && (
        <View style={styles.errorCard}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={refresh}>
            <Text style={styles.retryLink}>Try Again</Text>
          </TouchableOpacity>
        </View>
      )}

      <FlatList
        style={styles.listContainer}
        data={filtered}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            {query
              ? `No songs match "${query}".`
              : 'No audio files found on this device.'}
          </Text>
        }
        renderItem={({ item, index }) => {
          const checked = !!selectedIds[item.id];
          const alreadyAdded = isAlreadyAdded(item);
          return (
            <TouchableOpacity
              style={[
                styles.row,
                checked && styles.rowSelected,
                alreadyAdded && styles.rowDisabled,
              ]}
              disabled={alreadyAdded}
              onPress={() =>
                mode === 'pick' ? toggleSelect(item) : playQueue(index)
              }
            >
              {mode === 'pick' &&
                (alreadyAdded ? (
                  <View style={styles.addedBadge}>
                    <Text style={styles.addedText}>Added</Text>
                  </View>
                ) : (
                  <View
                    style={[
                      styles.checkbox,
                      checked && styles.checkboxChecked,
                    ]}
                  >
                    {checked && <Text style={styles.checkmark}>✓</Text>}
                  </View>
                ))}
              <View style={styles.info}>
                <Text style={[styles.title, alreadyAdded && styles.disabledText]} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={styles.artist} numberOfLines={1}>
                  {item.artist}
                </Text>
              </View>
              <Text style={styles.duration}>
                {formatTime(item.durationSec)}
              </Text>
            </TouchableOpacity>
          );
        }}
      />

      {mode === 'pick' && (
        <View style={[styles.footer, !!session && styles.footerWithPlayer]}>
          <TouchableOpacity
            style={[
              styles.addBtn,
              selectedCount === 0 && styles.addBtnDisabled,
            ]}
            disabled={selectedCount === 0}
            onPress={handleAddToMix}
          >
            <Text style={styles.addBtnText}>Add ({selectedCount}) to Mix</Text>
          </TouchableOpacity>
        </View>
      )}
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    center: {
      flex: 1,
      backgroundColor: colors.background,
      justifyContent: 'center',
      alignItems: 'center',
      padding: 24,
    },
    deniedTitle: {
      color: colors.text,
      fontSize: 18,
      fontWeight: '700',
      marginBottom: 8,
    },
    muted: {
      color: colors.textSubtle,
      fontSize: 14,
      textAlign: 'center',
      marginTop: 8,
      lineHeight: 20,
    },
    retryBtn: {
      marginTop: 18,
      backgroundColor: colors.accent,
      paddingHorizontal: 18,
      paddingVertical: 10,
      borderRadius: 10,
    },
    retryText: { color: colors.accentText, fontWeight: '700' },
    searchWrap: { padding: 14, paddingBottom: 8 },
    searchInput: {
      backgroundColor: colors.surface,
      color: colors.text,
      borderRadius: 12,
      paddingHorizontal: 14,
      height: 46,
      borderWidth: 1,
      borderColor: colors.border,
    },
    resultRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 8,
      paddingHorizontal: 4,
    },
    resultCount: {
      color: colors.textSubtle,
      fontSize: 12,
    },
    sortBtn: {
      backgroundColor: colors.accentSoft,
      paddingHorizontal: 9,
      paddingVertical: 5,
      borderRadius: 8,
    },
    sortBtnText: { color: colors.accent, fontSize: 12, fontWeight: '800' },
    playAllButton: {
      alignSelf: 'flex-start',
      marginTop: 10,
      backgroundColor: colors.accentSoft,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 16,
    },
    playAllText: {
      color: colors.accent,
      fontSize: 13,
      fontWeight: '700',
    },
    errorCard: {
      marginHorizontal: 14,
      marginBottom: 8,
      padding: 12,
      borderRadius: 10,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.accent,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 10,
    },
    errorText: { color: colors.text, fontSize: 13, flex: 1 },
    retryLink: { color: colors.accent, fontSize: 13, fontWeight: '700' },
    listContainer: { flex: 1 },
    list: { paddingHorizontal: 14, paddingBottom: 12 },
    emptyText: {
      color: colors.textSubtle,
      fontSize: 13,
      textAlign: 'center',
      paddingVertical: 24,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      padding: 12,
      borderRadius: 12,
      marginBottom: 8,
    },
    rowSelected: {
      borderWidth: 1,
      borderColor: colors.accent,
      backgroundColor: colors.surfaceAlt,
    },
    rowDisabled: { opacity: 0.55 },
    disabledText: { color: colors.textSubtle },
    addedBadge: {
      backgroundColor: colors.accentSoft,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 10,
      marginRight: 8,
    },
    addedText: {
      color: colors.accent,
      fontSize: 11,
      fontWeight: '800',
    },
    checkbox: {
      width: 22,
      height: 22,
      borderRadius: 6,
      borderWidth: 2,
      borderColor: colors.textSubtle,
      marginRight: 12,
      justifyContent: 'center',
      alignItems: 'center',
    },
    checkboxChecked: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    checkmark: { color: colors.accentText, fontSize: 13, fontWeight: '800' },
    info: { flex: 1, marginRight: 8 },
    title: { color: colors.text, fontSize: 15, fontWeight: '600' },
    artist: { color: colors.textSubtle, fontSize: 12, marginTop: 2 },
    duration: { color: colors.textSubtle, fontSize: 13 },
    footer: {
      paddingHorizontal: 14,
      paddingTop: 12,
      paddingBottom: 14,
      backgroundColor: colors.background,
      borderTopWidth: 1,
      borderTopColor: colors.surface,
    },
    footerWithPlayer: { marginBottom: 76 },
    addBtn: {
      backgroundColor: colors.accent,
      height: 48,
      borderRadius: 12,
      justifyContent: 'center',
      alignItems: 'center',
    },
    addBtnDisabled: { opacity: 0.45 },
    addBtnText: { color: colors.accentText, fontSize: 15, fontWeight: '700' },
  });
