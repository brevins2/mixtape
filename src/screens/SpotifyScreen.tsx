import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ThemeColors, useTheme } from '../theme/ThemeContext';

export default function SpotifyScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Spotify</Text>
        <Text style={styles.subtitle}>
          Import and play your Spotify mixes
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Spotify coming soon</Text>
        <Text style={styles.cardBody}>
          Connect your account to build mixes from your playlists.
        </Text>
      </View>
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
      paddingHorizontal: 18,
      paddingTop: 10,
      paddingBottom: 16,
    },
    title: {
      color: colors.text,
      fontSize: 24,
      fontWeight: '800',
    },
    subtitle: {
      color: colors.textSubtle,
      fontSize: 13,
      marginTop: 2,
    },
    card: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 16,
      marginHorizontal: 18,
      padding: 20,
    },
    cardTitle: {
      color: colors.text,
      fontSize: 17,
      fontWeight: '700',
    },
    cardBody: {
      color: colors.textSubtle,
      fontSize: 13,
      lineHeight: 19,
      marginTop: 6,
    },
  });
