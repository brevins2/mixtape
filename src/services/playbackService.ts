import TrackPlayer, { Event } from 'react-native-track-player';

export async function playbackService() {
  TrackPlayer.addEventListener(Event.RemotePlay, () => {
    TrackPlayer.play().catch(() => {});
  });

  TrackPlayer.addEventListener(Event.RemotePause, () => {
    TrackPlayer.pause().catch(() => {});
  });

  TrackPlayer.addEventListener(Event.RemoteStop, () => {
    TrackPlayer.stop().catch(() => {});
  });

  TrackPlayer.addEventListener(Event.RemoteNext, () => {
    TrackPlayer.skipToNext().catch(() => {});
  });

  TrackPlayer.addEventListener(Event.RemotePrevious, () => {
    TrackPlayer.skipToPrevious().catch(() => {});
  });

  TrackPlayer.addEventListener(Event.RemoteSeek, ({ position }) => {
    TrackPlayer.seekTo(position).catch(() => {});
  });

  TrackPlayer.addEventListener(Event.RemoteJumpForward, ({ interval }) => {
    TrackPlayer.getProgress()
      .then(progress => TrackPlayer.seekTo(progress.position + interval))
      .catch(() => {});
  });

  TrackPlayer.addEventListener(Event.RemoteJumpBackward, ({ interval }) => {
    TrackPlayer.getProgress()
      .then(progress =>
        TrackPlayer.seekTo(Math.max(0, progress.position - interval)),
      )
      .catch(() => {});
  });

  TrackPlayer.addEventListener(Event.RemoteDuck, async ({ permanent }) => {
    try {
      // Transient ducks are handled by the platform (volume ducking). Only a
      // permanent loss of audio focus should pause playback.
      if (permanent) {
        await TrackPlayer.pause();
      }
    } catch {
      // Ignore interruption handling errors.
    }
  });
}
