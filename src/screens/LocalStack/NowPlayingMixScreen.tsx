import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import TrackPlayer, { Event, State, usePlaybackState, useProgress } from 'react-native-track-player';
import type { LocalStackParamList } from '../LocalScreen';
import { ThemeColors, useTheme } from '../../theme/ThemeContext';
import { useMixes } from '../../context/MixesContext';
import { usePlayback, type PlaybackStartInput } from '../../context/PlaybackContext';
import Ionicons from 'react-native-vector-icons/Ionicons';
import {
  MIX_TRANSITIONS,
  getMixTransition,
  resolveMixTransition,
  type MixTransitionId,
} from '../../utils/mixTransition';
import { getTrackPlaybackWindow } from '../../utils/playbackTiming';

type Props = NativeStackScreenProps<LocalStackParamList, 'NowPlayingMix'>;

const formatSec = (sec: number) => {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem}`;
};

export default function NowPlayingMixScreen({ navigation, route }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { getMix, saveMix } = useMixes();
  const { startPlayback, updateTransition } = usePlayback();
  const {
    mixId,
    tracks: routeTracks,
    startIndex = 0,
    sourceTitle,
    isMix,
    fadeOutSec: routeFadeOutSec,
    transition: routeTransition,
  } = route.params;
  const savedMix = mixId ? getMix(mixId) : undefined;
  const isMixSession = isMix ?? !!savedMix;
  // The saved mix is authoritative once it exists: edits made in this screen
  // update it, so stale navigation params must not override a newer choice.
  const storedTransition = savedMix?.transition ?? routeTransition;
  const storedFadeOutSec = savedMix?.fadeOutSec ?? routeFadeOutSec;
  const mixFadeSec = storedFadeOutSec ?? 3;
  const initialTransition = resolveMixTransition(
    storedTransition,
    isMixSession ? mixFadeSec : 0,
  );
  const sourceLabel =
    sourceTitle ?? savedMix?.name ?? (mixId ? `MIX #${mixId}` : 'Phone Music');

  const savedTracks = savedMix?.tracks;
  const queue = useMemo(
    () =>
      (routeTracks ?? savedTracks ?? []).filter(track => !!track.uri),
    [routeTracks, savedTracks],
  );
  const latestTransition = useRef({
    transition: initialTransition,
    fadeOutSec: mixFadeSec,
  });
  latestTransition.current = {
    transition: initialTransition,
    fadeOutSec: mixFadeSec,
  };

  const basePlaybackInput = useMemo(
    () =>
      queue.length === 0
        ? null
        : {
            tracks: queue,
            title: sourceLabel,
            mixId: isMixSession ? mixId : undefined,
            startIndex,
          },
    [queue, sourceLabel, isMixSession, mixId, startIndex],
  );

  const buildPlaybackInput = useCallback((): PlaybackStartInput | null => {
    if (!basePlaybackInput) return null;
    return {
      ...basePlaybackInput,
      fadeOutSec: isMixSession ? latestTransition.current.fadeOutSec : 0,
      transition: latestTransition.current.transition,
    };
  }, [basePlaybackInput, isMixSession]);

  const [index, setIndex] = useState(() =>
    Math.min(Math.max(0, startIndex), Math.max(0, queue.length - 1)),
  );
  const [loading, setLoading] = useState(queue.length > 0);
  const [error, setError] = useState<string | null>(null);
  const [transition, setTransitionState] = useState<MixTransitionId>(
    initialTransition,
  );
  const [showTransitions, setShowTransitions] = useState(false);
  const [barWidth, setBarWidth] = useState(0);

  const progress = useProgress(250);
  const playbackState = usePlaybackState();
  const isPlaying =
    playbackState.state === State.Playing ||
    playbackState.state === State.Buffering ||
    playbackState.state === State.Loading;

  const track = queue[index];

  const trackWindow = track
    ? getTrackPlaybackWindow(track, progress.duration || 0)
    : null;
  const isTimed = trackWindow?.isTimed ?? false;
  const startSec = trackWindow?.startSec ?? 0;
  const targetSec = trackWindow?.endSec ?? 1;
  const effectiveDurationSec = Math.max(0, targetSec - startSec);
  const position = Math.min(
    Math.max(progress.position || 0, startSec),
    targetSec,
  );
  const progressPct =
    effectiveDurationSec > 0
      ? Math.min(
          100,
          Math.max(
            0,
            ((position - startSec) / effectiveDurationSec) * 100,
          ),
        )
      : 0;

  // Load the queue once per session. Re-opening this screen after Hide or a
  // tab change reuses the live native queue instead of restarting the song.
  useEffect(() => {
    let cancelled = false;

    if (!basePlaybackInput) {
      setLoading(false);
      return;
    }

    const playbackInput = buildPlaybackInput();
    if (!playbackInput) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    startPlayback(playbackInput)
      .then(() => {
        if (!cancelled) {
          setIndex(
            Math.min(
              Math.max(0, basePlaybackInput.startIndex),
              Math.max(0, basePlaybackInput.tracks.length - 1),
            ),
          );
          setLoading(false);
        }
      })
      .catch(e => {
        if (!cancelled) {
          setError(
            e instanceof Error ? e.message : 'Unable to start audio playback.',
          );
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [basePlaybackInput, buildPlaybackInput, startPlayback]);

  // Keep track index aligned with audio player events.
  useEffect(() => {
    const trackSub = TrackPlayer.addEventListener(
      Event.PlaybackActiveTrackChanged,
      event => {
        if (typeof event.index === 'number') {
          setIndex(event.index);
        }
      },
    );
    const errorSub = TrackPlayer.addEventListener(
      Event.PlaybackError,
      event => {
        setError(event.message || 'Playback failed.');
      },
    );

    return () => {
      trackSub.remove();
      errorSub.remove();
    };
  }, []);

  // Keep the displayed track in sync with the native player even if an active
  // track event was missed while the app was in the background.
  useEffect(() => {
    if (loading || error || queue.length === 0) return;
    let cancelled = false;
    TrackPlayer.getActiveTrackIndex()
      .then(activeIndex => {
        if (
          !cancelled &&
          typeof activeIndex === 'number' &&
          activeIndex >= 0 &&
          activeIndex < queue.length
        ) {
          setIndex(current =>
            current === activeIndex ? current : activeIndex,
          );
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [progress.position, loading, error, queue.length]);

  // Keep the background controller's transition setting in sync with the UI.
  useEffect(() => {
    setTransitionState(initialTransition);
  }, [initialTransition]);

  useEffect(() => {
    if (!isMixSession) return;
    updateTransition(transition);
  }, [isMixSession, transition, updateTransition]);

  const goTo = useCallback(
    async (targetIdx: number) => {
      if (queue.length === 0) return;
      const next = ((targetIdx % queue.length) + queue.length) % queue.length;
      try {
        if (queue.length === 1 || next === index) {
          const currentStartSec = getTrackPlaybackWindow(queue[index]).startSec;
          await TrackPlayer.seekTo(currentStartSec);
        } else {
          await TrackPlayer.skip(next);
        }
        await TrackPlayer.play();
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not change track.');
      }
    },
    [queue, index],
  );

  const togglePlayback = useCallback(async () => {
    try {
      if (isPlaying) {
        await TrackPlayer.pause();
      } else {
        await TrackPlayer.play();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not control playback.');
    }
  }, [isPlaying]);

  const seekToRatio = useCallback(
    async (ratio: number) => {
      if (barWidth <= 0 || effectiveDurationSec <= 0) return;
      const clamped = Math.max(0, Math.min(1, ratio));
      try {
        await TrackPlayer.seekTo(
          startSec + clamped * effectiveDurationSec,
        );
      } catch {
        // Seek ignored if player not ready.
      }
    },
    [barWidth, effectiveDurationSec, startSec],
  );

  const retryPlayback = useCallback(() => {
    const playbackInput = buildPlaybackInput();
    if (!playbackInput) return;
    setLoading(true);
    setError(null);
    startPlayback(playbackInput)
      .catch(e => {
        setError(
          e instanceof Error ? e.message : 'Unable to start audio playback.',
        );
      })
      .finally(() => setLoading(false));
  }, [buildPlaybackInput, startPlayback]);

  const renderTopBar = () => (
    <View style={styles.topBar}>
      <TouchableOpacity onPress={() => navigation.goBack()}>
        <Text style={styles.closeText}>
          <Ionicons name='chevron-down' size={25} color="red" />
        </Text>
      </TouchableOpacity>
      <Text style={styles.mixLabel} numberOfLines={1}>
        {sourceLabel}
      </Text>
      {isMixSession && mixId ? (
        <TouchableOpacity
          onPress={() =>
            navigation.navigate('CreateEditMix', {
              mixId,
              mixName: savedMix?.name,
              tracks: queue,
              transition,
            })
          }
        >
          <Text style={styles.editText}>Edit Queue</Text>
        </TouchableOpacity>
      ) : (
        <View style={styles.topBarSpacer} />
      )}
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        {renderTopBar()}
        <View style={styles.centerState}>
          <ActivityIndicator color={colors.accent} size="large" />
          <Text style={styles.stateText}>Preparing playback...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.container}>
        {renderTopBar()}
        <View style={styles.centerState}>
          <Text style={styles.emptyTitle}>Playback Error</Text>
          <Text style={styles.emptyText}>{error}</Text>
          <TouchableOpacity style={styles.emptyBtn} onPress={retryPlayback}>
            <Text style={styles.emptyBtnText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (!track) {
    return (
      <SafeAreaView style={styles.container}>
        {renderTopBar()}
        <View style={styles.centerState}>
          <Text style={styles.emptyTitle}>Nothing to play</Text>
          <Text style={styles.emptyText}>
            {isMixSession
              ? 'Add songs to this mix before starting playback.'
              : 'No phone songs are available to play.'}
          </Text>
          {isMixSession && mixId && (
            <TouchableOpacity
              style={styles.emptyBtn}
              onPress={() =>
                navigation.navigate('CreateEditMix', {
                  mixId,
                  mixName: savedMix?.name,
                  tracks: [],
                  transition,
                })
              }
            >
              <Text style={styles.emptyBtnText}>Edit Mix</Text>
            </TouchableOpacity>
          )}
        </View>
      </SafeAreaView>
    );
  }

  const remainingSec = Math.max(0, targetSec - position);

  return (
    <SafeAreaView style={styles.container}>
      {renderTopBar()}

      {/* Artwork / Tape Card */}
      <View style={styles.artCard}>
        <View style={styles.reelRow}>
          <View style={styles.reel} />
          <View style={styles.tapeWindow}>
            <Text style={styles.tapeText}>MIXTAPE</Text>
          </View>
          <View style={styles.reel} />
        </View>
        <Text style={styles.modeBadge}>
          {isTimed
            ? `AUTO-SKIP IN ${formatSec(remainingSec)}`
            : 'FULL SONG MODE'}
        </Text>
        <Text style={styles.queueBadge}>
          {index + 1} / {queue.length}
        </Text>
      </View>

      {/* Track Meta */}
      <View style={styles.meta}>
        <Text style={styles.title} numberOfLines={1}>
          {track.title}
        </Text>
        <Text style={styles.artist} numberOfLines={1}>
          {track.artist}
        </Text>
      </View>

      {/* Progress */}
      <View style={styles.progressWrap}>
        <TouchableOpacity
          activeOpacity={1}
          style={styles.progressTouch}
          onLayout={event => setBarWidth(event.nativeEvent.layout.width)}
          onPress={event =>
            seekToRatio(event.nativeEvent.locationX / Math.max(barWidth, 1))
          }
        >
          <View style={styles.trackBar}>
            <View style={[styles.trackFill, { width: `${progressPct}%` }]} />
          </View>
        </TouchableOpacity>
        <View style={styles.timeRow}>
          <Text style={styles.timeText}>{formatSec(position)}</Text>
          <Text style={styles.timeText}>{formatSec(targetSec)}</Text>
        </View>
      </View>

      {/* Controls */}
      <View style={styles.controls}>
        <TouchableOpacity
          style={styles.sideBtn}
          onPress={() => goTo(index - 1)}
        >
          <Text style={styles.sideBtnText}>⏮</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.mainBtn} onPress={togglePlayback}>
          <Text style={styles.mainBtnText}>{isPlaying ? '❚❚' : '▶'}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.sideBtn}
          onPress={() => goTo(index + 1)}
        >
          <Text style={styles.sideBtnText}>⏭</Text>
        </TouchableOpacity>
      </View>

      {/* Transition Picker */}
      {isMixSession && (
        <>
          <TouchableOpacity
            style={[styles.fadePill, transition !== 'none' && styles.fadePillActive]}
            onPress={() => setShowTransitions(true)}
          >
            <Text style={[styles.fadeText, transition !== 'none' && styles.fadeTextActive]}>
              Transition: {getMixTransition(transition).shortLabel}
            </Text>
          </TouchableOpacity>

          <Modal
            transparent
            visible={showTransitions}
            animationType="fade"
            onRequestClose={() => setShowTransitions(false)}
          >
            <Pressable style={styles.modalOverlay} onPress={() => setShowTransitions(false)}>
              <Pressable style={styles.modalCard} onPress={() => {}}>
                <Text style={styles.modalTitle}>Song transition</Text>
                <Text style={styles.modalSub}>Choose how songs end when auto-skip is on.</Text>
                <ScrollView style={styles.modalList}>
                  {MIX_TRANSITIONS.map(option => {
                    const selected = option.id === transition;
                    return (
                      <TouchableOpacity
                        key={option.id}
                        style={[styles.optionRow, selected && styles.optionRowSelected]}
                        onPress={() => {
                          setTransitionState(option.id);
                          if (isMixSession && mixId && savedMix) {
                            saveMix({
                              ...savedMix,
                              transition: option.id,
                              fadeOutSec:
                                getMixTransition(option.id).durationSec,
                            });
                          }
                          setShowTransitions(false);
                        }}
                      >
                        <View style={styles.optionTextWrap}>
                          <Text style={[styles.optionLabel, selected && styles.optionLabelSelected]}>
                            {option.label}
                          </Text>
                          {option.durationSec > 0 ? (
                            <Text style={styles.optionMeta}>
                              {option.curve === 'easeIn'
                                ? 'Holds volume, then drops near the end'
                                : option.curve === 'easeOut'
                                ? 'Fades early with a gentle tail'
                                : 'Steady volume fade'}
                            </Text>
                          ) : (
                            <Text style={styles.optionMeta}>Cut to next song at the timer</Text>
                          )}
                        </View>
                        {selected && <Text style={styles.optionCheck}>✓</Text>}
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </Pressable>
            </Pressable>
          </Modal>
        </>
      )}
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
      paddingHorizontal: 22,
    },
    centerState: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 20,
    },
    stateText: {
      color: colors.textSubtle,
      fontSize: 13,
      marginTop: 10,
    },
    emptyTitle: { color: colors.text, fontSize: 20, fontWeight: '800' },
    emptyText: {
      color: colors.textSubtle,
      fontSize: 14,
      textAlign: 'center',
      marginTop: 8,
      lineHeight: 20,
    },
    emptyBtn: {
      marginTop: 20,
      backgroundColor: colors.accent,
      paddingHorizontal: 20,
      paddingVertical: 11,
      borderRadius: 12,
    },
    emptyBtnText: { color: colors.accentText, fontWeight: '700' },
    topBar: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 12,
    },
    closeText: { color: colors.textSubtle, fontSize: 15, fontWeight: '600' },
    mixLabel: {
      color: colors.textSubtle,
      fontSize: 12,
      fontWeight: '700',
      letterSpacing: 1,
      flex: 1,
      textAlign: 'center',
      marginHorizontal: 12,
    },
    editText: { color: colors.accent, fontSize: 14, fontWeight: '700' },
    topBarSpacer: { width: 60 },
    artCard: {
      marginTop: 18,
      backgroundColor: colors.surface,
      borderRadius: 24,
      padding: 28,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
    },
    reelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      marginVertical: 38,
    },
    reel: {
      width: 46,
      height: 46,
      borderRadius: 23,
      borderWidth: 6,
      borderColor: colors.background,
      backgroundColor: colors.border,
    },
    tapeWindow: {
      backgroundColor: colors.background,
      paddingHorizontal: 18,
      paddingVertical: 10,
      borderRadius: 10,
    },
    tapeText: { color: colors.text, fontWeight: '800', letterSpacing: 2 },
    modeBadge: {
      color: colors.accent,
      fontSize: 12,
      fontWeight: '800',
      letterSpacing: 0.8,
      marginBottom: 6,
    },
    queueBadge: {
      color: colors.textSubtle,
      fontSize: 11,
      fontWeight: '700',
    },
    meta: { marginTop: 28 },
    title: { color: colors.text, fontSize: 24, fontWeight: '800' },
    artist: { color: colors.textSubtle, fontSize: 15, marginTop: 4 },
    progressWrap: { marginTop: 24 },
    progressTouch: {
      height: 24,
      justifyContent: 'center',
    },
    trackBar: {
      height: 6,
      backgroundColor: colors.surface,
      borderRadius: 3,
      overflow: 'hidden',
    },
    trackFill: { height: 6, backgroundColor: colors.accent },
    timeRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 4,
    },
    timeText: { color: colors.textSubtle, fontSize: 12, fontWeight: '600' },
    controls: {
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      gap: 26,
      marginTop: 30,
    },
    sideBtn: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: colors.surface,
      justifyContent: 'center',
      alignItems: 'center',
    },
    sideBtnText: { color: colors.text, fontSize: 20 },
    mainBtn: {
      width: 76,
      height: 76,
      borderRadius: 38,
      backgroundColor: colors.accent,
      justifyContent: 'center',
      alignItems: 'center',
    },
    mainBtnText: { color: colors.accentText, fontSize: 24, fontWeight: '800' },
    fadePill: {
      alignSelf: 'center',
      marginTop: 28,
      paddingHorizontal: 16,
      paddingVertical: 9,
      borderRadius: 20,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    fadePillActive: {
      borderColor: colors.accent,
      backgroundColor: colors.accentSoft,
    },
    fadeText: { color: colors.textSubtle, fontSize: 13, fontWeight: '700' },
    fadeTextActive: { color: colors.accent },
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.45)',
      justifyContent: 'flex-end',
    },
    modalCard: {
      backgroundColor: colors.background,
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      padding: 18,
      maxHeight: '72%',
      borderWidth: 1,
      borderColor: colors.border,
    },
    modalTitle: { color: colors.text, fontSize: 18, fontWeight: '800' },
    modalSub: { color: colors.textSubtle, fontSize: 13, marginTop: 4, marginBottom: 12 },
    modalList: { marginBottom: 4 },
    optionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 12,
      paddingHorizontal: 10,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      marginBottom: 8,
    },
    optionRowSelected: {
      borderColor: colors.accent,
      backgroundColor: colors.accentSoft,
    },
    optionTextWrap: { flex: 1, marginRight: 10 },
    optionLabel: { color: colors.text, fontSize: 14, fontWeight: '700' },
    optionLabelSelected: { color: colors.accent },
    optionMeta: { color: colors.textSubtle, fontSize: 12, marginTop: 3 },
    optionCheck: { color: colors.accent, fontSize: 16, fontWeight: '800' },
  });
