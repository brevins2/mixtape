import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { LocalStackParamList } from '../LocalScreen';
import { ThemeColors, useTheme } from '../../theme/ThemeContext';
import { useAudioLibrary } from '../../context/AudioLibraryContext';
import { usePlayback } from '../../context/PlaybackContext';
import { buildMoodMixes } from '../../moods/moodMatching';
import { MOOD_GROUPS, MOOD_PRESETS } from '../../moods/moodPresets';

type Props = NativeStackScreenProps<LocalStackParamList, 'MoodMix'>;

export default function MoodMixScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const {
    files,
    loading,
    error,
    permissionStatus,
    requestPermission,
    refresh,
  } = useAudioLibrary();
  const { session } = usePlayback();
  const moodMixes = useMemo(() => buildMoodMixes(files), [files]);

  const isChecking =
    permissionStatus === 'checking' || (loading && files.length === 0);

  if (isChecking) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <View style={styles.center}>
          <ActivityIndicator color={colors.accent} size="large" />
          <Text style={styles.centerTitle}>Checking your music library</Text>
          <Text style={styles.centerText}>
            {permissionStatus === 'checking'
              ? 'Waiting for audio permission...'
              : 'Scanning songs on this device...'}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (permissionStatus === 'denied') {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <View style={styles.center}>
          <View style={styles.centerIcon}>
            <Ionicons
              name="musical-notes-outline"
              size={28}
              color={colors.accent}
            />
          </View>
          <Text style={styles.centerTitle}>
            Allow access to your phone audio
          </Text>
          <Text style={styles.centerText}>
            MixTape needs permission to read the songs stored on this device
            before it can build a mood mix.
          </Text>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={requestPermission}
            accessibilityRole="button"
          >
            <Text style={styles.primaryBtnText}>Grant Permission</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (error && files.length === 0) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <View style={styles.center}>
          <View style={styles.centerIcon}>
            <Ionicons
              name="alert-circle-outline"
              size={28}
              color={colors.accent}
            />
          </View>
          <Text style={styles.centerTitle}>Could not read device audio</Text>
          <Text style={styles.centerText}>{error}</Text>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={refresh}
            accessibilityRole="button"
          >
            <Text style={styles.primaryBtnText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          !!session && styles.contentWithPlayer,
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.lead}>
          Choose a preset and we&apos;ll build a mix from matching songs on your
          phone.
        </Text>
        <Text style={styles.note}>
          You can edit the songs before starting. Matches use titles, artists,
          and genre tags.
        </Text>

        {files.length === 0 && (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No songs found yet</Text>
            <Text style={styles.emptyText}>
              Add music to this phone, then rescan your library to build a mood
              mix.
            </Text>
            <TouchableOpacity
              style={styles.smallBtn}
              onPress={refresh}
              accessibilityRole="button"
            >
              <Text style={styles.smallBtnText}>Rescan Library</Text>
            </TouchableOpacity>
          </View>
        )}

        {MOOD_GROUPS.map(group => {
          const presets = MOOD_PRESETS.filter(
            preset => preset.group === group.id,
          );

          return (
            <View key={group.id} style={styles.group}>
              <Text style={styles.groupTitle}>{group.title}</Text>
              <Text style={styles.groupSubtitle}>{group.subtitle}</Text>
              <View style={styles.grid}>
                {presets.map(preset => {
                  const tracks = moodMixes[preset.id];
                  const count = tracks.length;
                  const disabled = count === 0;
                  const countLabel = disabled
                    ? 'No matches on this phone'
                    : `${count} ${count === 1 ? 'song' : 'songs'}`;

                  return (
                    <TouchableOpacity
                      key={preset.id}
                      style={[
                        styles.moodCard,
                        disabled && styles.moodCardDisabled,
                      ]}
                      disabled={disabled}
                      onPress={() =>
                        navigation.navigate('CreateEditMix', {
                          mixName: preset.mixName,
                          tracks,
                        })
                      }
                      accessibilityRole="button"
                      accessibilityLabel={`${preset.name}. ${countLabel}.`}
                      accessibilityState={{ disabled }}
                    >
                      <View style={styles.iconWrap}>
                        <Ionicons
                          name={preset.icon}
                          size={22}
                          color={colors.accent}
                        />
                      </View>
                      <Text style={styles.moodName}>{preset.name}</Text>
                      <Text style={styles.moodDescription}>
                        {preset.description}
                      </Text>
                      <Text
                        style={[
                          styles.moodCount,
                          disabled && styles.moodCountEmpty,
                        ]}
                      >
                        {countLabel}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: {
      paddingHorizontal: 18,
      paddingTop: 16,
      paddingBottom: 36,
    },
    contentWithPlayer: { paddingBottom: 170 },
    lead: {
      color: colors.text,
      fontSize: 15,
      fontWeight: '600',
      lineHeight: 21,
    },
    note: {
      color: colors.textSubtle,
      fontSize: 12,
      lineHeight: 18,
      marginTop: 6,
      marginBottom: 18,
    },
    emptyCard: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      padding: 16,
      marginBottom: 18,
    },
    emptyTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
    emptyText: {
      color: colors.textSubtle,
      fontSize: 13,
      lineHeight: 19,
      marginTop: 4,
    },
    smallBtn: {
      alignSelf: 'flex-start',
      backgroundColor: colors.accentSoft,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 10,
      marginTop: 12,
    },
    smallBtnText: { color: colors.accent, fontSize: 13, fontWeight: '700' },
    group: { marginBottom: 22 },
    groupTitle: { color: colors.text, fontSize: 18, fontWeight: '800' },
    groupSubtitle: {
      color: colors.textSubtle,
      fontSize: 13,
      marginTop: 3,
      marginBottom: 12,
    },
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      rowGap: 12,
    },
    moodCard: {
      width: '48%',
      minHeight: 176,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      padding: 14,
    },
    moodCardDisabled: { opacity: 0.5 },
    iconWrap: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 10,
    },
    moodName: { color: colors.text, fontSize: 14, fontWeight: '800' },
    moodDescription: {
      color: colors.textSubtle,
      fontSize: 12,
      lineHeight: 17,
      marginTop: 4,
    },
    moodCount: {
      color: colors.accent,
      fontSize: 12,
      fontWeight: '700',
      marginTop: 'auto',
      paddingTop: 10,
    },
    moodCountEmpty: { color: colors.textSubtle, fontWeight: '600' },
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 28,
      backgroundColor: colors.background,
    },
    centerIcon: {
      width: 58,
      height: 58,
      borderRadius: 18,
      backgroundColor: colors.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
    centerTitle: {
      color: colors.text,
      fontSize: 18,
      fontWeight: '800',
      textAlign: 'center',
      marginTop: 14,
    },
    centerText: {
      color: colors.textSubtle,
      fontSize: 14,
      lineHeight: 20,
      textAlign: 'center',
      marginTop: 8,
    },
    primaryBtn: {
      backgroundColor: colors.accent,
      paddingHorizontal: 18,
      paddingVertical: 11,
      borderRadius: 10,
      marginTop: 18,
    },
    primaryBtnText: {
      color: colors.accentText,
      fontWeight: '700',
      fontSize: 14,
    },
  });
