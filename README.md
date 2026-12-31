# Zupper

Zupper is a sleeve-first music player for Android, iOS and the web. Search
songs from around the world, press play, and keep them offline. Spotify,
local files and your saved songs live in one calm place.

[![Zupper Home in 1.7](docs/shots/home-1.7-desktop.png)](docs/talk.html)

**[Product & design notes](docs/case-study.html)** ·
**[How Zupper works, step by step (talk)](docs/talk.html)** ·
**[1.7 growth notes and homework](docs/GROWTH_1.7.md)** ·
**[Privacy policy](docs/privacy-policy.md)** ·
**[Play Store pack](docs/PLAY_STORE.md)** ·
**[Download 1.8.0 APK](https://github.com/Knighty7-ciper/zupper/releases/download/v1.8.0/zupper-1.8.0.apk)** ·
**[Play Store AAB](https://github.com/Knighty7-ciper/zupper/releases/download/v1.8.0/zupper-1.8.0-play.aab)**

## What Zupper does

- **Open catalogs:** Search finds songs from around the world. Zupper plays
them in one list and does not name the upstream catalogs in the app.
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
- **Sleeve-first Home:** A paper liner-note card over a vinyl-and-artwork
  sleeve, an indexed Quick picks list, Recently played, the world shelf,
  16 numbered scene sleeves and your recent offline songs.
- **Settings sheet:** Open it from the sidebar or the gear in the header.
  Pick an accent colour (lime, coral, lilac or mint), turn synced lyrics or
  motion off, see storage use, clear the search and lyric caches, check for
  updates, and connect or disconnect Spotify. Choices stay on the device.
- **Synced lyrics:** Open the full player and switch to the Lyrics tab. Lines
  move with the song and scroll to the current line. Lyrics come from the free
  LRCLIB catalog and are saved for offline use. Turn them off in Settings.
- **More catalogs:** Search combines open catalogs. A Jamendo adapter adds
  worldwide Creative Commons songs with legal download links when
  `REACT_APP_JAMENDO_CLIENT_ID` is set. The app never shows catalog names.
- **Full player:** Open the Now playing sheet from the footer artwork or the
  expand button. It has large artwork with a blurred backdrop, seek bar,
  shuffle, repeat, favourite, download, add-to-playlist, sleep timer, volume,
  synced lyrics and the live queue. A small equalizer moves beside the mini
  player while music plays.
- **Built for every screen:** Fluid gutters, type and grids scale from small
  phones to ultra-wide monitors. At 900 px and below the sidebar becomes a
  bottom tab bar (Home, Search, Library, Favourites) with a compact mini
  player above it. The viewport is edge-to-edge and respects notches, camera
  cutouts and gesture bars on every side. Landscape phones get a shorter
  header, footer and tabs.
- **Scene sleeves:** 16 numbered record-sleeve tiles, including Afrobeats,
  Amapiano, Latin, K-Pop, Bollywood, Arabic, French, Gospel, Jazz, Hip-Hop and
  Lo-Fi. Each has a short scene line and a peeking disc.
- **Local music:** Add MP3, WAV, OGG, M4A, AAC, FLAC, OPUS or WebM audio from
  this device. Zupper reads ID3 title, artist, album and cover art.
- **Spotify is optional:** If the build has `REACT_APP_SPOTIFY_CLIENT_ID`,
  listeners can connect Spotify for playlists, Discover Weekly, search and
  remote playback. Spotify Premium is needed for playback control. Without a
  Client ID the Spotify buttons stay hidden; the app never asks listeners for
  developer keys, redirect URIs or Premium details.
- **Background controls:** Android uses a foreground media service with
  notification, lock-screen and headphone controls, audio-focus handling, and
  pause on calls or when another app plays audio.
- **Self-updates (GitHub APK only):** The PWA checks for a new service worker
  and offers a restart. The GitHub APK checks the latest release, downloads the
  APK, verifies it and opens the system installer. The Google Play AAB has no
  in-app updater and no install-packages permission; Play handles updates.
- **Design:** Ink, paper, acid lime and signal coral, with Sora and Manrope
  type. The story behind it is in
  [docs/case-study.html](docs/case-study.html) and
  [docs/STRATEGY.md](docs/STRATEGY.md).

## Two builds, one source

| Build | Gradle task | Output | In-app APK updater | Install-packages permission |
| --- | --- | --- | --- | --- |
| GitHub APK (direct installs) | `assembleGithubRelease` | `zupper-<version>.apk` | Yes | Yes |
| Google Play AAB | `bundlePlayRelease` | `zupper-<version>-play.aab` | No | No |

Both flavours share the `com.zupper.music` applicationId, versionCode and
signing key. The Play flavour sets `zupper_self_update` to false, so
`MainActivity` does not register `AppUpdaterPlugin`, and
`android/app/src/play/AndroidManifest.xml` removes `REQUEST_INSTALL_PACKAGES`.
The web updater helper also checks whether the `AppUpdater` plugin exists, so
the Play build skips update checks and shows no update button. The release
workflow checks both merged manifests and fails if the Play build asks for
install-packages.

Only download or save music you have the right to keep. Zupper does not
download Spotify-protected audio; Spotify playback stays inside Spotify.

Play Store listing text, Data Safety answers, asset checklist and release steps
are in [docs/PLAY_STORE.md](docs/PLAY_STORE.md). The privacy policy is in
[docs/privacy-policy.md](docs/privacy-policy.md) and served by the web app at
`/privacy.html` (also copied to `docs/privacy.html` for GitHub Pages). When
GitHub Pages is enabled for `/docs`, the design case study is the site index
and the policy is at `/privacy.html`.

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
registered for your Spotify app (Android uses `com.zupper.music://callback`).
Without a Client ID, every Spotify button stays hidden and the app never shows
developer setup text.

## Jamendo setup (optional catalog)

Zupper works without this key. Add it to get more worldwide Creative Commons
songs and legal download links.

1. Create a free app at [developer.jamendo.com](https://developer.jamendo.com)
   and copy its Client ID.
2. Add to `.env.local`:

```bash
REACT_APP_JAMENDO_CLIENT_ID=your_jamendo_client_id
```

3. For GitHub builds, add a repository variable named `JAMENDO_CLIENT_ID`
   (Settings → Secrets and variables → Actions → Variables). The release
   workflow passes it to the web build. `SPOTIFY_CLIENT_ID` works the same way.
4. Restart the dev server or rebuild. Search and Home pick Jamendo up
automatically; tracks without download permission hide the download icon.

## Synced lyrics

Lyrics come from the free [LRCLIB](https://lrclib.net) API. No key is needed.
The full player has a Lyrics tab next to Up next. Results are cached on the
device; Settings can clear the lyric cache or turn lyrics off.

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
   matching version in `package.json`, `package-lock.json`,
   `src/lib/appUpdate.js` and the fallback in `AppUpdaterPlugin.java`).
2. Commit and push to `main`, or push a tag such as `v1.8.0`.
3. Run the **Publish Android release** workflow with the version number. It
   builds the web app, syncs Capacitor, runs
   `./gradlew assembleGithubRelease bundlePlayRelease`, checks the Play
   manifest has no `REQUEST_INSTALL_PACKAGES`, and attaches both
   `zupper-<version>.apk` and `zupper-<version>-play.aab` to the GitHub release.
4. Upload the `-play.aab` file to Google Play Console. Direct installs use the
   APK from the same release.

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
  lib/catalog.js         Catalog search, normalisation and download helpers
  lib/playlists.js       Playlist IDs, storage parsing and track snapshots
  lib/localDb.js         IndexedDB + Downloads/Zupper Music storage
  lib/appUpdate.js       PWA and Android update checks
  components/            Brand, LogoMark, CoverArt, NowPlaying, PlaylistPicker,
                         Toast, UpdatePrompt
android/                 Capacitor Android shell, github/play flavours,
                         AppUpdater and ZupperStorage plugins
ios/                     Capacitor iOS shell
docs/
  index.html             Design case study (GitHub Pages index)
  case-study.html        Same case study
  shots/                 Screenshots used by the case study and README
  privacy.html           Privacy policy page (also public/privacy.html)
  privacy-policy.md      Markdown privacy policy
  PLAY_STORE.md          Store listing, Data Safety, content rating, release pack
  STRATEGY.md            Source matrix, competitor benchmark, roadmap
```
