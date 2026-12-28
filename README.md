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
- **Full player:** Open the Now playing sheet from the footer artwork or the
  expand button. It has large artwork with a blurred backdrop, seek bar,
  shuffle, repeat, favourite, download, volume and the live queue.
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
  Body.js                Home hero, trending shelf, local recently added
  Login.js               Welcome screen and optional Spotify connect
  Header.js              Search bar and account status
  Sidebar.js             Navigation, collection, playlists
  Footer.js              Player bar with like, seek, queue and volume
  views/SearchView.js    Zupper Music search, genres, Spotify results
  views/LibraryView.js   All songs, Downloads, Local files, Liked
  lib/catalog.js         Zupper Music search and download helpers
  lib/localDb.js         IndexedDB + Downloads/Zupper Music storage
  lib/appUpdate.js       PWA and Android update checks
  components/            Brand, LogoMark, CoverArt, Toast, UpdatePrompt
android/                 Capacitor Android shell + AppUpdater and ZupperStorage plugins
ios/                     Capacitor iOS shell
```
