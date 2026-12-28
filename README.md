# Zupper

Zupper is a polished music player for Android, iOS and the web. Search songs,
press play, and keep them offline. Spotify, local files and Zupper Music live
in one calm place.

## What Zupper does

- **Full songs, no previews:** Search combines **Audius** and independent,
  Creative Commons licensed music on the **Internet Archive**. Every result is
  a full-length song (no 30-second clips), with source filter chips and
  provider labels.
- **Yours offline:** The Android app asks for storage permission and saves
  downloaded songs to `Downloads/Zupper Music` on the device. Downloaded songs
  and local files share one offline list. Favourite songs, Downloads and Local
  Files live in Your Library.
- **Your playlists:** Create your own playlists from the sidebar, Your Library
  or the add-to-playlist button on any song. Open a playlist to play, shuffle,
  remove songs or delete the whole playlist. They are saved on your device.
- **Recently played:** Zupper remembers the last songs you played from any
  source and shows them on Home and in the full player, so you can pick up
  where you left off.
- **Sleep timer:** In the full player, open the timer menu and choose 15, 30,
  45 or 60 minutes. Playback pauses when the time runs out, and the live
  countdown shows in the player.
- **New Home layout:** A large featured-song card with blurred artwork, a
  Quick picks grid for one-tap full songs, the Recently played shelf, world
  music shelf, 16 genre tiles and your recent offline songs.
- **Full player:** Open the Now playing sheet from the footer artwork or the
  expand button. It has large artwork with a blurred backdrop, seek bar,
  shuffle, repeat, favourite, download, add-to-playlist, sleep timer, volume
  and the live queue.
- **Built for phones:** At 900 px and below the sidebar becomes a bottom tab
  bar (Home, Search, Library, Favourites) with the Zupper mark in the header
  and a compact mini player above the tabs.
- **Browse by sound:** 16 genre tiles including Afrobeats, Amapiano, Latin,
  K-Pop, Bollywood, Arabic, French, Gospel, Jazz, Hip-Hop and Lo-Fi.
- **Local music:** Add MP3, WAV, OGG, M4A, AAC, FLAC, OPUS or WebM audio from
  this device. Zupper reads ID3 title, artist, album and cover art.
- **Spotify is optional:** Connect Spotify for playlists, Discover Weekly,
  search and remote playback. Spotify Premium is needed for playback control.
  Spotify needs your own free Spotify Developer Client ID; the app shows the
  redirect URI to add (`com.zupper.music://callback` on Android).
- **Background controls:** Android uses a foreground media service with
  notification, lock-screen and headphone controls, audio-focus handling, and
  pause on calls or when another app plays audio.
- **Self-updates:** The PWA checks for a new service worker and offers a
  restart. Android checks the latest release, downloads the APK, verifies it
  and opens the system installer. After one confirmation tap, Zupper opens
  again on the new version.
- **Design:** Deep ink and aubergine surfaces, coral-to-violet gradients, Sora
  and Manrope type, and a gradient "Z + play" mark. Design references and the
  source/competitor homework are in [docs/STRATEGY.md](docs/STRATEGY.md).

Only download or save music you have the right to keep. Zupper does not
download Spotify-protected audio; Spotify playback stays inside Spotify.

Play Store listing text, Data Safety answers, asset checklist and release steps
are in [docs/PLAY_STORE.md](docs/PLAY_STORE.md). The privacy policy is in
[docs/privacy-policy.md](docs/privacy-policy.md) and served by the web app at
`/privacy.html` (also copied to `docs/privacy.html` for GitHub Pages).

## Run it

Requirements: Node.js 24 or newer and npm. The scripts set the OpenSSL legacy
flag needed by Create React App 3 on modern Node versions. Capacitor 9's CLI
also needs Node 24+.

```bash
npm install
npm start
```

Open [http://localhost:3000](http://localhost:3000).

Production build:

```bash
npm run build
```

Serve `build/` over HTTPS (or localhost). The PWA service worker registers on
the first online load and keeps the app shell ready offline.

## Spotify setup

Spotify is optional. Zupper Music and local files work without it.

1. Create an app in the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard).
2. Add your exact redirect URI, for example `http://localhost:3000/`.
3. Copy `.env.example` to `.env.local` and set:

```bash
REACT_APP_SPOTIFY_CLIENT_ID=your_client_id
REACT_APP_SPOTIFY_REDIRECT_URI=http://localhost:3000/
```

4. Restart the dev server or rebuild.

For native builds, set `REACT_APP_SPOTIFY_REDIRECT_URI` to the redirect URI
registered for your Spotify app.

## Offline storage

| Platform | Audio files | Track details |
| --- | --- | --- |
| Web / PWA | IndexedDB (`zupper-music`) | IndexedDB |
| Android | Public `Downloads/Zupper Music` folder (MediaStore) | IndexedDB |
| iOS | App file storage (`Directory.Data`, Capacitor Filesystem) | IndexedDB |

- On first launch, Android asks for storage access so Zupper can save songs to
  `Downloads/Zupper Music`.
- Removing a track in Your Library deletes its file from Downloads and the app.
- Browsers and phones can clear app data. If space runs out, remove a few
  tracks and try again.
- Catalog search results and home shelves are cached briefly for speed.

## Updates

- **Web / PWA:** A new service worker shows a restart prompt. No re-download.
- **Android:** The app reads the latest published release, compares versions,
  downloads the APK to cache, checks the package name and version, then opens
  the Android installer. The first time, Android asks for permission to install
  updates; after that it is one tap.
- **iOS:** App Store handles updates for native builds. The web PWA updates as
  above.

### Publishing an update

1. Bump `versionName` and `versionCode` in `android/app/build.gradle` (and the
   matching version in `package.json` / `src/lib/appUpdate.js`).
2. Commit, then push a tag such as `v1.2.0`.
3. The **Publish Android release** workflow builds the web app, syncs Capacitor,
   signs the release APK and attaches `zupper-1.2.0.apk` to the release.

Android only installs an update signed with the same key as the installed app.
`android/app/zupper-update.keystore` keeps that key stable for every release.
Do not replace it unless you intend to ship a new install identity.

## Capacitor (Android and iOS)

```bash
npm run cap:sync      # build web app and sync both native projects
npm run android       # build, sync and open Android Studio
npx cap sync android
npx cap open android
```

- App ID: `com.zupper.music`.
- Android permissions: `INTERNET`, `REQUEST_INSTALL_PACKAGES` (self-update),
  `READ_MEDIA_AUDIO` / `READ_EXTERNAL_STORAGE` / `WRITE_EXTERNAL_STORAGE`
  (storage access for song downloads).
- Native code: `AppUpdaterPlugin.java` (self-update) and
  `ZupperStoragePlugin.java` (Downloads/Zupper Music storage).
- Native builds bundle the web app and do not use the service worker.
- Build an APK locally with `cd android && ./gradlew assembleRelease`. The
  signed APK is at `android/app/build/outputs/apk/release/app-release.apk`.
- iOS builds require macOS and Xcode.

## Scripts

| Command | What it does |
| --- | --- |
| `npm start` | Start the development server on port 3000 |
| `npm run build` | Create the production build in `build/` |
| `npm test` | Run Create React App tests in watch mode |
| `npm run cap:sync` | Build and sync web assets into Android and iOS |
| `npm run android` | Build, sync and open Android Studio |
| `npm run ios` | Build, sync and open Xcode on macOS |

## Project map

```text
src/
  App.js                 Session restore, Spotify loading, login gate
  Player.js              Audio playback, streaming, downloads, likes, updates
  Body.js                New Home: featured song, quick picks, recently played
  Login.js               Welcome screen and optional Spotify connect
  Header.js              Search bar, mobile brand and account status
  Sidebar.js             Navigation, collection, your playlists, Spotify
  Footer.js              Mini player bar with like, seek, queue and volume
  views/SearchView.js    Zupper Music search, genres, Spotify results
  views/LibraryView.js   All songs, Downloads, Local files, Liked, playlists
  views/PlaylistView.js  One user playlist: play, shuffle, remove, delete
  lib/catalog.js         Audius + Internet Archive search and download helpers
  lib/playlists.js       Playlist IDs, storage parsing and track snapshots
  lib/localDb.js         IndexedDB + Downloads/Zupper Music storage
  lib/appUpdate.js       PWA and Android update checks
  components/            Brand, LogoMark, CoverArt, NowPlaying, PlaylistPicker,
                         Toast, UpdatePrompt
android/                 Capacitor Android shell + AppUpdater and ZupperStorage plugins
ios/                     Capacitor iOS shell
```
