# Zupper Play Store pack (v1.12.1)

Use this file to fill the Google Play Console listing. Replace the support email
placeholder in the privacy policy before you publish.

## App identity

- **App name:** Zupper — Music in Motion (30 characters or less: use `Zupper` if
  the long name is rejected)
- **Package name:** `com.zupper.music`
- **Category:** Music & Audio
- **Developer name:** Zupper (the GitHub owner `Knighty7-ciper` publishes the
  releases)
- **Privacy policy URL (after enabling GitHub Pages for `/docs`):**
  `https://knighty7-ciper.github.io/zupper/privacy.html`
  (the same page is also served by the web app at `/privacy.html`; the case
  study at `https://knighty7-ciper.github.io/zupper/` is a good listing website)
- **Support:** `https://github.com/Knighty7-ciper/zupper/issues`

## Store listing text

**Short description (80 characters max):**

> Playlists, sleep timer, offline listening. No ads, no account.

**Full description:**

> Zupper is a quiet music player for open catalogs, playlists and offline
> listening.
>
> Find music from independent artists and open labels around the world. No ad
> breaks, no account.
>
> • Open catalogs — search and play full songs from around the world.
>   No previews.
> • Browse by sound — 16 genres, from Afrobeats and Amapiano to Latin, K-Pop,
>   Bollywood, jazz, gospel and lo-fi.
> • Offline listening — download songs to Downloads/Zupper Music or add your
>   own MP3, WAV, OGG, M4A, FLAC, AAC and OPUS files.
> • Your playlists — create playlists, add songs from any screen, and play,
>   shuffle or remove tracks.
> • Recently played — pick up where you left off from the Home screen.
> • Sleep timer — stop the music after 15, 30, 45 or 60 minutes.
> • Full player — large artwork, seek, shuffle, repeat, queue, volume and
>   lock-screen controls.
> • Your music stays yours — playlists, favourites and history stay on your
>   device. No account, no ads, no analytics.
> • Optional Spotify — connect your own Spotify account for playlists,
>   Discover Weekly and remote playback (Spotify Premium required for
>   playback control).
>
> Only download or save music you have the right to keep. Zupper does not
> download Spotify audio.

**What's new in 1.12.1:**

> Fixes for the errors you told us about. Songs downloaded before an update
> play again: playback tries the Downloads file, the saved link, then the file
> name in MediaStore, and shows a short plain message if a file is gone. The
> top bar now sits at the very top, and the startup loading screen is gone. The
> Android launch screen is plain ink. Search is honest about open catalogs:
> remixes, covers, mashups and type beats no longer appear as an artist's
> songs, lookalike artist profiles are removed, and an artist with no open
> songs (such as Drake) gets a clear notice instead of random uploads. Lyrics
> need the same artist and title, try lyrics.ovh as a second free source, and
> sit above the fold on phones. Controls have tap feedback, cover images fade
> in, and screens animate in smoothly.

## Graphics checklist

- **App icon:** 512 × 512 px PNG, 32-bit, no transparency. Create from
  `public/logo512.png` (gradient "Z + play" mark on a solid ink background).
- **Feature graphic:** 1024 × 500 px JPG/PNG, no transparency. Use the Home
  featured card style: ink/aubergine background, coral-to-violet accent, Zupper
  mark and the line "Open catalogs. No ads."
- **Phone screenshots:** at least 2, up to 8. 16:9 or 9:16, 1080 px short side
  recommended. Ready-made captures are in `docs/shots/`:
  1. Home — sleeve hero and Quick picks (`home-mobile.png`).
  2. Scenes — record-sleeve tiles (`genres-mobile.png`).
  3. Library — playlists and clear empty shelf (`library-mobile.png`).
  4. Full player (Now Playing) — artwork, timer, queue
     (`nowplaying-desktop.png`; recapture on a phone for the listing).
  5. Playlist view (`playlist-desktop.png`).
  6. Search results.
  7. Full player with synced lyrics (`lyrics-1.8-desktop.png` or
     `lyrics-1.8-phone.png`).
  8. Settings sheet (`settings-1.8-desktop.png` or `settings-1.8-phone.png`).
- **7-inch and 10-inch tablet screenshots:** not needed if the app is phone
  only; Zupper is responsive and works on tablets.
- **Promo video:** optional.

## Data Safety form answers

- **Does your app collect or share any required user data types?** No.
  Zupper has no developer server, account, ads, analytics or tracking SDK. The
  app's library, playlists, history and Spotify token stay on the device.
- **Third-party services:** search and stream requests go directly from the
  device to the open music catalogs (Audius, Internet Archive, and Jamendo when
  enabled); lyric requests go to LRCLIB; update checks go to GitHub. If the
  user connects Spotify, requests go to Spotify. These are user-initiated
  network requests, not developer collection.
- **Is all transmitted data encrypted in transit?** Yes (HTTPS).
- **Does the app provide a way for users to request data deletion?** Yes. Users
  can delete playlists, downloads, recent history and app data in the app, and
  clear app storage or uninstall the app. Explain this in the Data deletion
  field using the privacy policy wording.
- **Data safety contact:** same support email as the listing.
- Do **not** tick location, contacts, personal info, financial info, health,
  messages, photos/videos, audio files, files and docs, calendar, web browsing,
  app activity, performance or device IDs. Zupper does not collect these.
  (The app reads audio files the user chooses for playback, and Android media
  permissions are runtime permissions; they are not sent off-device.)

## Content rating questionnaire (IARC)

- Category: Music app / Utility. Not a game.
- Violence, sexuality, nudity, profanity, drugs, gambling, horror: No.
- Users can search public music catalogs. Some user-selected or public-domain
  audio may contain explicit lyrics; tick "Yes" for "user-generated content
  or user-to-user communication"? Zupper has no user uploads, comments or
  messaging, so tick No. Expect a Teen / PEGI 12-style rating from the public
  catalog search, or lower if the questionnaire offers a music-only category.
- Interactive elements: no ads, no in-app purchases, no user-generated
  content; shares no location.

## Other Play Console answers

- **Ads:** No ads.
- **In-app purchases:** No.
- **Target audience:** 13+ (not designed for children).
- **Government app:** No.
- **Financial features:** No.
- **Health:** No.
- **News:** No.
- **Permissions:** the Play build (`play` flavour) does **not** register
  `AppUpdaterPlugin` and does **not** request `REQUEST_INSTALL_PACKAGES`. The
  permission is removed by `android/app/src/play/AndroidManifest.xml`, and the
  release workflow fails if it appears in the Play merged manifest. No
  install-packages declaration is needed for the Play build. Play delivers
  updates automatically. The GitHub APK flavour keeps the in-app updater and
  the permission for direct installs only.
- **Foreground service:** media playback (`FOREGROUND_SERVICE_MEDIA_PLAYBACK`),
  with a visible playback notification.
- **Notifications:** Android 13+ runtime permission, requested only when
  playback controls need the notification.
- **Storage/media:** `READ_MEDIA_AUDIO` on Android 13+ and legacy storage
  permissions for saving downloads to `Downloads/Zupper Music`.

## Release checklist for 1.12.1

1. Replace the support email placeholder in `docs/privacy-policy.md` and
   `docs/privacy.html` (`public/privacy.html`).
2. Commit the docs, then enable GitHub Pages: repository Settings → Pages →
   source `Deploy from a branch`, folder `/docs`. Check the privacy URL opens
   in a private browser window.
3. Run the **Publish Android release** workflow with version `1.12.1` (or the
   current version). It runs `./gradlew assembleGithubRelease bundlePlayRelease`
   and attaches both `zupper-<version>.apk` and `zupper-<version>-play.aab` to
   the GitHub release. To build locally instead:
   `cd android && ./gradlew assembleGithubRelease bundlePlayRelease`.
   The AAB is at
   `android/app/build/outputs/bundle/playRelease/app-play-release.aab`.
4. Download `zupper-1.12.1-play.aab` from the release and upload it to Play
   Console → Internal testing first. Install from the Play link and test: Home
   sleeve hero, scenes, search, playback, download/offline, playlists, recently
   played, sleep timer, headphones, lock-screen controls and Android 13
   notification permission. Confirm there is no "Check for updates" button and
   no install-apps prompt on the Play build.
5. Complete Store listing, App content (privacy policy, ads, content rating,
   data safety, target audience), then roll out to production.
6. Keep the GitHub release APK (`zupper-1.12.1.apk`) for direct installs and
   the in-app updater. It is signed with the same key as the AAB upload, so
   keep `android/app/zupper-update.keystore` stable.

## Attribution and licensing notes

- **Audius:** streaming catalog and artwork through the public Audius API.
  The 1.7 UI shows only the Zupper mark and no source tag. Before publishing,
  check the current Audius developer terms and confirm whether this attribution
  is acceptable, or add source credit in the listing or a credits screen.
  Follow the Audius developer terms for API use.
- **Internet Archive:** only items from the `jamendo-albums` and `netlabels`
  collections with a Creative Commons or public-domain licence field are
  included. Track metadata keeps the source identifier so users can open the
  item page on archive.org.
- **Spotify:** Spotify is optional and uses the developer's own Client ID.
  Zupper is not affiliated with or endorsed by Spotify. Do not use Spotify
  branding in the Play icon, screenshots or store copy beyond factual "works
  with Spotify" wording.
- **Do not** state or imply that Zupper streams mainstream chart catalogs or
  downloads YouTube/Spotify audio.
