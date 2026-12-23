import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  type NavigationContainerRef,
  type NavigationState,
} from '@react-navigation/native';
import TrackPlayer, {
  State,
  useActiveTrack,
  usePlaybackState,
} from 'react-native-track-player';
import type { RootTabParamList } from '../navigation/type';
import { usePlayback } from '../context/PlaybackContext';
import { ThemeColors, useTheme } from '../theme/ThemeContext';
import Ionicons from 'react-native-vector-icons/Ionicons';

type Props = {
  navigationRef: React.RefObject<NavigationContainerRef<RootTabParamList> | null>;
};

function isFullPlayerFocused(state: NavigationState): boolean {
  let current: NavigationState | undefined = state;
  while (current) {
    const route = current.routes[current.index] as
      | { name: string; state?: NavigationState }
      | undefined;
    if (!route) break;
    if (route.name === 'NowPlayingMix') return true;
    current = route.state;
  }
  return false;
}

export default function MiniPlayer({ navigationRef }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { session, resetPlayback } = usePlayback();
  const { state } = usePlaybackState();
  const activeTrack = useActiveTrack();
  const [fullPlayerOpen, setFullPlayerOpen] = useState(false);

  useEffect(() => {
    const ref = navigationRef.current;
    if (!ref) return;

    const sync = () => {
      const rootState = ref.getRootState();
      setFullPlayerOpen(!!rootState && isFullPlayerFocused(rootState));
    };
    sync();
    const unsubscribe = ref.addListener('state', sync);
    return unsubscribe;
  }, [navigationRef]);

  const isPlaying =
    state === State.Playing ||
    state === State.Buffering ||
    state === State.Loading;
  const hasPlayback =
    !!session &&
    state !== State.None &&
    state !== State.Stopped &&
    state !== State.Ended;

  const title =
    activeTrack?.title ??
    session?.tracks[session.startIndex]?.title ??
    'Now Playing';
  const subtitle = session?.mixId
    ? session.title
    : activeTrack?.artist || session?.title || 'Phone Music';

  if (!hasPlayback || fullPlayerOpen) return null;

  const togglePlayback = async () => {
    try {
      if (isPlaying) {
        await TrackPlayer.pause();
      } else {
        await TrackPlayer.play();
      }
    } catch {
      // Player may still be starting; the next control press will retry.
    }
  };

  const openFullPlayer = () => {
    if (!session) return;
    navigationRef.current?.navigate('Local', {
      screen: 'NowPlayingMix',
      params: {
        mixId: session.mixId,
        tracks: session.tracks,
        startIndex: session.startIndex,
        sourceTitle: session.title,
        isMix: !!session.mixId,
        fadeOutSec: session.fadeOutSec,
        transition: session.transition,
      },
    });
  };

  const closePlayer = () => {
    resetPlayback().catch(() => {});
  };

  return (
    <View style={styles.pill}>
      <TouchableOpacity
        style={styles.playButton}
        onPress={togglePlayback}
        accessibilityRole="button"
        accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
      >
        <Text style={styles.playButtonText}>{isPlaying ? '❚❚' : '▶'}</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.info}
        onPress={openFullPlayer}
        activeOpacity={0.8}
      >
        <Text style={styles.songTitle} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          {subtitle}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.expandButton}
        onPress={openFullPlayer}
        accessibilityRole="button"
        accessibilityLabel="Open player"
      >
        <Text style={styles.expandText}>
          <Ionicons name='chevron-up' size={25} />
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.closeButton}
        onPress={closePlayer}
        accessibilityRole="button"
        accessibilityLabel="Close player and stop playback"
      >
        <Ionicons name="close" size={22} color={colors.textSubtle} />
      </TouchableOpacity>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    pill: {
      position: 'absolute',
      left: 12,
      right: 12,
      bottom: 76,
      minHeight: 62,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: 31,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: colors.shadow,
      shadowOpacity: 0.18,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 4 },
      elevation: 6,
    },
    playButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: colors.accent,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 10,
    },
    playButtonText: {
      color: colors.accentText,
      fontSize: 16,
      fontWeight: '800',
    },
    info: { flex: 1, justifyContent: 'center' },
    songTitle: {
      color: colors.text,
      fontSize: 15,
      fontWeight: '800',
    },
    subtitle: {
      color: colors.textSubtle,
      fontSize: 12,
      marginTop: 2,
      fontWeight: '600',
    },
    expandButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: colors.accentSoft,
      justifyContent: 'center',
      alignItems: 'center',
      marginLeft: 6,
    },
    expandText: {
      color: colors.accent,
      fontSize: 20,
      fontWeight: '800',
      marginTop: -4,
    },
    closeButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: colors.surfaceAlt,
      justifyContent: 'center',
      alignItems: 'center',
      marginLeft: 6,
    },
  });
