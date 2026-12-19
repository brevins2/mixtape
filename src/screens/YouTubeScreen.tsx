import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ThemeColors, useTheme } from '../theme/ThemeContext';
import { View, Text, TextInput, TouchableOpacity, FlatList, StyleSheet, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import YoutubePlayer, { YoutubeIframeRef } from 'react-native-youtube-iframe';

type YouTubeMixTrack = {
  id: string;
  videoId: string;
  title: string;
  channel: string;
  playMode: 'full' | 'timer';
  customDurationSec: number;
};

// Starter sample queue — replace with your MMKV-saved YouTube mixes
const INITIAL_QUEUE: YouTubeMixTrack[] = [
  {
    id: 'yt-1',
    videoId: 'jfKfPfyJRdk',
    title: 'lofi hip hop radio - beats to relax/study to',
    channel: 'Lofi Girl',
    playMode: 'timer',
    customDurationSec: 45,
  },
  {
    id: 'yt-2',
    videoId: '5qap5aO4i9A',
    title: 'Chill Mix Session',
    channel: 'Demo Channel',
    playMode: 'full',
    customDurationSec: 60,
  },
];

// Extracts a YouTube video ID from a full URL, youtu.be link, or raw 11-char ID
function extractVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;

  const match = trimmed.match(
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
  );
  return match ? match[1] : null;
}

const formatTime = (sec: number) => {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem}`;
};

export default function YouTubeTabScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const playerRef = useRef<YoutubeIframeRef>(null);

  const [queue, setQueue] = useState<YouTubeMixTrack[]>(INITIAL_QUEUE);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [urlInput, setUrlInput] = useState('');

  const currentTrack = queue[currentIndex];

  const skipToNext = useCallback(() => {
    if (queue.length === 0) return;
    setElapsedSec(0);
    setCurrentIndex(prev => (prev + 1) % queue.length);
    setIsPlaying(true);
  }, [queue.length]);

  const onStateChange = useCallback(
    (state: string) => {
      if (state === 'ended') {
        skipToNext();
      } else if (state === 'playing') {
        setIsPlaying(true);
      } else if (state === 'paused') {
        setIsPlaying(false);
      }
    },
    [skipToNext],
  );

  // Auto-skip timer watcher
  useEffect(() => {
    if (!isPlaying || !currentTrack) return;

    const interval = setInterval(async () => {
      try {
        const currentTime = await playerRef.current?.getCurrentTime();
        if (typeof currentTime === 'number') {
          setElapsedSec(currentTime);
          if (
            currentTrack.playMode === 'timer' &&
            currentTime >= currentTrack.customDurationSec
          ) {
            skipToNext();
          }
        }
      } catch {
        // Ignore transient WebView bridge errors while switching videos
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [isPlaying, currentTrack, skipToNext]);

  const handleAddVideo = () => {
    const videoId = extractVideoId(urlInput);
    if (!videoId) {
      Alert.alert(
        'Invalid YouTube Link',
        'Paste a valid YouTube URL (e.g. youtu.be/...) or 11-character video ID.',
      );
      return;
    }

    const newItem: YouTubeMixTrack = {
      id: `yt-${Date.now()}`,
      videoId,
      title: `YouTube Track (${videoId})`,
      channel: 'Added by You',
      playMode: 'timer',
      customDurationSec: 45,
    };

    setQueue(prev => [...prev, newItem]);
    setUrlInput('');
  };

  const toggleTrackTimer = (id: string) => {
    setQueue(prev =>
      prev.map(item =>
        item.id === id
          ? { ...item, playMode: item.playMode === 'full' ? 'timer' : 'full' }
          : item,
      ),
    );
  };

  const removeTrack = (id: string) => {
    setQueue(prev => {
      const next = prev.filter(item => item.id !== id);
      if (currentIndex >= next.length) {
        setCurrentIndex(0);
      }
      return next;
    });
  };

  const remainingTimerSec =
    currentTrack && currentTrack.playMode === 'timer'
      ? Math.max(0, currentTrack.customDurationSec - elapsedSec)
      : null;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.brandTitle}>YouTube Mix</Text>
          <Text style={styles.subtitle}>
            Queue videos with auto-skip timers
          </Text>
        </View>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>Foreground Only</Text>
        </View>
      </View>

      {/* Embedded YouTube Player */}
      <View style={styles.playerWrapper}>
        {currentTrack ? (
          <YoutubePlayer
            ref={playerRef}
            height={210}
            play={isPlaying}
            videoId={currentTrack.videoId}
            onChangeState={onStateChange}
          />
        ) : (
          <View style={styles.emptyPlayer}>
            <Text style={styles.emptyPlayerText}>Add a YouTube link below</Text>
          </View>
        )}
      </View>

      {/* Now Playing Control Strip */}
      {currentTrack && (
        <View style={styles.controlStrip}>
          <View style={styles.contrlPs}>
            <Text style={styles.nowPlayingTitle} numberOfLines={1}>
              {currentTrack.title}
            </Text>
            <Text style={styles.timerStatus}>
              {currentTrack.playMode === 'timer'
                ? `Auto-skip in ${formatTime(remainingTimerSec ?? 0)}`
                : `Playing full video • ${formatTime(elapsedSec)}`}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.controlBtn}
            onPress={() => setIsPlaying(p => !p)}
          >
            <Text style={styles.controlBtnText}>
              {isPlaying ? 'Pause' : 'Play'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.controlBtn, styles.skipBtn]}
            onPress={skipToNext}
          >
            <Text style={styles.skipBtnText}>Next ›</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Add Link Input */}
      <View style={styles.addBar}>
        <TextInput
          style={styles.input}
          placeholder="Paste YouTube link or video ID..."
          placeholderTextColor={colors.textSubtle}
          value={urlInput}
          onChangeText={setUrlInput}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <TouchableOpacity style={styles.addButton} onPress={handleAddVideo}>
          <Text style={styles.addButtonText}>+ Add</Text>
        </TouchableOpacity>
      </View>

      {/* Queue List */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Up Next ({queue.length})</Text>
        <Text style={styles.sectionHint}>Tap badge to toggle Full / 0:45</Text>
      </View>

      <FlatList
        data={queue}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <Text style={styles.emptyListText}>
            Your YouTube mix queue is empty.
          </Text>
        }
        renderItem={({ item, index }) => {
          const active = index === currentIndex;
          return (
            <TouchableOpacity
              style={[styles.trackRow, active && styles.trackRowActive]}
              onPress={() => {
                setCurrentIndex(index);
                setElapsedSec(0);
                setIsPlaying(true);
              }}
            >
              <View style={styles.trackIndex}>
                <Text
                  style={[
                    styles.trackIndexText,
                    active && styles.colored,
                  ]}
                >
                  {active ? '▶' : index + 1}
                </Text>
              </View>

              <View style={styles.trackInfo}>
                <Text style={styles.trackTitle} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={styles.trackChannel} numberOfLines={1}>
                  {item.channel}
                </Text>
              </View>

              <TouchableOpacity
                style={[
                  styles.modeBadge,
                  item.playMode === 'timer' && styles.modeBadgeTimer,
                ]}
                onPress={() => toggleTrackTimer(item.id)}
              >
                <Text
                  style={[
                    styles.modeBadgeText,
                    item.playMode === 'timer' && styles.modeBadgeTextTimer,
                  ]}
                >
                  {item.playMode === 'timer'
                    ? formatTime(item.customDurationSec)
                    : 'Full'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.removeBtn}
                onPress={() => removeTrack(item.id)}
              >
                <Text style={styles.removeBtnText}>✕</Text>
              </TouchableOpacity>
            </TouchableOpacity>
          );
        }}
      />
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 12,
  },
  brandTitle: { fontSize: 24, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 13, color: colors.textSubtle, marginTop: 2 },
  badge: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.surfaceHighlight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  badgeText: { color: colors.textSubtle, fontSize: 11, fontWeight: '600' },
  playerWrapper: {
    marginHorizontal: 14,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.surface,
  },
  emptyPlayer: {
    height: 210,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyPlayerText: { color: colors.textSubtle, fontSize: 14 },
  controlStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 14,
    marginTop: 10,
    backgroundColor: colors.surface,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: colors.surfaceHighlight,
  },
  contrlPs: { flex: 1, marginRight: 10 },
  nowPlayingTitle: { color: colors.text, fontSize: 14, fontWeight: '700' },
  timerStatus: {
    color: colors.accent,
    fontSize: 12,
    marginTop: 2,
    fontWeight: '600',
  },
  controlBtn: {
    backgroundColor: colors.surfaceHighlight,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    marginLeft: 6,
  },
  controlBtnText: { color: colors.text, fontSize: 12, fontWeight: '700' },
  skipBtn: { backgroundColor: colors.accent },
  skipBtnText: { color: colors.accentText, fontSize: 12, fontWeight: '700' },
  addBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 14,
    marginTop: 14,
    gap: 8,
  },
  input: {
    flex: 1,
    height: 44,
    backgroundColor: colors.surface,
    borderRadius: 10,
    paddingHorizontal: 12,
    color: colors.text,
    fontSize: 14,
    borderWidth: 1,
    borderColor: colors.surfaceHighlight,
  },
  addButton: {
    height: 44,
    paddingHorizontal: 16,
    backgroundColor: colors.accent,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addButtonText: { color: colors.accentText, fontWeight: '700', fontSize: 14 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginTop: 18,
    marginBottom: 8,
  },
  sectionTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
  sectionHint: { color: colors.textSubtle, fontSize: 12 },
  listContent: { paddingHorizontal: 14, paddingBottom: 24 },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  trackRowActive: {
    borderColor: colors.accent,
    backgroundColor: colors.surfaceAlt,
  },
  trackIndex: { width: 26, alignItems: 'center' },
  trackIndexText: { color: colors.textSubtle, fontSize: 13, fontWeight: '700' },
  colored: { color: colors.accent },
  trackInfo: { flex: 1, marginRight: 8 },
  trackTitle: { color: colors.text, fontSize: 14, fontWeight: '600' },
  trackChannel: { color: colors.textSubtle, fontSize: 12, marginTop: 2 },
  modeBadge: {
    backgroundColor: colors.surfaceHighlight,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    marginRight: 8,
  },
  modeBadgeTimer: {
    backgroundColor: colors.accentSoft,
  },
  modeBadgeText: { color: colors.textMuted, fontSize: 11, fontWeight: '700' },
  modeBadgeTextTimer: { color: colors.accent },
  removeBtn: { paddingHorizontal: 6, paddingVertical: 4 },
  removeBtnText: { color: colors.textSubtle, fontSize: 14, fontWeight: '700' },
  emptyListText: {
    color: colors.textSubtle,
    textAlign: 'center',
    marginTop: 24,
    fontSize: 14,
  },
});
