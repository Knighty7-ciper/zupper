# Zupper 1.7 — growth notes, sources, skills and homework

Written 31 December 2026. This file is the working brief for the next steps.
It has four parts: what shipped in 1.7, what generic filler to cut next, which
music sources and open-source libraries to add, and a step-by-step explanation
of how Zupper works today.

---

## 1. What shipped in 1.7.0

### It fits every screen

| Problem before | Fix in 1.7 |
| --- | --- |
| Content slid under the status bar, camera cutout or gesture bar on Android | `public/index.html` now sets `viewport-fit=cover`. `capacitor.config.json` moves `SystemBars` under `plugins` (it was ignored at the top level) and uses `insetsHandling: "css"` with `initialViewportFitValueHint: "cover"`. Capacitor now injects `--safe-area-inset-*` for old and new WebViews. |
| Fixed 34 px / 14 px gutters and a 1220 px content cap on every screen | `src/index.css` adds fluid tokens: `--z-gutter: clamp(14px, 2.4vw, 34px)` and `--z-content-max: 1220px`, raised to 40 px / 1400 px at 1500 px wide and 52 px / 1680 px at 2000 px wide. |
| Big screens wasted space | Above 1500 px: Quick picks becomes 4 columns, the world shelf becomes a 6-column grid, the scene grid becomes 8 columns (16 scenes = 2 clean rows), the hero and headings scale, and the header aligns with the centred content. |
| Phone top looked cramped and the search hint was cut | Placeholder is now "Search songs, artists". Input text is 16 px on phones so iOS does not zoom the page on focus. Under 900 px the brand mark stays; under 370 px it hides to give search more room. |
| Landscape phones spent half the height on chrome | New `@media (max-height: 540px) and (max-width: 1000px)` rules: shorter header, 1-row tabs, slimmer mini player, hero art hidden so the play button is reachable. |
| iOS / tablet overscroll and text scaling | `overscroll-behavior: none` on body, `contain` inside the scroll view, `-webkit-text-size-adjust: 100%`. |

Breakpoints now in use: `370`, `400`, `600`, `720`, `760`, `900`, `1500`,
`2000` px wide, plus `max-height: 540px` for short screens.

### It just plays music

- Removed every user-facing mention of Audius and the Internet Archive:
  header tooltip, hero tag, hero fallback copy, section notes, starter card,
  search intro, searching label, and the footer/NowPlaying/TrackRow source
  tags. `providerLabel` and `providerTag` are now `null` in
  `src/lib/catalog.js`; `provider` stays internal for merging and caching.
- Removed the "source filter" chips and `sourceFilter` state from
  `src/views/SearchView.js`. Search is one list.
- The album fallback no longer uses a provider name.

### It says less

- Removed the moving lime strap line (ticker) from Home and its CSS.
- Removed the provider list from Quick picks and the starter card.
- Hero, world shelf and starter grid now run straight into real content.

### Files changed

`public/index.html`, `capacitor.config.json`, `src/index.css`, `src/App.css`,
`src/Player.css`, `src/Header.css`, `src/Header.js`, `src/Sidebar.css`,
`src/Footer.css`, `src/Footer.js`, `src/Body.css`, `src/Body.js`,
`src/TrackRow.js`, `src/views/Views.css`, `src/views/SearchView.js`,
`src/lib/catalog.js`, `src/lib/appUpdate.js`, `android/app/build.gradle`,
`package.json`, `package-lock.json`, `README.md`, `docs/PLAY_STORE.md`.

Version is now 1.7.0 / versionCode 9.

---

## 2. Generic stuff: cut list

### Cut now (done in 1.7)

1. Upstream catalog names in every screen.
2. Source filter chips ("All sources", provider names).
3. Moving strap line with marketing slogans.
4. Provider tags on rows, cards, footer and full player.

### Cut next (ranked, needs your call)

| # | Item | Why cut | Replace with |
| --- | --- | --- | --- |
| 1 | "Keep your Spotify" starter card and the sidebar Connect Spotify box | They make Zupper look like a Spotify add-on. The app is complete without an account. | One small "Connect Spotify" row inside Settings. Keep the header button only if you want it. |
| 2 | "Make Zupper yours" 3-card onboarding | Generic template copy. | One line and one button: "Search a song and press play." |
| 3 | Eyebrow labels "The index", "Pull a sleeve", "Getting started", "Across the world" | Decorative filler on every section. | Keep only where it adds meaning. Headings already say what the section is. |
| 4 | "Eight picks for right now. One tap starts the track." | Explains the obvious. | No note, or real data ("Trending this week"). |
| 5 | "Make music yours" / "Find your next favourite" style lines in the footer | Repeats the CTA. | Show the next real state: "Nothing playing", "Tap a song". |
| 6 | Footer line "Open catalogs, saved songs and local files." | Reads like a tagline. | Remove or show device storage used. |

### Keep

- "No account needed", "No ads" (true, and people care).
- Download and offline instructions (real actions).
- Sleep timer, playlists, favourites, local files (real features).
- Scene names and the 16-scene grid (real navigation, brand voice).

---

## 3. Music sources: tested 31 Dec 2026

Goal: more full songs, more countries, legal downloads. All results below come
from live requests made from the build machine on 31 Dec 2026.

| Source | Key | CORS | Full songs | Legal download | Coverage | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| Audius (in use) | None | Open | Yes, stream | API marks `is_downloadable`; most tracks are all-rights-reserved | Global indie | Keep streaming. Do not advertise downloads for it without checking terms. |
| Internet Archive (in use) | None | Open | Yes, MP3/OGG/FLAC | Yes, direct files | Global, netlabels + Jamendo mirror | Keep. Filter by `licenseurl` for reusable files. |
| **Jamendo** | Free `client_id` | Open | Yes, 320k MP3 | `audiodownload` when `audiodownload_allowed` | Worldwide CC music | **Add first.** The only source that gives a sanctioned download link. |
| **Openverse** | Client credentials (free) | Open | Mostly, long tail | Yes via file URL | Aggregates Jamendo, Freesound, Wikimedia | **Add second.** Keyless request returned HTTP 429; anon limit is 10 searches/day. Needs a key. |
| Radio Browser | None | `*` | Live radio only | No | 30k+ stations, every country | **Add for live radio mode.** One GET, no key. Not for downloads. |
| LRCLIB | None | `*` | Lyrics only | n/a | Global lyrics | **Add for lyrics.** `artist_name`, `track_name`, `duration`. |
| ccMixter | None | No CORS header | Yes | Yes | Small remix niche | Skip unless routed through native HTTP. |
| Jamendo without key | Required | — | — | — | — | Returned code 5 "Invalid Client Id". |
| Deezer / iTunes | None | Deezer no CORS | Previews only | No | Global | Skip. Preview-only breaks the product promise. |
| Free Music Archive | No public API | — | — | — | — | Skip as a source; it is reachable through Internet Archive and Openverse. |
| YouTube / SoundCloud | — | — | — | No | — | Skip. Terms of service risk. |

### Recommended source order

1. **Jamendo** — full songs, worldwide Creative Commons catalog, real download
   URLs. Register for a free `client_id` early; download access is a separate
   approval.
2. **Openverse** — one adapter covers several libraries. Filter out short
   sound effects (keep 60 s or longer) and non-song items.
3. **LRCLIB** — synced and plain lyrics for the Now Playing screen. No key.
4. **Radio Browser** — optional "Live radio" tab by country. No downloads, so
   do not mix it into song search.

### How to bind Jamendo (step by step)

1. Create a free app at https://developer.jamendo.com and get a `client_id`.
2. Add `REACT_APP_JAMENDO_CLIENT_ID` to `.env.local` and to the GitHub Actions
   build step (repository variable, not a hard-coded string).
3. Add `searchJamendo(query)` to `src/lib/catalog.js`:
   - `GET https://api.jamendo.com/v3.0/tracks/?client_id=...&format=json&search=<q>&limit=20&include=licenses&audioformat=mp32&order=relevance`
   - Map `id`, `name` → title, `artist_name`, `album_image`, `duration`
     (seconds), `audio` → stream, `audiodownload` + `audiodownload_allowed` →
     download URL, `license_ccurl` → licence fields.
4. Normalise in a `normalizeJamendo` function with
   `provider: "jamendo"`, `providerLabel: null`, `providerTag: null`,
   `streamUrl: raw.audio`, `downloadUrl: raw.audiodownload` (only when
   allowed).
5. Add it to the `Promise.all` in `searchCatalog`. Caching and
   `isFullSong` filtering already cover new adapters.
6. In `src/lib/catalog.js`, use `downloadUrl` when present; otherwise fall back
   to the existing stream download. Keep a check for `is_downloadable` and
   licence fields before saving.
7. If a source ever lacks CORS, use Capacitor's native HTTP instead of a
   server proxy; Zupper stays serverless.

Note: Jamendo's free tier is aimed at non-commercial use. Read its terms before
a paid release. Openverse needs a client credential request; check its current
rate limits at https://docs.openverse.org.

---

## 4. Open-source libraries to bind

Versions and licences checked with `npm view` on 31 Dec 2026. Zupper runs
React 16.13 with `react-scripts` 3.4.1 (webpack 4), so older majors matter.

| Need | Package | Version | Licence | React 16 / webpack 4 | Use |
| --- | --- | --- | --- | --- | --- |
| Intro and list animations | `framer-motion` | 10.18.0 | MIT | Yes (stay on v10; v11+ needs React 18) | Hero intro, shared-element sleeve to full player, drag-to-close sheet. |
| List add/remove motion | `@formkit/auto-animate` | 0.11.0 | MIT | Yes | One hook on the track list and queue. Tiny. |
| Waveform | `wavesurfer.js` | 8.1.7 | BSD-3-Clause | Likely needs Babel include on webpack 4; v6 is the safe fallback | Optional waveform on Now Playing. |
| Long lists | `react-window` | 1.8.11 | MIT | Yes | Virtualise search results and big libraries. |
| Swipe / drag | `@use-gesture/react` | 10.3.1 | MIT | Yes | Swipe up for Now Playing, swipe to queue. |
| Lyrics parser | `lrc-kit` | 1.2.1 | MIT | Yes | Parse LRCLIB synced lyrics. |
| Offline key-value | `idb-keyval` | 6.3.0 | Apache-2.0 | Yes | Optional replacement for the hand-written IndexedDB layer. Zupper already has `src/lib/localDb.js`; skip unless refactoring. |
| Colour picker | `react-colorful` | 5.9.0 | MIT | Yes | Accent colour in Settings. |
| Audio visualizer | `audiomotion-analyzer` | 4.5.4 | **AGPL-3.0-or-later** | Yes | **Avoid for a closed app.** Licence changed to AGPL. Build a small Web Audio analyser instead (about 80 lines with `AnalyserNode`), or show a CSS spectrum while music plays. |

Adopt-now short list: `auto-animate` (list motion), `@use-gesture/react`
(swipe to Now Playing), `react-window` (search list), `framer-motion@10`
(hero intro and sheet). Equalizer: hand-rolled Web Audio `BiquadFilterNode`
chain in the web player; Android's native player has its own audio session, so
expose presets there separately.

Steps to bind any library safely:

1. Install the pinned major with `npm install --save-exact <pkg>@<version>`.
2. Import it in one component only, behind a small wrapper.
3. Run `CI=true npm run build`. If webpack 4 fails on `?.` or `??` in the
   dependency, pin the older major instead of ejecting.
4. Test at 390 px, 768 px and 1500 px+ before adding the next library.

---

## 5. Homework: how Zupper works, step by step

### Step 1 — The shell

`src/App.js` renders `Login` until the user picks "Open Zupper" (offline
session) or connects Spotify. After that it renders `Player`.
`src/Player.js` builds the layout: `Sidebar`, `Header`, the current view in
`.player__view`, the `Footer` mini player, `NowPlaying`, and the mobile
`.mobileTabs`. All state lives in one reducer (`src/reducer.js`) read through
`useStateValue()`.

### Step 2 — Screens and safe areas

`public/index.html` sets `viewport-fit=cover`. On Android,
`capacitor.config.json` → `plugins.SystemBars` sets `insetsHandling: "css"`;
Capacitor writes `--safe-area-inset-top/right/bottom/left` on `<html>`.
`src/index.css` turns those into `--z-safe-*`. `.player` pads itself by those
values, so every child stays clear of the status bar, cutouts and gesture bar.
In a browser, the fallback is `env(safe-area-inset-*)`, which needs
`viewport-fit=cover` to be non-zero.

### Step 3 — Adaptive layout

`--z-gutter` and `--z-content-max` are CSS variables. Media queries change
them, not individual pages. `.header`, `.player__view`, `.body` and `.view`
all read the same tokens, so edges line up on every screen. Grid rules add
columns at 1500 px and 2000 px instead of stretching two columns.

### Step 4 — Search

The header input writes `searchQuery` to the reducer and switches the view to
`search`. `src/views/SearchView.js` filters local tracks immediately, then
calls `searchCatalog(query)` from `src/lib/catalog.js`. That function asks
every catalog adapter with `Promise.all`, ignores a failing source, merges the
results (`interleave`), drops clips shorter than a full song, caches the list,
and returns tracks.

### Step 5 — Normalising a track

Each adapter returns one shape: `id`, `sourceKey`, `source: "catalog"`,
`title`, `artist`, `album`, `genre`, `artwork`, `duration`, `streamUrl`,
`artwork`, plus internal `provider` and `catalogId`. Display labels
(`providerLabel`, `providerTag`) are `null` since 1.7. The same shape is used
by the queue, likes, playlists and downloads.

### Step 6 — Web playback

`src/Player.js` owns one `HTMLAudioElement`. For a catalog song,
`startCatalogStream` sets `audio.src = track.streamUrl` and calls `play()`. For
a saved song, `startLocalPlayback` loads the blob from IndexedDB, makes an
object URL and plays that. Events (`timeupdate`, `ended`, `error`) update the
reducer and move the queue forward.

### Step 7 — Android background playback

On Android, the same player talks to `ZupperMediaPlugin` through
`src/lib/nativeMedia.js`. The plugin's foreground service holds the queue,
shows the notification and lock-screen controls, handles audio focus and sends
state back to JavaScript. Playback then continues when the app is in the
background.

### Step 8 — Downloads and offline

`ensureCatalogSaved` in `src/Player.js` handles saving. On Android it calls
`downloadCatalogToDownloads`, which writes the file to
`Downloads/Zupper Music` through `ZupperStoragePlugin`. In the browser it
fetches the audio into a `Blob` and stores it in IndexedDB (`src/lib/localDb.js`).
A saved record keeps title, artist, artwork, duration and `sourceKey` so the
song can be played offline and matched again later.

### Step 9 — Library, likes and playlists

Saved songs load from `localTracks`. Favourites live in `likedTracks`,
playlists in `playlists`, history in `recentTracks`. Likes, playlists and
recent history persist in `localStorage`; audio blobs persist in IndexedDB or
on disk. There is no Zupper account or server.

### Step 10 — Optional Spotify

If the user connects Spotify, `spotify-web-api-js` handles OAuth, playlists,
Discover Weekly and remote playback. The redirect is `com.zupper.music://callback`
on Android (`ZupperAuthPlugin`) and the page URL on the web. Spotify playback
stays in Spotify; Zupper never downloads Spotify audio.

### Step 11 — Updates

The GitHub APK flavour registers `AppUpdaterPlugin`; `src/lib/appUpdate.js`
checks the latest GitHub release, downloads the APK and opens the installer.
The Play flavour sets `zupper_self_update=false`, so the plugin is not
registered, the manifest removes `REQUEST_INSTALL_PACKAGES`, and the web code
switches to "store" mode with no update button.

### Step 12 — Build and release

1. `npm ci --include=dev`
2. `CI=true npm run build` (web bundle in `build/`)
3. `npx cap sync android`
4. `./gradlew assembleGithubRelease bundlePlayRelease`
5. The workflow checks that the Play manifest has no install-packages
   permission and the GitHub manifest does, then publishes
   `zupper-<version>.apk` and `zupper-<version>-play.aab`.

---

## 6. Talk outline for the AI lounge (10 slides)

1. The problem: music apps are ad-heavy, account-first or region-locked.
2. Zupper in one line: search, play, keep songs offline.
3. The shell: one reducer, one player, four views.
4. How search works: fan out, merge, filter, cache.
5. How playback works: HTML audio, native service, one queue.
6. How offline works: disk on Android, IndexedDB on web.
7. How it fits every screen: safe areas, fluid tokens, breakpoints.
8. What we hide: sources stay internal, music stays in front.
9. What we add next: Jamendo, Openverse, lyrics, equalizer.
10. How it ships: GitHub Actions builds both the APK and the Play bundle.

`docs/talk.html` is the visual version of this outline.

---

## 7. Next 30 days

1. Register the Jamendo `client_id` and add the adapter.
2. Add a Settings sheet: playback quality, download folder, theme accent,
   clear cache. Move Spotify connect there.
3. Add swipe-up Now Playing and list animations (`@use-gesture/react`,
   `auto-animate`).
4. Add LRCLIB lyrics to Now Playing (cache them in IndexedDB).
5. Build the web equalizer with Web Audio; add Android presets separately.
6. Re-check the Audius attribution terms and add a credits screen if needed.
7. Upgrade React (16 → 18) and the build tool in a separate branch before
   adopting newer motion libraries.
