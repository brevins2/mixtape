package com.mixtape.audio

import android.content.ContentResolver
import android.content.ContentUris
import android.os.Build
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
      val supportsGenreColumn = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
      val projection = mutableListOf(
        MediaStore.Audio.Media._ID,
        MediaStore.Audio.Media.TITLE,
        MediaStore.Audio.Media.ARTIST,
        MediaStore.Audio.Media.DURATION,
      )
      if (supportsGenreColumn) {
        projection.add(MediaStore.Audio.Media.GENRE)
      }
      val legacyGenres: Map<Long, String> =
        if (supportsGenreColumn) emptyMap() else readLegacyGenres(resolver)
      val selection = "${MediaStore.Audio.Media.DURATION} > 0"
      val sortOrder = "${MediaStore.Audio.Media.DATE_ADDED} DESC"

      val result = Arguments.createArray()

      resolver.query(
        collection,
        projection.toTypedArray(),
        selection,
        null,
        sortOrder,
      )?.use { cursor ->
        val idColumn = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media._ID)
        val titleColumn = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.TITLE)
        val artistColumn = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ARTIST)
        val durationColumn = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DURATION)
        val genreColumn =
          if (supportsGenreColumn) {
            cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.GENRE)
          } else {
            -1
          }

        while (cursor.moveToNext()) {
          val id = cursor.getLong(idColumn)
          val title = cursor.getString(titleColumn)?.takeIf { it.isNotBlank() } ?: "Unknown Title"
          val rawArtist = cursor.getString(artistColumn)
          val artist =
            if (rawArtist.isNullOrBlank() || rawArtist == "<unknown>") "Unknown Artist"
            else rawArtist
          val durationMs = cursor.getLong(durationColumn)
          val contentUri = ContentUris.withAppendedId(collection, id)
          val genre =
            if (supportsGenreColumn) {
              cursor.getString(genreColumn)?.trim().orEmpty()
            } else {
              legacyGenres[id].orEmpty()
            }

          val track = Arguments.createMap()
          track.putString("id", id.toString())
          track.putString("title", title)
          track.putString("artist", artist)
          track.putString("uri", contentUri.toString())
          track.putInt("durationSec", (durationMs / 1000L).toInt())
          track.putString("genre", genre)
          result.pushMap(track)
        }
      }

      promise.resolve(result)
    } catch (e: Exception) {
      promise.reject("AUDIO_SCAN_FAILED", "Failed to read device audio files", e)
    }
  }

  /**
   * Android 10 and below do not expose MediaStore.Audio.Media.GENRE.
   * Read the legacy genre tables once so genre-based moods still have a signal.
   */
  @Suppress("DEPRECATION")
  private fun readLegacyGenres(resolver: ContentResolver): Map<Long, String> {
    val genresByAudioId = mutableMapOf<Long, MutableList<String>>()
    val genresUri = MediaStore.Audio.Genres.EXTERNAL_CONTENT_URI
    val genreProjection = arrayOf(
      MediaStore.Audio.Genres._ID,
      MediaStore.Audio.Genres.NAME,
    )

    resolver.query(genresUri, genreProjection, null, null, null)?.use { genreCursor ->
      val genreIdColumn = genreCursor.getColumnIndexOrThrow(MediaStore.Audio.Genres._ID)
      val genreNameColumn = genreCursor.getColumnIndexOrThrow(MediaStore.Audio.Genres.NAME)

      while (genreCursor.moveToNext()) {
        val genreId = genreCursor.getLong(genreIdColumn)
        val genreName = genreCursor.getString(genreNameColumn)?.trim().orEmpty()
        if (genreName.isEmpty()) continue

        val membersUri = MediaStore.Audio.Genres.Members.getContentUri("external", genreId)
        val memberProjection = arrayOf(MediaStore.Audio.Genres.Members.AUDIO_ID)
        resolver.query(membersUri, memberProjection, null, null, null)?.use { memberCursor ->
          val audioIdColumn =
            memberCursor.getColumnIndexOrThrow(MediaStore.Audio.Genres.Members.AUDIO_ID)
          while (memberCursor.moveToNext()) {
            val audioId = memberCursor.getLong(audioIdColumn)
            genresByAudioId.getOrPut(audioId) { mutableListOf() }.add(genreName)
          }
        }
      }
    }

    return genresByAudioId.mapValues { (_, names) -> names.distinct().joinToString("/") }
  }

  companion object {
    const val NAME = "AudioLibrary"
  }
}
