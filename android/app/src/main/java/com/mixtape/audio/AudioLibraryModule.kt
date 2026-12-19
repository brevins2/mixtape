package com.mixtape.audio

import android.content.ContentUris
import android.provider.MediaStore
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class AudioLibraryModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

  override fun getName() = NAME

  @ReactMethod
  fun getAudioFiles(promise: Promise) {
    try {
      val resolver = reactApplicationContext.contentResolver
      val collection = MediaStore.Audio.Media.EXTERNAL_CONTENT_URI
      val projection = arrayOf(
        MediaStore.Audio.Media._ID,
        MediaStore.Audio.Media.TITLE,
        MediaStore.Audio.Media.ARTIST,
        MediaStore.Audio.Media.DURATION,
      )
      val selection = "${MediaStore.Audio.Media.DURATION} > 0"
      val sortOrder = "${MediaStore.Audio.Media.DATE_ADDED} DESC"

      val result = Arguments.createArray()

      resolver.query(collection, projection, selection, null, sortOrder)?.use { cursor ->
        val idColumn = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media._ID)
        val titleColumn = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.TITLE)
        val artistColumn = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ARTIST)
        val durationColumn = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DURATION)

        while (cursor.moveToNext()) {
          val id = cursor.getLong(idColumn)
          val title = cursor.getString(titleColumn)?.takeIf { it.isNotBlank() } ?: "Unknown Title"
          val rawArtist = cursor.getString(artistColumn)
          val artist =
            if (rawArtist.isNullOrBlank() || rawArtist == "<unknown>") "Unknown Artist"
            else rawArtist
          val durationMs = cursor.getLong(durationColumn)
          val contentUri = ContentUris.withAppendedId(collection, id)

          val track = Arguments.createMap()
          track.putString("id", id.toString())
          track.putString("title", title)
          track.putString("artist", artist)
          track.putString("uri", contentUri.toString())
          track.putInt("durationSec", (durationMs / 1000L).toInt())
          result.pushMap(track)
        }
      }

      promise.resolve(result)
    } catch (e: Exception) {
      promise.reject("AUDIO_SCAN_FAILED", "Failed to read device audio files", e)
    }
  }

  companion object {
    const val NAME = "AudioLibrary"
  }
}
