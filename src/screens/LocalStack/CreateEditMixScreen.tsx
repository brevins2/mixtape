import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import DraggableFlatList, {
  RenderItemParams,
} from 'react-native-draggable-flatlist';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { LocalStackParamList } from '../LocalScreen';
import type { MixTrack, SavedMix } from '../../type/mix';
import { ThemeColors, useTheme } from '../../theme/ThemeContext';
import { useMixes } from '../../context/MixesContext';
import { usePlayback } from '../../context/PlaybackContext';
import {
  MIX_TRANSITIONS,
  getMixTransition,
  resolveMixTransition,
  type MixTransitionId,
} from '../../utils/mixTransition';
import {
  clampStartOffsetSec,
  getTrackPlaybackWindow,
  getTrackStartOffsetSec,
} from '../../utils/playbackTiming';

type Props = NativeStackScreenProps<LocalStackParamList, 'CreateEditMix'>;

const TIMER_PRESETS = [30, 45, 60, 80, 90];
const START_PRESETS = [0, 15, 30, 45, 60];

const formatSec = (sec: number) => {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
};

export default function CreateEditMixScreen({ navigation, route }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { getMix, saveMix, deleteMix } = useMixes();
  const { session, resetPlayback } = usePlayback();
  const {
    mixId,
    mixName,
    tracks: incomingTracks,
    transition: routeTransition,
  } = route.params;
  const savedMix = mixId ? getMix(mixId) : undefined;
  const [name, setName] = useState(mixName ?? savedMix?.name ?? 'Untitled Mix');
  const [tracks, setTracks] = useState<MixTrack[]>(
    incomingTracks ?? savedMix?.tracks ?? [],
  );
  const [transition, setTransition] = useState<MixTransitionId>(
    resolveMixTransition(
      routeTransition ?? savedMix?.transition,
      savedMix?.fadeOutSec,
    ),
  );
  const [showTransitions, setShowTransitions] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [timerTarget, setTimerTarget] = useState<
    { scope: 'all' } | { scope: 'track'; trackId: string } | null
  >(null);
  const [customTimerInput, setCustomTimerInput] = useState('');
  const [customStartInput, setCustomStartInput] = useState('');
  const targetTrack =
    timerTarget?.scope === 'track'
      ? tracks.find(t => t.id === timerTarget.trackId)
      : undefined;

  const openTrackTimer = (track: MixTrack) => {
    setTimerTarget({ scope: 'track', trackId: track.id });
    setCustomTimerInput(
      track.playMode === 'timer' && track.customDurationSec > 0
        ? String(track.customDurationSec)
        : '',
    );
    const startSec = getTrackStartOffsetSec(track);
    setCustomStartInput(startSec > 0 ? String(Math.floor(startSec)) : '');
  };

  const openAllTimer = () => {
    setTimerTarget({ scope: 'all' });
    const first = tracks[0];
    const allSameTimer =
      !!first &&
      first.playMode === 'timer' &&
      first.customDurationSec > 0 &&
      tracks.every(
        t =>
          t.playMode === 'timer' &&
          t.customDurationSec === first.customDurationSec,
      );
    setCustomTimerInput(
      allSameTimer ? String(first.customDurationSec) : '',
    );
    const firstStart = first ? getTrackStartOffsetSec(first) : 0;
    const allSameStart =
      !!first &&
      tracks.every(t => getTrackStartOffsetSec(t) === firstStart);
    setCustomStartInput(
      allSameStart && firstStart > 0 ? String(Math.floor(firstStart)) : '',
    );
  };

  const applyCustomTimer = () => {
    if (!timerTarget) return;
    const parsed = parseInt(customTimerInput.trim(), 10);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    applyTimer(parsed);
  };

  const applyCustomStart = () => {
    if (!timerTarget) return;
    const parsed = parseInt(customStartInput.trim(), 10);
    if (!Number.isFinite(parsed) || parsed < 0) return;
    applyStart(parsed);
  };

  // Sync when returning from Phone Library with newly picked tracks.
  useEffect(() => {
    if (incomingTracks) {
      setTracks(incomingTracks);
    }
  }, [incomingTracks]);

  // Keep the local selection in sync when returning from Phone Library. The
  // route param carries the effect chosen before opening the picker; do not
  // reset it when saving the mix updates savedMix later on.
  useEffect(() => {
    if (routeTransition === undefined) return;
    setTransition(resolveMixTransition(routeTransition, undefined));
  }, [routeTransition]);

  const handleStartMix = () => {
    if (tracks.length === 0) return;
    const id = mixId ?? `mix-${Date.now()}`;
    const mix: SavedMix = {
      id,
      name: name.trim() || 'Untitled Mix',
      tracks,
      fadeOutSec: getMixTransition(transition).durationSec,
      transition,
    };
    saveMix(mix);
    navigation.navigate('NowPlayingMix', {
      mixId: id,
      tracks,
      sourceTitle: mix.name,
      isMix: true,
      fadeOutSec: mix.fadeOutSec,
      transition: mix.transition,
    });
  };

  const removeTrack = (id: string) => {
    setTracks(prev => prev.filter(t => t.id !== id));
  };

  const handleDeleteMix = () => {
    if (!savedMix) return;
    const deletedId = savedMix.id;
    deleteMix(deletedId);
    if (session?.mixId === deletedId) {
      resetPlayback().catch(() => {});
    }
    setShowDeleteConfirm(false);
    navigation.popToTop();
  };

  const updateTrackMode = (
    id: string,
    playMode: 'full' | 'timer',
    customDurationSec?: number,
  ) => {
    setTracks(prev =>
      prev.map(t =>
        t.id === id
          ? {
              ...t,
              playMode,
              customDurationSec: customDurationSec ?? t.customDurationSec,
            }
          : t,
      ),
    );
  };

  const applyTimerToAll = (sec: number) => {
    setTracks(prev =>
      prev.map(t => ({ ...t, playMode: 'timer', customDurationSec: sec })),
    );
  };

  const applyFullToAll = () => {
    setTracks(prev => prev.map(t => ({ ...t, playMode: 'full' })));
  };

  const applyTimer = (sec: number) => {
    if (!timerTarget) return;
    if (timerTarget.scope === 'all') {
      applyTimerToAll(sec);
    } else {
      updateTrackMode(timerTarget.trackId, 'timer', sec);
    }
  };

  const applyFull = () => {
    if (!timerTarget) return;
    if (timerTarget.scope === 'all') {
      applyFullToAll();
    } else {
      updateTrackMode(timerTarget.trackId, 'full');
    }
  };

  const applyStartToTrack = (id: string, startSec: number) => {
    setTracks(prev =>
      prev.map(t =>
        t.id === id
          ? {
              ...t,
              startOffsetSec: clampStartOffsetSec(startSec, t.durationSec),
            }
          : t,
      ),
    );
  };

  const applyStartToAll = (startSec: number) => {
    setTracks(prev =>
      prev.map(t => ({
        ...t,
        startOffsetSec: clampStartOffsetSec(startSec, t.durationSec),
      })),
    );
  };

  const applyStart = (sec: number) => {
    if (!timerTarget) return;
    if (timerTarget.scope === 'all') {
      applyStartToAll(sec);
    } else {
      applyStartToTrack(timerTarget.trackId, sec);
    }
  };

  const allTimerLabel = useMemo(() => {
    if (tracks.length === 0) return 'All 0:45';
    const first = tracks[0];
    if (first.playMode === 'full') {
      return tracks.every(t => t.playMode === 'full') ? 'All Full' : 'All 0:45';
    }
    if (
      first.playMode === 'timer' &&
      first.customDurationSec > 0 &&
      tracks.every(
        t =>
          t.playMode === 'timer' &&
          t.customDurationSec === first.customDurationSec,
      )
    ) {
      return `All ${formatSec(first.customDurationSec)}`;
    }
    return 'All 0:45';
  }, [tracks]);

  const allStartLabel = useMemo(() => {
    if (tracks.length === 0) return 'All Start';
    const firstStart = getTrackStartOffsetSec(tracks[0]);
    const allSame = tracks.every(
      t => getTrackStartOffsetSec(t) === firstStart,
    );
    return allSame && firstStart > 0
      ? `All Start ${formatSec(firstStart)}`
      : 'All Start';
  }, [tracks]);

  const renderItem = ({
    item,
    drag,
    isActive,
    getIndex,
  }: RenderItemParams<MixTrack>) => {
    const index = getIndex() ?? 0;
    const timing = getTrackPlaybackWindow(item);
    const hasStart = timing.startSec > 0;
    const isTimer = timing.isTimed;
    const customTiming = hasStart || isTimer;
    const timingLabel = hasStart
      ? `${formatSec(timing.startSec)}–${formatSec(timing.endSec)}`
      : isTimer
      ? formatSec(item.customDurationSec)
      : 'Full';
    return (
      <View style={[styles.row, isActive && styles.rowDragging]}>
        <TouchableOpacity onLongPress={drag} style={styles.handle}>
          <Text style={styles.handleText}>☰</Text>
        </TouchableOpacity>

        <View style={styles.info}>
          <Text style={styles.title} numberOfLines={1}>
            {index + 1}. {item.title}
          </Text>
          <Text style={styles.artist} numberOfLines={1}>
            {item.artist} • {formatSec(item.durationSec)}
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.chip, customTiming && styles.chipTimer]}
          onPress={() => openTrackTimer(item)}
          accessibilityRole="button"
          accessibilityLabel={`Edit timing for ${item.title}`}
        >
          <Text
            style={[
              styles.chipText,
              customTiming && styles.chipTextTimer,
            ]}
          >
            {timingLabel}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.removeBtn}
          onPress={() => removeTrack(item.id)}
        >
          <Text style={styles.removeText}>✕</Text>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <View style={styles.topSection}>
        <TextInput
          style={styles.nameInput}
          value={name}
          onChangeText={setName}
          placeholder="Mix name..."
          placeholderTextColor={colors.textSubtle}
        />

        <View style={styles.toolbar}>
          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() =>
              navigation.navigate('PhoneLibrary', {
                mode: 'pick',
                mixId,
                mixName: name,
                tracks,
                transition,
              })
            }
          >
            <Text style={styles.secondaryBtnText}>+ Add Songs</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.presetBtn}
            onPress={openAllTimer}
          >
            <Text style={styles.presetBtnText}>{allStartLabel}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.presetBtn}
            onPress={openAllTimer}
          >
            <Text style={styles.presetBtnText}>{allTimerLabel}</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.transitionRow}
          onPress={() => setShowTransitions(true)}
        >
          <View style={styles.transitionTextWrap}>
            <Text style={styles.transitionLabel}>Transition</Text>
            <Text style={styles.transitionValue}>
              {getMixTransition(transition).label}
            </Text>
          </View>
          <Text style={styles.transitionChevron}>›</Text>
        </TouchableOpacity>
      </View>

      <DraggableFlatList
        containerStyle={styles.listContainer}
        data={tracks}
        keyExtractor={item => item.id}
        onDragEnd={({ data }) => setTracks(data)}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
      />

      <View style={[styles.footer, !!session && styles.footerWithPlayer]}>
        <TouchableOpacity
          style={[styles.playBtn, tracks.length === 0 && styles.disabled]}
          disabled={tracks.length === 0}
          onPress={handleStartMix}
        >
          <Text style={styles.playBtnText}>Start Mix ({tracks.length})</Text>
        </TouchableOpacity>
        {!!savedMix && (
          <TouchableOpacity
            style={styles.deleteMixBtn}
            onPress={() => setShowDeleteConfirm(true)}
            accessibilityRole="button"
            accessibilityLabel="Delete mix"
          >
            <Text style={styles.deleteMixBtnText}>Delete Mix</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Transition Picker Modal */}
      <Modal
        visible={showTransitions}
        transparent
        animationType="fade"
        onRequestClose={() => setShowTransitions(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Song transition</Text>
            <Text style={styles.modalSub}>
              Choose how songs end when auto-skip is on.
            </Text>
            {MIX_TRANSITIONS.map(option => {
              const selected = option.id === transition;
              return (
                <TouchableOpacity
                  key={option.id}
                  style={[
                    styles.optionRow,
                    selected && styles.optionRowSelected,
                  ]}
                  onPress={() => {
                    setTransition(option.id);
                    setShowTransitions(false);
                  }}
                >
                  <View style={styles.optionTextWrap}>
                    <Text
                      style={[
                        styles.optionLabel,
                        selected && styles.optionLabelSelected,
                      ]}
                    >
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
                      <Text style={styles.optionMeta}>
                        Cut to next song at the timer
                      </Text>
                    )}
                  </View>
                  {selected && <Text style={styles.optionCheck}>✓</Text>}
                </TouchableOpacity>
              );
            })}
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={() => setShowTransitions(false)}
            >
              <Text style={styles.cancelText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Timing Modal (single song or all songs) */}
      <Modal
        visible={!!timerTarget}
        transparent
        animationType="fade"
        onRequestClose={() => setTimerTarget(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, styles.timingModalCard]}>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.modalTitle}>
                {timerTarget?.scope === 'all'
                  ? 'Timing for All Songs'
                  : 'Song Timing'}
              </Text>
              <Text style={styles.modalSub} numberOfLines={2}>
                {timerTarget?.scope === 'all'
                  ? `Change the start and play length for all ${tracks.length} ${
                      tracks.length === 1 ? 'song' : 'songs'
                    }.`
                  : targetTrack?.title ?? ''}
              </Text>

              <Text style={styles.sectionLabel}>START AT</Text>
              <Text style={styles.sectionHint}>
                Where each song begins playing.
              </Text>
              <View style={styles.presetGrid}>
                {START_PRESETS.map(sec => (
                  <TouchableOpacity
                    key={sec}
                    style={styles.presetChip}
                    onPress={() => {
                      setCustomStartInput(String(sec));
                      applyStart(sec);
                    }}
                  >
                    <Text style={styles.presetChipText}>
                      {formatSec(sec)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.customTimerRow}>
                <TextInput
                  style={styles.customTimerInput}
                  value={customStartInput}
                  onChangeText={text =>
                    setCustomStartInput(text.replace(/[^0-9]/g, ''))
                  }
                  placeholder="Custom start seconds"
                  placeholderTextColor={colors.textSubtle}
                  keyboardType="number-pad"
                />
                <TouchableOpacity
                  style={styles.customTimerApply}
                  onPress={applyCustomStart}
                >
                  <Text style={styles.customTimerApplyText}>Set Start</Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.sectionLabel}>PLAY LENGTH</Text>
              <Text style={styles.sectionHint}>
                Timer counts from the chosen start point.
              </Text>

              <TouchableOpacity style={styles.modalOption} onPress={applyFull}>
                <Text style={styles.modalOptionText}>
                  {timerTarget?.scope === 'all'
                    ? 'Play Full Songs'
                    : 'Play Full Song'}
                </Text>
              </TouchableOpacity>

              <View style={styles.presetGrid}>
                {TIMER_PRESETS.map(sec => (
                  <TouchableOpacity
                    key={sec}
                    style={styles.presetChip}
                    onPress={() => {
                      setCustomTimerInput(String(sec));
                      applyTimer(sec);
                    }}
                  >
                    <Text style={styles.presetChipText}>
                      {formatSec(sec)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.customTimerRow}>
                <TextInput
                  style={styles.customTimerInput}
                  value={customTimerInput}
                  onChangeText={text =>
                    setCustomTimerInput(text.replace(/[^0-9]/g, ''))
                  }
                  placeholder="Custom play seconds"
                  placeholderTextColor={colors.textSubtle}
                  keyboardType="number-pad"
                />
                <TouchableOpacity
                  style={styles.customTimerApply}
                  onPress={applyCustomTimer}
                >
                  <Text style={styles.customTimerApplyText}>Set Timer</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={styles.doneBtn}
                onPress={() => setTimerTarget(null)}
              >
                <Text style={styles.doneBtnText}>Done</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        visible={showDeleteConfirm}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDeleteConfirm(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Delete Mix</Text>
            <Text style={styles.modalSub}>
              Delete &quot;{name.trim() || savedMix?.name || 'Untitled Mix'}
              &quot;? This cannot be undone.
            </Text>
            <View style={styles.confirmActions}>
              <TouchableOpacity
                style={styles.confirmCancelBtn}
                onPress={() => setShowDeleteConfirm(false)}
              >
                <Text style={styles.confirmCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.confirmDeleteBtn}
                onPress={handleDeleteMix}
              >
                <Text style={styles.confirmDeleteText}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    topSection: { padding: 14, gap: 10 },
    nameInput: {
      backgroundColor: colors.surface,
      color: colors.text,
      borderRadius: 12,
      paddingHorizontal: 14,
      height: 48,
      fontSize: 16,
      fontWeight: '700',
      borderWidth: 1,
      borderColor: colors.border,
    },
    toolbar: { flexDirection: 'row', gap: 10 },
    secondaryBtn: {
      flex: 1,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.accent,
      height: 42,
      borderRadius: 10,
      justifyContent: 'center',
      alignItems: 'center',
    },
    secondaryBtnText: { color: colors.accent, fontWeight: '700' },
    presetBtn: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 10,
      height: 42,
      borderRadius: 10,
      justifyContent: 'center',
      alignItems: 'center',
    },
    presetBtnText: { color: colors.textMuted, fontWeight: '600', fontSize: 12 },
    transitionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    transitionTextWrap: { flex: 1, marginRight: 10 },
    transitionLabel: {
      color: colors.textSubtle,
      fontSize: 12,
      fontWeight: '700',
    },
    transitionValue: {
      color: colors.text,
      fontSize: 14,
      fontWeight: '700',
      marginTop: 3,
    },
    transitionChevron: {
      color: colors.textSubtle,
      fontSize: 22,
      fontWeight: '600',
    },
    optionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 12,
      paddingHorizontal: 10,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceAlt,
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
    listContainer: { flex: 1 },
    list: { paddingHorizontal: 14, paddingBottom: 12 },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderRadius: 12,
      paddingVertical: 10,
      paddingHorizontal: 8,
      marginBottom: 8,
    },
    rowDragging: {
      borderWidth: 1,
      borderColor: colors.accent,
      backgroundColor: colors.surfaceAlt,
    },
    handle: { paddingHorizontal: 8, paddingVertical: 6 },
    handleText: { color: colors.textSubtle, fontSize: 16 },
    info: { flex: 1, marginRight: 8 },
    title: { color: colors.text, fontSize: 14, fontWeight: '700' },
    artist: { color: colors.textSubtle, fontSize: 12, marginTop: 2 },
    chip: {
      backgroundColor: colors.border,
      paddingHorizontal: 9,
      paddingVertical: 5,
      borderRadius: 8,
      marginRight: 6,
    },
    chipTimer: { backgroundColor: colors.accentSoft },
    chipText: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
    chipTextTimer: { color: colors.accent },
    removeBtn: { paddingHorizontal: 6, paddingVertical: 4 },
    removeText: { color: colors.textSubtle, fontSize: 14, fontWeight: '700' },
    footer: {
      paddingHorizontal: 14,
      paddingTop: 12,
      paddingBottom: 14,
      backgroundColor: colors.background,
      borderTopWidth: 1,
      borderTopColor: colors.surface,
    },
    footerWithPlayer: { marginBottom: 76 },
    playBtn: {
      backgroundColor: colors.accent,
      height: 50,
      borderRadius: 14,
      justifyContent: 'center',
      alignItems: 'center',
    },
    disabled: { opacity: 0.45 },
    playBtnText: { color: colors.accentText, fontSize: 16, fontWeight: '800' },
    deleteMixBtn: {
      marginTop: 10,
      height: 44,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.danger,
      backgroundColor: colors.surface,
      justifyContent: 'center',
      alignItems: 'center',
    },
    deleteMixBtnText: { color: colors.danger, fontSize: 14, fontWeight: '800' },
    modalBackdrop: {
      flex: 1,
      backgroundColor: colors.overlay,
      justifyContent: 'center',
      padding: 24,
    },
    modalCard: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 20,
      borderWidth: 1,
      borderColor: colors.border,
    },
    timingModalCard: { maxHeight: '90%' },
    modalTitle: { color: colors.text, fontSize: 18, fontWeight: '800' },
    modalSub: {
      color: colors.textSubtle,
      fontSize: 13,
      marginTop: 4,
      marginBottom: 16,
    },
    sectionLabel: {
      color: colors.text,
      fontSize: 13,
      fontWeight: '800',
      letterSpacing: 0.3,
    },
    sectionHint: {
      color: colors.textSubtle,
      fontSize: 12,
      marginTop: 2,
      marginBottom: 10,
    },
    doneBtn: {
      backgroundColor: colors.accent,
      height: 44,
      borderRadius: 10,
      justifyContent: 'center',
      alignItems: 'center',
      marginTop: 4,
    },
    doneBtnText: { color: colors.accentText, fontWeight: '800', fontSize: 14 },
    modalOption: {
      backgroundColor: colors.border,
      paddingVertical: 12,
      borderRadius: 10,
      alignItems: 'center',
      marginBottom: 12,
    },
    modalOptionText: { color: colors.text, fontWeight: '700' },
    presetGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginBottom: 12,
    },
    presetChip: {
      flexGrow: 1,
      flexBasis: '28%',
      backgroundColor: colors.accentSoft,
      paddingVertical: 12,
      borderRadius: 10,
      alignItems: 'center',
    },
    presetChipText: { color: colors.accent, fontWeight: '800' },
    customTimerRow: {
      flexDirection: 'row',
      gap: 8,
      marginBottom: 12,
    },
    customTimerInput: {
      flex: 1,
      backgroundColor: colors.surfaceAlt,
      color: colors.text,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 12,
      height: 44,
    },
    customTimerApply: {
      backgroundColor: colors.accent,
      paddingHorizontal: 14,
      borderRadius: 10,
      justifyContent: 'center',
      alignItems: 'center',
    },
    customTimerApplyText: {
      color: colors.accentText,
      fontWeight: '700',
      fontSize: 13,
    },
    cancelBtn: { alignItems: 'center', paddingVertical: 8 },
    cancelText: { color: colors.textSubtle, fontWeight: '600' },
    confirmActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
    confirmCancelBtn: {
      flex: 1,
      height: 44,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceAlt,
      justifyContent: 'center',
      alignItems: 'center',
    },
    confirmCancelText: { color: colors.textMuted, fontWeight: '700' },
    confirmDeleteBtn: {
      flex: 1,
      height: 44,
      borderRadius: 10,
      backgroundColor: colors.danger,
      justifyContent: 'center',
      alignItems: 'center',
    },
    confirmDeleteText: { color: colors.accentText, fontWeight: '800' },
  });
