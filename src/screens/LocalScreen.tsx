import React, { useMemo, useState } from 'react';
import { Alert, View, Text, TextInput, TouchableOpacity, FlatList, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ThemeColors, useTheme } from '../theme/ThemeContext';
import type { MixTrack, SavedMix } from '../type/mix';
import { useAudioLibrary } from '../context/AudioLibraryContext';
import { useMixes } from '../context/MixesContext';
import { usePlayback } from '../context/PlaybackContext';
import type { DeviceAudioFile } from '../native/AudioLibrary';
import Ionicons from 'react-native-vector-icons/Ionicons';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { sortAudioFiles } from '../utils/songSort';

// Shared Stack Param List for your Local Tab
export type LocalStackParamList = {
  LocalHome: undefined;
  MoodMix: undefined;
  CreateEditMix: {
    mixId?: string;
    mixName?: string;
    tracks?: MixTrack[];
    transition?: string;
  };
  PhoneLibrary: {
    mode: 'browse' | 'pick';
    mixId?: string;
    mixName?: string;
    tracks?: MixTrack[];
    transition?: string;
  };
  NowPlayingMix: {
    mixId?: string;
    tracks?: MixTrack[];
    startIndex?: number;
    sourceTitle?: string;
    isMix?: boolean;
    fadeOutSec?: number;
    transition?: string;
  };
};

type Props = {
  navigation: NativeStackNavigationProp<LocalStackParamList, 'LocalHome'>;
};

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

export default function LocalHomeScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [searchQuery, setSearchQuery] = useState('');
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
  const { mixes, getMix, deleteMix } = useMixes();
  const { session, resetPlayback } = usePlayback();

  const filteredMixes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return mixes;
    return mixes.filter(mix => mix.name.toLowerCase().includes(q));
  }, [mixes, searchQuery]);

  const filteredSongs = useMemo(() => {
    const sorted = sortAudioFiles(files, songSort);
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      return sorted.filter(
        file =>
          file.title.toLowerCase().includes(q) ||
          file.artist.toLowerCase().includes(q),
      );
    }
    return sorted.slice(0, 20);
  }, [files, searchQuery, songSort]);

  const isChecking =
    permissionStatus === 'checking' || (loading && files.length === 0);

  const openMix = (mixId: string) => {
    const saved = getMix(mixId);
    if (!saved) return;
    navigation.navigate('CreateEditMix', {
      mixId: saved.id,
      mixName: saved.name,
      tracks: saved.tracks,
    });
  };

  const confirmDeleteMix = (mix: SavedMix) => {
    Alert.alert(
      'Delete Mix',
      `Delete "${mix.name}"? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteMix(mix.id);
            if (session?.mixId === mix.id) {
              resetPlayback().catch(() => {});
            }
          },
        },
      ],
    );
  };

  const playPhoneQueue = (startIndex = 0) => {
    if (filteredSongs.length === 0) return;
    navigation.navigate('NowPlayingMix', {
      tracks: filteredSongs.map(toMixTrack),
      startIndex,
      sourceTitle: searchQuery ? 'Phone Music Search' : 'Phone Music',
      isMix: false,
    });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.brandTitle}>MixTape</Text>
          <Text style={styles.subtitle}>
            {permissionStatus === 'granted' && !loading
              ? `${files.length} songs on this device`
              : 'Local Storage & Auto-Mixes'}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.newMixButton}
          onPress={() => navigation.navigate('CreateEditMix', {})}
        >
          <Text style={styles.newMixButtonText}>+ New Mix</Text>
        </TouchableOpacity>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search mixes, songs, or artists..."
          placeholderTextColor={colors.textSubtle}
          value={searchQuery}
          onChangeText={setSearchQuery}
          clearButtonMode="while-editing"
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Text style={styles.clearText}>Clear</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Main Scrollable Content */}
      <FlatList
        data={filteredSongs}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <>
            {permissionStatus === 'denied' && (
              <View style={styles.permissionCard}>
                <Text style={styles.permissionTitle}>
                  Allow access to your phone audio
                </Text>
                <Text style={styles.permissionText}>
                  MixTape needs permission to read the music files stored on
                  this device. Without it, your songs cannot be listed.
                </Text>
                <TouchableOpacity
                  style={styles.permissionBtn}
                  onPress={requestPermission}
                >
                  <Text style={styles.permissionBtnText}>Grant Permission</Text>
                </TouchableOpacity>
              </View>
            )}

            {!!error && (
              <View style={styles.permissionCard}>
                <Text style={styles.permissionTitle}>
                  Could not read device audio
                </Text>
                <Text style={styles.permissionText}>{error}</Text>
                <TouchableOpacity
                  style={styles.permissionBtn}
                  onPress={refresh}
                >
                  <Text style={styles.permissionBtnText}>Try Again</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Preset Mood Mixes */}
            <TouchableOpacity
              style={styles.moodBanner}
              onPress={() => navigation.navigate('MoodMix')}
              accessibilityRole="button"
              accessibilityLabel="Create a mix from a preset mood"
            >
              <View style={styles.moodBannerIcon}>
                <MaterialIcons
                  name="mood"
                  size={22}
                  color={colors.accent}
                />
              </View>
              <View style={styles.moodBannerText}>
                <Text style={styles.moodBannerTitle}>Create from Mood</Text>
                <Text style={styles.moodBannerSubtitle}>
                  Pick a preset vibe and get a ready-to-play mix.
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={22}
                color={colors.accent}
              />
            </TouchableOpacity>

            {/* Quick Navigation Card to Phone Library */}
            <TouchableOpacity
              style={styles.libraryBanner}
              onPress={() =>
                navigation.navigate('PhoneLibrary', { mode: 'browse' })
              }
            >
              <View style={styles.libraryBannerText}>
                <Text style={styles.bannerTitle}>Browse Phone Music</Text>
                <Text style={styles.bannerSubtitle}>
                  {permissionStatus === 'granted' && !loading
                    ? `${files.length} audio files found on your device`
                    : 'Scan device files & pick songs to add'}
                </Text>
              </View>
              <Text style={styles.chevron}>
                <Ionicons name='chevron-forward' size={25} />
              </Text>
            </TouchableOpacity>

            {/* Saved Mixes Section */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Your Mixes</Text>
              <TouchableOpacity
                onPress={() => navigation.navigate('CreateEditMix', {})}
              >
                <Text style={styles.sectionAction}>Create</Text>
              </TouchableOpacity>
            </View>

            <FlatList
              horizontal
              showsHorizontalScrollIndicator={false}
              data={filteredMixes}
              keyExtractor={item => item.id}
              contentContainerStyle={styles.mixRow}
              ListEmptyComponent={
                <Text style={styles.emptyText}>
                  {searchQuery
                    ? 'No matching mixes found.'
                    : 'No mixes yet. Tap + New Mix to create one.'}
                </Text>
              }
              renderItem={({ item }) => {
                const timed = item.tracks.find(
                  t => t.playMode === 'timer' && t.customDurationSec > 0,
                );
                const badge = timed
                  ? `${formatTime(timed.customDurationSec)} / song`
                  : 'Full songs';
                return (
                  <View style={styles.mixCard}>
                    <View style={styles.mixCardHeader}>
                      <TouchableOpacity
                        style={styles.mixCardBody}
                        onPress={() => openMix(item.id)}
                        accessibilityRole="button"
                        accessibilityLabel={`Edit ${item.name}`}
                      >
                        <View style={styles.mixCardBadge}>
                          <Text style={styles.mixCardBadgeText}>{badge}</Text>
                        </View>
                        <Text style={styles.mixCardTitle} numberOfLines={1}>
                          {item.name}
                        </Text>
                        <Text style={styles.mixCardMeta}>
                          {item.tracks.length}{' '}
                          {item.tracks.length === 1 ? 'song' : 'songs'}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.mixDeleteBtn}
                        onPress={() => confirmDeleteMix(item)}
                        accessibilityRole="button"
                        accessibilityLabel={`Delete ${item.name}`}
                      >
                        <Text style={styles.mixDeleteBtnText}>✕</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              }}
            />

            {/* Songs Section Header */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>
                {searchQuery ? 'Matching Songs' : 'Phone Songs'}
              </Text>
              <View style={styles.sectionActions}>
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
                <TouchableOpacity onPress={() => playPhoneQueue(0)}>
                  <Text style={styles.sectionAction}>▶ Play</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() =>
                    navigation.navigate('PhoneLibrary', { mode: 'browse' })
                  }
                >
                  <Text style={styles.sectionAction}>See All</Text>
                </TouchableOpacity>
              </View>
            </View>
          </>
        }
        ListEmptyComponent={
          isChecking ? (
            <View style={styles.emptyState}>
              <ActivityIndicator color={colors.accent} size="large" />
              <Text style={styles.emptyStateText}>
                {permissionStatus === 'checking'
                  ? 'Waiting for audio permission...'
                  : 'Scanning device audio...'}
              </Text>
            </View>
          ) : (
            <Text style={styles.emptyText}>
              {searchQuery
                ? `No songs match "${searchQuery}".`
                : permissionStatus === 'denied'
                ? 'Grant audio permission to see songs on your device.'
                : 'No audio files found on this device.'}
            </Text>
          )
        }
        renderItem={({ item, index }) => (
          <TouchableOpacity
            style={styles.songRow}
            onPress={() => playPhoneQueue(index)}
          >
            <View style={styles.songIcon}>
              <Text style={styles.songIconText}>♪</Text>
            </View>
            <View style={styles.songInfo}>
              <Text style={styles.songTitle} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={styles.songArtist} numberOfLines={1}>
                {item.artist}
              </Text>
            </View>
            <Text style={styles.songDuration}>
              {formatTime(item.durationSec)}
            </Text>
          </TouchableOpacity>
        )}
      />
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 18,
      paddingBottom: 14,
    },
    brandTitle: { fontSize: 26, fontWeight: '800', color: colors.text },
    subtitle: { fontSize: 13, color: colors.textSubtle, marginTop: 2 },
    newMixButton: {
      backgroundColor: colors.accent,
      paddingHorizontal: 14,
      paddingVertical: 9,
      borderRadius: 20,
    },
    newMixButtonText: {
      color: colors.accentText,
      fontWeight: '700',
      fontSize: 13,
    },
    searchContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      marginHorizontal: 18,
      borderRadius: 12,
      paddingHorizontal: 14,
      height: 46,
      marginBottom: 16,
    },
    searchInput: { flex: 1, color: colors.text, fontSize: 15 },
    clearText: { color: colors.accent, fontSize: 13, fontWeight: '600' },
    listContent: { paddingBottom: 110 },
    permissionCard: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.accent,
      marginHorizontal: 18,
      padding: 16,
      borderRadius: 14,
      marginBottom: 16,
    },
    permissionTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
    permissionText: {
      color: colors.textSubtle,
      fontSize: 13,
      lineHeight: 19,
      marginTop: 4,
    },
    permissionBtn: {
      alignSelf: 'flex-start',
      marginTop: 12,
      backgroundColor: colors.accent,
      paddingHorizontal: 14,
      paddingVertical: 9,
      borderRadius: 10,
    },
    permissionBtnText: {
      color: colors.accentText,
      fontSize: 13,
      fontWeight: '700',
    },
    moodBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.accentSoft,
      borderWidth: 1,
      borderColor: colors.accent,
      marginHorizontal: 18,
      padding: 14,
      borderRadius: 14,
      marginBottom: 14,
    },
    moodBannerIcon: {
      width: 42,
      height: 42,
      borderRadius: 12,
      backgroundColor: colors.surface,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 12,
    },
    moodBannerText: { flex: 1, marginRight: 8 },
    moodBannerTitle: { color: colors.text, fontSize: 16, fontWeight: '800' },
    moodBannerSubtitle: {
      color: colors.textMuted,
      fontSize: 13,
      marginTop: 3,
      lineHeight: 18,
    },
    libraryBanner: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      marginHorizontal: 18,
      padding: 16,
      borderRadius: 14,
      marginBottom: 22,
    },
    libraryBannerText: { flex: 1, marginRight: 10 },
    bannerTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
    bannerSubtitle: { color: colors.textSubtle, fontSize: 13, marginTop: 3 },
    chevron: { color: colors.accent, fontSize: 28, fontWeight: '300' },
    sectionHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 18,
      marginBottom: 12,
    },
    sectionTitle: { color: colors.text, fontSize: 18, fontWeight: '700' },
    sectionActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    sectionAction: { color: colors.accent, fontSize: 14, fontWeight: '600' },
    sortBtn: {
      backgroundColor: colors.accentSoft,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
    },
    sortBtnText: { color: colors.accent, fontSize: 12, fontWeight: '800' },
    mixRow: { paddingHorizontal: 18, gap: 12, marginBottom: 24 },
    mixCard: {
      width: 156,
      backgroundColor: colors.surface,
      borderRadius: 14,
      padding: 14,
      borderWidth: 1,
      borderColor: colors.border,
    },
    mixCardHeader: { flexDirection: 'row', alignItems: 'flex-start' },
    mixCardBody: { flex: 1 },
    mixDeleteBtn: {
      width: 24,
      height: 24,
      borderRadius: 12,
      marginLeft: 4,
      marginTop: -4,
      marginRight: -4,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: colors.surfaceAlt,
    },
    mixDeleteBtnText: {
      color: colors.danger,
      fontSize: 13,
      fontWeight: '800',
    },
    mixCardBadge: {
      alignSelf: 'flex-start',
      backgroundColor: colors.accentSoft,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
      marginBottom: 12,
    },
    mixCardBadgeText: { color: colors.accent, fontSize: 11, fontWeight: '700' },
    mixCardTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
    mixCardMeta: { color: colors.textSubtle, fontSize: 12, marginTop: 4 },
    songRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 18,
      paddingVertical: 11,
    },
    songIcon: {
      width: 44,
      height: 44,
      borderRadius: 10,
      backgroundColor: colors.surface,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 12,
    },
    songIconText: { color: colors.accent, fontSize: 18, fontWeight: '700' },
    songInfo: { flex: 1, marginRight: 10 },
    songTitle: { color: colors.text, fontSize: 15, fontWeight: '600' },
    songArtist: { color: colors.textSubtle, fontSize: 13, marginTop: 2 },
    songDuration: { color: colors.textSubtle, fontSize: 13, fontWeight: '500' },
    emptyText: {
      color: colors.textSubtle,
      paddingHorizontal: 18,
      paddingVertical: 12,
      fontSize: 13,
    },
    emptyState: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 28,
      gap: 10,
    },
    emptyStateText: { color: colors.textSubtle, fontSize: 13 },
  });
