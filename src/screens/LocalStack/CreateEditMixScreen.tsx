import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Modal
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

type Props = NativeStackScreenProps<LocalStackParamList, 'CreateEditMix'>;

const TIMER_PRESETS = [30, 45, 60, 80, 90];

const formatSec = (sec: number) => {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
};

export default function CreateEditMixScreen({ navigation, route }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { getMix, saveMix } = useMixes();
  const { session } = usePlayback();
  const { mixId, mixName, tracks: incomingTracks } = route.params;
  const savedMix = mixId ? getMix(mixId) : undefined;
  const [name, setName] = useState(
    mixName ?? savedMix?.name ?? 'Untitled Mix',
  );
  const [tracks, setTracks] = useState<MixTrack[]>(
    incomingTracks ?? savedMix?.tracks ?? [],
  );
  const [transition, setTransition] = useState<MixTransitionId>(
    resolveMixTransition(savedMix?.transition, savedMix?.fadeOutSec),
  );
  const [showTransitions, setShowTransitions] = useState(false);
  const [editingTrack, setEditingTrack] = useState<MixTrack | null>(null);
  const [customTimerInput, setCustomTimerInput] = useState('');

  const openTrackTimer = (track: MixTrack) => {
    setEditingTrack(track);
    setCustomTimerInput(
      track.customDurationSec > 0 ? String(track.customDurationSec) : '',
    );
  };

  const applyCustomTimer = () => {
    if (!editingTrack) return;
    const parsed = parseInt(customTimerInput.trim(), 10);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    updateTrackMode(editingTrack.id, 'timer', parsed);
  };

  // Sync when returning from Phone Library with newly picked tracks.
  useEffect(() => {
    if (incomingTracks) {
      setTracks(incomingTracks);
    }
  }, [incomingTracks]);

  useEffect(() => {
    setTransition(resolveMixTransition(savedMix?.transition, savedMix?.fadeOutSec));
  }, [savedMix?.id, savedMix?.transition, savedMix?.fadeOutSec]);

  const handleStartMix = () => {
    if (tracks.length === 0) return;
    const id = mixId ?? `mix-${Date.now()}`;
    const mix: SavedMix = {
      id,
      name: name.trim() || 'Untitled Mix',
      tracks,
      fadeOutSec: transition === 'none' ? 0 : 3,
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
    setEditingTrack(null);
  };

  const applyTimerToAll = (sec: number) => {
    setTracks(prev =>
      prev.map(t => ({ ...t, playMode: 'timer', customDurationSec: sec })),
    );
  };

  const renderItem = ({
    item,
    drag,
    isActive,
    getIndex,
  }: RenderItemParams<MixTrack>) => {
    const index = getIndex() ?? 0;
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
          style={[styles.chip, item.playMode === 'timer' && styles.chipTimer]}
          onPress={() => openTrackTimer(item)}
        >
          <Text
            style={[
              styles.chipText,
              item.playMode === 'timer' && styles.chipTextTimer,
            ]}
          >
            {item.playMode === 'timer'
              ? formatSec(item.customDurationSec)
              : 'Full'}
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
              })
            }
          >
            <Text style={styles.secondaryBtnText}>+ Add Songs</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.presetBtn}
            onPress={() => applyTimerToAll(45)}
          >
            <Text style={styles.presetBtnText}>All 0:45</Text>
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
        data={tracks}
        keyExtractor={item => item.id}
        onDragEnd={({ data }) => setTracks(data)}
        renderItem={renderItem}
        contentContainerStyle={[
          styles.list,
          !!session && styles.listWithPlayer,
        ]}
      />

      <View style={[styles.footer, !!session && styles.footerWithPlayer]}>
        <TouchableOpacity
          style={[styles.playBtn, tracks.length === 0 && styles.disabled]}
          disabled={tracks.length === 0}
          onPress={handleStartMix}
        >
          <Text style={styles.playBtnText}>Start Mix ({tracks.length})</Text>
        </TouchableOpacity>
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
            <Text style={styles.modalSub}>Choose how songs end when auto-skip is on.</Text>
            {MIX_TRANSITIONS.map(option => {
              const selected = option.id === transition;
              return (
                <TouchableOpacity
                  key={option.id}
                  style={[styles.optionRow, selected && styles.optionRowSelected]}
                  onPress={() => {
                    setTransition(option.id);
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
            <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowTransitions(false)}>
              <Text style={styles.cancelText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Per-Song Timer Modal */}
      <Modal
        visible={!!editingTrack}
        transparent
        animationType="fade"
        onRequestClose={() => setEditingTrack(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Playback Timer</Text>
            <Text style={styles.modalSub} numberOfLines={1}>
              {editingTrack?.title}
            </Text>

            <TouchableOpacity
              style={styles.modalOption}
              onPress={() =>
                editingTrack && updateTrackMode(editingTrack.id, 'full')
              }
            >
              <Text style={styles.modalOptionText}>Play Full Song</Text>
            </TouchableOpacity>

            <View style={styles.presetGrid}>
              {TIMER_PRESETS.map(sec => (
                <TouchableOpacity
                  key={sec}
                  style={styles.presetChip}
                  onPress={() =>
                    editingTrack &&
                    updateTrackMode(editingTrack.id, 'timer', sec)
                  }
                >
                  <Text style={styles.presetChipText}>{formatSec(sec)}</Text>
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
                placeholder="Custom seconds"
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
              style={styles.cancelBtn}
              onPress={() => setEditingTrack(null)}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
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
    paddingHorizontal: 14,
    height: 42,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  presetBtnText: { color: colors.textMuted, fontWeight: '600', fontSize: 13 },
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
  transitionLabel: { color: colors.textSubtle, fontSize: 12, fontWeight: '700' },
  transitionValue: { color: colors.text, fontSize: 14, fontWeight: '700', marginTop: 3 },
  transitionChevron: { color: colors.textSubtle, fontSize: 22, fontWeight: '600' },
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
  list: { paddingHorizontal: 14, paddingBottom: 92 },
  listWithPlayer: { paddingBottom: 162 },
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
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 14,
    backgroundColor: colors.background,
    borderTopWidth: 1,
    borderTopColor: colors.surface,
  },
  footerWithPlayer: { bottom: 76 },
  playBtn: {
    backgroundColor: colors.accent,
    height: 50,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  disabled: { opacity: 0.45 },
  playBtnText: { color: colors.accentText, fontSize: 16, fontWeight: '800' },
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
  modalTitle: { color: colors.text, fontSize: 18, fontWeight: '800' },
  modalSub: { color: colors.textSubtle, fontSize: 13, marginTop: 4, marginBottom: 16 },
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
});
