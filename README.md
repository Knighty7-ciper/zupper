# Zupper

Zupper is an offline-first music player built from the Spotify clone you forked
from Qazi's tutorial. It keeps the Spotify side alive and adds a full local
music player, offline downloads from GitHub, and Capacitor shells for Android
and iOS.

## What Zupper does

- **Spotify stays:** Continue with Spotify, Discover Weekly, your playlists,
  search, and remote playback controls on an active Spotify device.
- **Offline without Spotify:** Open Zupper offline and use it with no account.
- **Local music:** Add MP3, WAV, OGG, M4A, AAC, FLAC, OPUS, or WebM audio from
  this device. Zupper reads ID3 title, artist, album, and cover art when present.
- **GitHub music downloads:** Load a public GitHub repo that has audio files,
  download single tracks or all tracks, and play them offline.
- **Real offline player:** Play, pause, seek, previous/next, shuffle, repeat,
  volume, and queue now work for local and downloaded tracks.
- **PWA + Capacitor:** The production web build registers a service worker for
  the app shell. Native builds use Capacitor with the Filesystem plugin so
  downloaded audio lives in app file storage.
- **Zupper look:** Deep aubergine panels, coral and warm yellow accents, and a
  custom Zupper wordmark and app icon.

The included demo GitHub source is
[`Kylecamb/public-domain-free-music`](https://github.com/Kylecamb/public-domain-free-music),
a CC0 1.0 (public domain) collection of 9 tracks.

## Run it

Requirements: Node.js and npm. The project scripts set the OpenSSL legacy flag
that the original Create React App 3 tooling needs on modern Node versions.

```bash
npm install
npm start
```

Open [http://localhost:3000](http://localhost:3000).

Production build:

```bash
npm run build
```

Serve the `build/` folder over HTTP. The PWA service worker works on localhost
or HTTPS after the first online load.

## Spotify setup

Spotify is optional. Local and GitHub music work without it.

To use your own Spotify app:

1. Create an app in the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard).
2. Add your exact redirect URI to the app, for example `http://localhost:3000/`.
3. Copy `.env.example` to `.env.local` and set:

```bash
REACT_APP_SPOTIFY_CLIENT_ID=your_client_id
REACT_APP_SPOTIFY_REDIRECT_URI=http://localhost:3000/
```

4. Restart the dev server or rebuild.

The clone's original demo client ID is kept as a fallback. It only works for
redirect URIs registered to that demo app, so use your own client ID for other
hosts and native builds.

Spotify's Web API only controls playback on an active Spotify device. Spotify
Premium is required for remote play, pause, skip, shuffle, and repeat. Zupper
shows a message when Spotify rejects a playback command.

For a Capacitor build, set `REACT_APP_SPOTIFY_REDIRECT_URI` to the origin or
deep link registered in your Spotify app before running `npm run build`.
Offline features do not need this setup.

## How offline storage works

| Platform | Audio files | Track details |
| --- | --- | --- |
| Web / PWA | IndexedDB (`zupper-music`) | IndexedDB |
| Android / iOS (Capacitor) | App file storage through `@capacitor/filesystem` (`Directory.Data`) | IndexedDB |

- The PWA service worker caches the built app shell after the first online load.
- Local imports and GitHub downloads are copied into Zupper. Playing them does
  not use the original file or the network.
- Removing a track in **Your Library** deletes its saved copy from the device.
- Browsers and phones can clear app data. If space runs out, remove a few tracks
  and try again.

## GitHub music source

Open **GitHub Source** in the sidebar.

- The CC0 demo repository loads automatically.
- Paste `owner/repo`, a full `https://github.com/owner/repo` URL, or a folder
  URL like `https://github.com/owner/repo/tree/main/tracks`.
- Zupper reads the repo's file tree through the public GitHub API, then downloads
  audio files directly from `raw.githubusercontent.com`.
- Repos that keep audio only in releases or use Git LFS are not supported by the
  direct file importer.
- Unauthenticated GitHub API requests are limited to 60 per hour per IP address.
  Listings are cached for 6 hours to reduce requests. Use **Refresh** to reload.
- **Download all** downloads one file at a time to keep memory use low on phones.

Only download music you have the right to use. Check each repository's license.

## Capacitor (Android and iOS)

The `android/` and `ios/` folders are included.

```bash
# Build the web app and copy it into both native projects
npm run cap:sync

# Build, sync, and open Android Studio
npm run android

# On macOS with Xcode: build, sync, and open the iOS project
npm run ios
```

Useful commands:

```bash
npx cap sync android
npx cap sync ios
npx cap open android
npx cap open ios
```

- The app ID is `com.zupper.music`.
- Android's `INTERNET` permission is already present for Spotify and GitHub.
- Native builds bundle the web app, so the UI opens with no network.
- Android Studio and the Android SDK are needed to build an APK. iOS builds need
  macOS and Xcode.
- A native binary was not built in this environment. The web production build
  and Capacitor sync were checked.

## Scripts

| Command | What it does |
| --- | --- |
| `npm start` | Start the development server on port 3000 |
| `npm run build` | Create the production build in `build/` |
| `npm test` | Run Create React App tests in watch mode |
| `npm run cap:sync` | Build and sync web assets into Android and iOS |
| `npm run android` | Build, sync, and open Android Studio |
| `npm run ios` | Build, sync, and open Xcode on macOS |

## Project map

```text
src/
  App.js                 Session restore, Spotify data loading, login gate
  Player.js              Audio element, queue, playback, imports, downloads
  Login.js               Zupper welcome and optional Spotify login
  Body.js                Discover Weekly + offline home
  Header.js              Search bar and connection status
  Sidebar.js             Navigation, Spotify playlists, connection actions
  Footer.js              Now-playing bar and local playback controls
  SongRow.js             Spotify track row
  TrackRow.js            Offline track row
  views/
    SearchView.js        Offline + Spotify search
    LibraryView.js       Offline library, filters, delete confirmation
    GitHubView.js        Repo loader, download buttons, CC0 demo source
  lib/
    localDb.js           IndexedDB + Capacitor Filesystem storage adapter
    media.js             ID3 tags, duration, formatting, audio helpers
    github.js            GitHub tree reader, raw downloader, demo repo
  spotify.js             Spotify auth URL and token parsing
public/
  manifest.json          PWA manifest (Zupper)
  favicon.svg            Zupper mark
android/                 Capacitor Android project
ios/                     Capacitor iOS project
capacitor.config.json    Capacitor app config
```

## Credits and licenses

- Base app: [KyleBrian/spotify-clone](https://github.com/KyleBrian/spotify-clone),
  forked from Qazi's Spotify clone tutorial.
- Demo music: [`Kylecamb/public-domain-free-music`](https://github.com/Kylecamb/public-domain-free-music),
  released under CC0 1.0.
- Zupper changes: offline storage and playback, local import, GitHub importer,
  PWA support, Capacitor packaging, new name and theme.
