# Zupper Play Store pack (v1.5.0)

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
  (the same page is also served by the web app at `/privacy.html`)
- **Support:** `https://github.com/Knighty7-ciper/zupper/issues`

## Store listing text

**Short description (80 characters max):**

> Full songs, no previews. Offline playlists, sleep timer, no ads.

**Full description:**

> Zupper is a music player built for full songs and calm listening.
>
> Find complete tracks from independent artists on Audius and open-label
> releases on the Internet Archive. No 30-second previews, no ad breaks.
>
> • Full-length songs only — search and play complete tracks from Audius and
>   the Internet Archive.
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

**What's new in 1.5.0:**

> A fresh Home screen with a featured song and quick picks. Create your own
> playlists and add songs from anywhere. Recently played now appears on Home.
> New sleep timer in the full player. Mobile now has a bottom tab bar.

## Graphics checklist

- **App icon:** 512 × 512 px PNG, 32-bit, no transparency. Create from
  `public/logo512.png` (gradient "Z + play" mark on a solid ink background).
- **Feature graphic:** 1024 × 500 px JPG/PNG, no transparency. Use the Home
  featured card style: ink/aubergine background, coral-to-violet accent, Zupper
  mark and the line "Full songs. No previews."
- **Phone screenshots:** at least 2, up to 8. 16:9 or 9:16, 1080 px short side
  recommended. Suggested set (capture on the next release build):
  1. Home — featured song + quick picks.
  2. Full player (Now Playing) — artwork, timer, queue.
  3. Your Library — playlists.
  4. Search results with source filter chips.
  5. Playlist view.
- **7-inch and 10-inch tablet screenshots:** not needed if the app is phone
  only; Zupper is responsive and works on tablets.
- **Promo video:** optional.

## Data Safety form answers

- **Does your app collect or share any required user data types?** No.
  Zupper has no developer server, account, ads, analytics or tracking SDK. The
  app's library, playlists, history and Spotify token stay on the device.
- **Third-party services:** search and stream requests go directly from the
  device to Audius and the Internet Archive; update checks go to GitHub. If the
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
- **Permissions declaration:** `REQUEST_INSTALL_PACKAGES` is used only for
  Zupper's self-update from its official GitHub release. If Play asks for a
  declaration, explain this; if the review team rejects the permission, make
  the in-app updater open the GitHub release page in a browser instead (the
  app still works, it just installs updates through the browser). The Google
  Play version normally ships without self-update; Play delivers updates
  automatically.
- **Foreground service:** media playback (`FOREGROUND_SERVICE_MEDIA_PLAYBACK`),
  with a visible playback notification.
- **Notifications:** Android 13+ runtime permission, requested only when
  playback controls need the notification.
- **Storage/media:** `READ_MEDIA_AUDIO` on Android 13+ and legacy storage
  permissions for saving downloads to `Downloads/Zupper Music`.

## Release checklist for 1.5.0

1. Replace the support email placeholder in `docs/privacy-policy.md` and
   `docs/privacy.html` (`public/privacy.html`).
2. Commit the docs, then enable GitHub Pages: repository Settings → Pages →
   source `Deploy from a branch`, folder `/docs`. Check the privacy URL opens
   in a private browser window.
3. Build the signed release bundle:
   `cd android && ./gradlew bundleRelease` for the Play Store **AAB**
   (`android/app/build/outputs/bundle/release/app-release.aab`). Use
   `assembleRelease` only for the GitHub APK.
4. Upload the AAB to Play Console → Internal testing first. Install from the
   Play link and test: Home featured song, search, full-song playback,
   download/offline, playlists, recently played, sleep timer, headphones,
   lock-screen controls, Android 13 notification permission, update check.
5. Complete Store listing, App content (privacy policy, ads, content rating,
   data safety, target audience), then roll out to production.
6. Upload the GitHub release APK (`zupper-1.5.0.apk`) to the existing GitHub
   release for direct installs and the in-app updater.

## Attribution and licensing notes

- **Audius:** streaming catalog and artwork through the public Audius API.
  Keep the Audius name and source tag visible in the app; follow the Audius
  developer terms for API use.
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
