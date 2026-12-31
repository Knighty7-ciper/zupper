# Zupper

Zupper is a sleeve-first music player for Android, iOS and the web. Search
songs and artists, press play, and keep songs offline. Spotify, local files
and your saved songs live in one calm place.

[![Zupper 1.9 Home on desktop](docs/shots/home-1.9-desktop.png)](https://zupper-anc4zc.freebuff.site)

**[Website](https://zupper-anc4zc.freebuff.site)** ·
**[Search](https://zupper-anc4zc.freebuff.site/#search)** ·
**[Design notes](docs/case-study.html)** ·
**[How Zupper works, step by step (talk)](docs/talk.html)** ·
**[Privacy policy](docs/privacy-policy.md)** ·
**[Play Store pack](docs/PLAY_STORE.md)**

**[Download Zupper 1.12.1 APK](https://github.com/Knighty7-ciper/zupper/releases/download/v1.12.1/zupper-1.12.1.apk)** ·
**[Play Store AAB](https://github.com/Knighty7-ciper/zupper/releases/download/v1.12.1/zupper-1.12.1-play.aab)** ·
**[Release notes](https://github.com/Knighty7-ciper/zupper/releases/tag/v1.12.1)**

Zupper 1.12.1 release data: APK **5,239,320 bytes** · SHA-256
`367b2ac225535feabf282af3f42e63b913fe9d851e5243d14860792c154c44f9`. Play bundle **5,118,845 bytes** · SHA-256
`e0ead8f2c84066d65c3a52b13087cee89a0822f515a7585e11daa334e0d3c6e7`.

## New in 1.12.1

- **Old downloads play again after an update.** Android playback tries the saved
  Downloads file, the saved link, then the file name in MediaStore. A missing
  file shows a short plain message, never "set data source failed".
- **Honest artist search.** Searches drop remixes, mashups, covers and type
  beats that only put an artist name in the title. Artist cards stay only for a
  real name match. When open catalogs have no full songs for an artist, for
  example Drake or The Weeknd, the app says so and points to Spotify or local
  files instead of showing random uploads.
- **Lyrics that match the song.** LRCLIB results need the same artist and title,
  with lyrics.ovh as a second free source and a new cache version. A song with
  no lyrics now says "No lyrics found" instead of showing another artist's
  words. The phone player is more compact, so lyrics show above the fold.
- **Top bar at the top.** The logo, search box and page start sit at the top
  edge on desktop and phone.
- **No startup loading screen.** The web boot overlay is gone, the library
  renders straight away, and the Android launch theme is plain ink with no
  splash art.
- **Smoother controls.** Tap feedback, cover fade-in, view and player entrance
  animations, clearer lyric contrast and no long-press menus on buttons.
- **Tests.** 44 automated Jest tests pass, including new cases for honest
  artist search, lyric matching and the lyrics.ovh fallback. Run
  `CI=true npm test -- --watchAll=false`.

## In 1.10.2

- **Extra open catalog enabled.** Release builds now include a worldwide
  catalog of Creative Commons music. Search, artist pages and Home pick its
  songs up, and the download button appears only when the artist allows the
  download. Clips under 40 seconds never show.
- **Download check hardened.** A track counts as downloadable only when the
  catalog marks the download as allowed; text values such as `true`, `1` and
  `yes` all work.
- **Search engine tests.** 31 automated Jest tests pass, including new cases
  for this catalog: full-song filter, download permission and request fields.
  Run `CI=true npm test -- --watchAll=false`.

## In 1.10.1

- **Artist songs rank higher.** A song by the artist you typed now ranks above
  remixes, mashups and uploads that only mention the artist in the title.
  When a catalog has songs by the artist you typed, those own songs come first.
- **Full songs only.** Search results and artist pages use complete songs. The
  30-second preview catalog is gone, and clips under 40 seconds never show.
  Open catalogs do not carry songs that need a licence from the major labels,
  so a mainstream artist appears only when an open catalog hosts their songs.
- **Search engine tests.** 29 automated Jest tests cover query splitting,
  typos, `slander - all you need to know`, artist ranking, hidden empty artist
  profiles, pagination, cache clear and download rules. Run
  `CI=true npm test -- --watchAll=false`.
- **Top bar moved up.** The search bar and logo sit closer to the top edge on
  desktop and phone.
- **"Get started" removed.** Home no longer has the onboarding block. It opens
  straight on music.
- **Lyrics fixed.** The lookup tries structured title and artist fields first,
  cleans remix and "feat." text, and stops caching misses. Synced lines follow
  playback.
- **"Nothing playing" fixed after reload.** The native service snapshot now
  includes title, artist, artwork and URL, and the queue is saved on the
  device, so the footer and full player recover after a WebView reload or app
  restart.
- **Visualizer.** The full player shows a live spectrum strip that also reacts
  to native background playback.
- **Notification redesigned.** MediaStyle notification with album art, accent
  colour and previous / play-pause / next controls.
- **Updates install from the app.** The direct APK build downloads the new
  version, shows an animated music-hologram overlay while the Android installer
  opens, then restarts itself. Songs, downloads, playlists and settings stay in
  place. The Play build has no installer.
- **Steadier app.** A branded boot screen replaces the blank/black start, a
  render error shows Reload and Fix options, a dead WebView renderer reopens
  the app, the window background is ink instead of black, and a failed search
  has a Try again button.
- **Downloads after an update.** Stored songs from older versions are repaired
  on load, and the native reader falls back to the file path or Downloads
  lookup when a saved URI stops working.

## Screenshots

| Home (desktop) | Search (desktop) |
| --- | --- |
| ![Zupper 1.10 Home](docs/shots/home-1.10-desktop.png) | ![Search for Mikhail Milchakov showing 19 full songs by that artist](docs/shots/search-1.10.2-desktop.png) |
| **Now playing** | **Settings (desktop)** |
| ![Zupper 1.10.2 now playing The Choice by Mikhail Milchakov with live visualizer](docs/shots/nowplaying-1.10.2-desktop.png) | ![Zupper Settings](docs/shots/settings-1.9-desktop.png) |

| Home (phone) | Search (phone) | Settings (phone) |
| --- | --- | --- |
| ![Zupper 1.9 Home on a phone](docs/shots/home-1.9-phone.png) | ![Zupper 1.10.2 search on a phone for Mikhail Milchakov](docs/shots/search-1.10.2-phone.png) | ![Zupper 1.9 Settings on a phone](docs/shots/settings-1.9-phone.png) |

More screenshots are in [docs/shots](docs/shots) and on the
[website](https://zupper-anc4zc.freebuff.site/#shots).

## What Zupper does

- **Open catalogs, full songs:** Search finds complete songs from open
  catalogs around the world. Zupper plays them in one list, does not use
  previews, and does not name the upstream catalogs in the app.
- **Smart search:** Fuse.js fuzzy matching plus local ranking. A query is
  tried as written, then relaxed to its useful keywords, split into artist and
  title parts around “-”, “–” or “by”, and finally word-by-word when the
  candidate pool is thin. Results are cached for 15 minutes.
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
- **More catalogs:** An extra open catalog adds worldwide Creative Commons
  songs with legal download links. It is on in release builds (see setup
  below for local builds).
- **Full player:** Open the Now playing sheet from the footer artwork or the
  expand button. It has large artwork with a blurred backdrop, seek bar,
  shuffle, repeat, favourite, download, add-to-playlist, sleep timer, volume,
  synced lyrics and the live queue. A small equalizer moves beside the mini
  player while music plays.
- **Built for every screen:** Fluid gutters, type and grids scale from small
  phones to ultra-wide monitors. At 900 px and below the sidebar becomes a
  bottom tab bar (Home, Search, Library, Favourites) with a compact mini
  player above it. Native SystemBars insets keep content clear of notches,
  camera cutouts and gesture bars on every side.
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
[docs/privacy-policy.md](docs/privacy-policy.md), served by the web app at
`/privacy.html`, and on the website at `/privacy`.

## Website

The public site lives in [`site/`](site):

- `site/public/index.html` — landing page, search notes, screenshots, download
  and checksum.
- `site/public/design.html` — design case study (mirrors
  `docs/case-study.html` with `.webp` screenshots).
- `site/public/privacy.html` — privacy policy.
- `site/worker.js` — Cloudflare Worker that redirects `/download` to the
  latest APK, `/download/play` to the Play bundle, and falls back to the
  landing page for unknown page routes.
- `freebuff-site.json` — Sites manifest. Published at
  [zupper-anc4zc.freebuff.site](https://zupper-anc4zc.freebuff.site).

## Search engine

`src/lib/search.js` holds the ranking engine; `src/lib/catalog.js` gathers and
caches candidates; `src/views/SearchView.js` renders the artists row, songs,
artist view and numbered pages.

- **Query parsing:** `"artist - title"` and `"title by artist"` split into
  parts. Filler words (`the`, `to`, `of`, `feat`, `ft`, `x`…) are ignored for
  matching; `u` normalises to `you`.
- **Token matching:** every useful query word must match a word in the title,
  artist or album (prefix or small edit distance), or the full phrase must
  appear. Short words allow one typo; words of 8+ letters allow two.
- **Ranking:** coverage of title, artist and album; exact and prefix title
  matches; exact and prefix artist matches; split-part bonus; Fuse.js score;
  and a small popularity tie-break.
- **Candidate gathering:** catalog track search (popular + newest), archive
  search (Creative Commons and public-domain items only) and an optional
  extra catalog when configured. Long or misspelled queries are relaxed word by word only when
  the first pass leaves fewer than 30 candidates.
- **Pagination:** 160 ranked tracks kept per query, 20 per page. Artists come
  from the catalog artist search, ranked by name and handle, and only shown when
  they have at least one track. An artist view loads up to 100 tracks from
  that profile and paginates them the same way.
- **Cache:** ranked results, artists and artist tracks are cached in memory
  and `localStorage` for 15 minutes. Settings → Clear search cache removes
  them.

## Run it

Require Node 18+ and npm. Capacitor 9's CLI also needs Node 24+ for native
builds.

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

## Jamendo catalog

Release builds have Jamendo on through the repository variable
`JAMENDO_CLIENT_ID`. Local builds work without it, but they show only the
other open catalogs. Add it to get more worldwide Creative Commons songs and
legal download links.

1. Create a free app at [devportal.jamendo.com](https://devportal.jamendo.com)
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
- Catalog search results, artist tracks and home shelves are cached briefly
  for speed.

## Updates

- **Web / PWA:** A new service worker shows a restart prompt. No re-download.
- **Android (direct APK):** The app reads the latest published release,
  compares versions, downloads the APK to cache, checks the package name and
  version, then shows an animated music-hologram screen and opens the Android
  installer. After install the app restarts itself. Songs, downloads,
  playlists and settings stay. The first time, Android asks for permission to
  install updates; after that it is one tap. The Play build has no in-app
  installer.
- **iOS:** App Store handles updates for native builds. The web PWA updates as
  above.

### Publishing an update

1. Bump `versionName` and `versionCode` in `android/app/build.gradle` (and the
   matching version in `package.json`, `package-lock.json` and
   `src/lib/appUpdate.js`).
2. Commit and push to `main`, or push a tag such as `v1.12.1`.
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
- Safe areas: `capacitor.config.json` sets SystemBars `insetsHandling` to
  `native`; CSS reads `env(safe-area-inset-*)` once. Do not also pad with
  Capacitor's injected inset variables.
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
  Body.js                Home: featured song, quick picks, recently played
  Login.js               Welcome screen and optional Spotify connect
  Header.js              Search bar and settings entry
  Sidebar.js             Navigation, collection, your playlists, Spotify
  Footer.js              Mini player bar with like, seek, queue and volume
  views/SearchView.js    Search: artists row, songs, artist view, pages
  views/LibraryView.js   All songs, Downloads, Local files, Liked, playlists
  views/PlaylistView.js  One user playlist: play, shuffle, remove, delete
  lib/search.js          Fuse.js ranking, query parsing and token matching
  lib/catalog.js         Candidate gathering, caching, pages and downloads
  lib/playlists.js       Playlist IDs, storage parsing and track snapshots
  lib/localDb.js         IndexedDB + Downloads/Zupper Music storage
  lib/appUpdate.js       PWA and Android update checks
  components/            Brand, LogoMark, CoverArt, NowPlaying, SettingsSheet,
                         PlaylistPicker, Toast, UpdatePrompt
site/
  worker.js              Sites Worker: download redirects and page fallback
  public/                Landing page, design notes, privacy, fonts, shots
freebuff-site.json       Sites manifest (points at site/worker.js)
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
