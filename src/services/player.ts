import TrackPlayer, {
  AppKilledPlaybackBehavior,
  Capability,
  RepeatMode,
} from 'react-native-track-player';

let playerReadyPromise: Promise<void> | null = null;

export function ensurePlayerReady(): Promise<void> {
  if (!playerReadyPromise) {
    playerReadyPromise = (async () => {
      try {
        await TrackPlayer.setupPlayer({
          autoHandleInterruptions: true,
        });
      } catch (error) {
        const err = error as { code?: string; message?: string };
        const alreadyInitialized =
          err?.code === 'player_already_initialized' ||
          err?.message?.includes('already been initialized');
        if (!alreadyInitialized) {
          throw error;
        }
      }

      await TrackPlayer.updateOptions({
        android: {
          appKilledPlaybackBehavior:
            AppKilledPlaybackBehavior.StopPlaybackAndRemoveNotification,
          alwaysPauseOnInterruption: false,
        },
        progressUpdateEventInterval: 0.5,
        capabilities: [
          Capability.Play,
          Capability.Pause,
          Capability.Stop,
          Capability.SkipToNext,
          Capability.SkipToPrevious,
          Capability.SeekTo,
        ],
        compactCapabilities: [
          Capability.Play,
          Capability.Pause,
          Capability.SkipToNext,
        ],
        notificationCapabilities: [
          Capability.Play,
          Capability.Pause,
          Capability.Stop,
          Capability.SkipToNext,
          Capability.SkipToPrevious,
          Capability.SeekTo,
        ],
      });

      await TrackPlayer.setRepeatMode(RepeatMode.Queue);
    })().catch(error => {
      playerReadyPromise = null;
      throw error;
    });
  }

  return playerReadyPromise;
}
