# Zupper product homework and roadmap

Research date: December 2026. This note records the source checks, design
references, competitor gaps, and the build plan for Zupper 1.4 and later.
For the visual case study, open [case-study.html](case-study.html) (or
[index.html](index.html)).

## 1. Song sources: what we can legally play

Users want complete songs, not previews. Zupper 1.4 removes the Apple
Music (iTunes) and Deezer preview providers. Every catalog result is now
filtered to full length (at least 40 seconds) and preview flags are gone.

| Source | Complete tracks? | Search / key | Offline download | Verdict for Zupper |
|---|---|---|---|---|
| **Audius** | Yes, creator-uploaded full tracks | Keyless public API | Only where the artist allows it | Main catalog. Already integrated. |
| **Internet Archive (Jamendo CC + netlabels)** | Yes, full MP3 files | Keyless Advanced Search + Metadata API | CC files can be saved; keep attribution | Added in 1.4. We only show items with a Creative Commons or public-domain licence, and skip `stream_only` / restricted items. |
| **Openverse** | Yes, aggregates Jamendo, Wikimedia, Freesound | Anonymous search is capped at 10 searches/day; CORS is open | Depends on source | Rejected for search. Rate cap is too low for users. |
| **Wikimedia Commons** | Yes, free files | Keyless MediaWiki API | Yes, with attribution | Search API returned `cirrussearch-too-busy-error` during tests. Too unreliable for launch. |
| **Jamendo official API** | Yes | Free `client_id`; non-commercial plan 35k requests/month | API terms forbid app caching/offline features | Useful only for a non-commercial build or a paid licence. Not added keyless. |
| **SoundCloud** | Playable full tracks | API app registration needs paid SoundCloud Artist Pro (~$99/year) and OAuth; tight rate limits | No third-party offline right found | Later option if the budget allows. |
| **Bandcamp** | Three free plays, then purchase; owned albums full | New Subsonic beta for owned collections | Owned albums yes | Good for "connect your collection", not a public search catalog. |
| **Spotify** | Full playback only in the Spotify app, Premium required | Web API is metadata/control; preview URLs deprecated | Not allowed | Keep as companion: playlists, Discover Weekly, remote control. |
| **Apple Music** | Subscribers via MusicKit | $99/year developer membership, signed tokens | No raw file delivery | Companion only, not a launch source. |
| **Deezer** | API gives 30-second previews only | Keyless | No | Removed in 1.4. |
| **YouTube / YouTube Music** | Embed/player only | Data API key, 10k units/day; policies forbid audio-only players, background playback, downloads, and separating audio | Forbidden | Do not use as a music backend. Link-out only, if ever needed. |

**Reality check:** there is no free, legal, keyless API that supplies full
mainstream songs from the big labels. A Spotify-sized catalog needs
licensing. The practical path is:

1. Ship the legal open catalogs now (Audius + Internet Archive).
2. Grow discovery, design, and library features so the app is strong on its own.
3. Approach aggregators / licensed background-music providers (for example
   Feed.fm or a commercial Jamendo licence) for wider catalog and commercial use.
4. Add SoundCloud or Apple Music as optional companion connections if the
   audience asks for them and the cost makes sense.

## 2. Design references (Figma Community)

We reviewed free and paid music-player templates and took patterns, not files:

- **Musium – Music App UI** (free, 24+ screens; dark theme, genre/artist
  browsing, queue, equalizer, sleep timer):
  https://www.figma.com/community/file/1143115506742537849/musium-music-app-ui
- **Music Mobile App UI** by Tetiana Gulei (free; clean cards and player screens):
  https://www.figma.com/community/file/1180142936953078905/music-mobile-app-ui
- **Music Player App UI Template** by DSCODE (free):
  https://www.figma.com/community/file/1567142176848952248/music-player-app-ui-template
- **Mume – Music Player App UI Kit** (paid, 82 screens; useful benchmark):
  https://www.figma.com/community/file/1217384392321727391/mume-music-player-app-ui-kit
- **Music Player – Mobile App UI Design** by Pixco (free; light and dark player screens):
  https://www.figma.com/community/file/1204047319916966747/music-player-mobile-app-ui-design

**Patterns we adopted in 1.4:**

- Album-first cards with a clear play button, not crowded tables.
- Large cover art and a blurred, colour-matched backdrop in the full player.
- A mini player that opens into a full "Now playing" sheet.
- Genre / mood tiles as the fastest route into music across languages.
- Fewer words, stronger hierarchy, one accent gradient.

## 3. Competitor benchmark and Zupper's lane

| App | What they win on | What Zupper can do better / differently |
|---|---|---|
| **Spotify** | Biggest catalog, personalisation, social playlists | Zupper is lighter, has zero forced login, open-catalog streaming plus offline downloads and local files in one place, with clear source labels. |
| **YouTube Music** | Video, live sets, huge catalog | Zupper is an audio-first, private player with background controls and no video data cost. |
| **Apple Music** | Curated editorial, lossless, ecosystem | Zupper is cross-platform web + Android, no subscription wall for catalog playback. |
| **Deezer** | Flow mixes, regional presence | Zupper has instant offline downloads and local file support; we are honest about sources. |
| **SoundCloud** | Emerging artists, remixes, DJ sets | Zupper mixes open catalogs and gives equal billing to independent artists. |
| **Audiomack / Boomplay** | Free local-scene discovery, African audience | Zupper combines Afrobeat/amapiano/genre browsing with downloads and a modern player. This is a strong positioning lane. |
| **Audius** | Web3-native artist ownership | Zupper makes Audius tracks feel like a polished mainstream player, with queue, favourites, offline and cross-source search. |

**Current weaknesses to fix next (not all in 1.4):**

1. Catalog depth for mainstream artists (licensing issue, not a code bug).
2. Personalisation: daily mixes, recently played, recommended artists.
3. Playlists and sharing / collaboration.
4. Lyrics and sleep timer.
5. Account sync across devices.
6. Play Store assets, privacy policy, content rating, and Data Safety form.

## 4. What shipped in 1.4

- Removed all preview catalogs. Search combines **Audius** and **Internet
  Archive** full tracks, with source filter chips and provider labels.
- Expanded browse genres to 16: Afrobeats, Amapiano, Latin, Reggaeton,
  K-Pop, Bollywood, Arabic, French, Gospel, Jazz, Hip-Hop, R&B, Electronic,
  House, Dance, Lo-Fi.
- Added a full-screen **Now playing** view: large cover art, blurred artwork
  backdrop, seek bar, shuffle/repeat, favourite, download, volume and queue.
  Open it from the footer artwork or the expand button.
- New Home shelves: "Sounds beyond borders" (mixed sources) and "Explore by
  sound" genre tiles.
- Refreshed the visual theme: deeper ink background, stronger ambient light,
  richer cards and rows.
- Queue data is stored with tracks so the full player can show and jump to
  any song in the queue, including streamed songs.

## 5. Play Store checklist (next step)

- Privacy policy page (data collected, local storage, downloads, Spotify).
- Data Safety form: no account required; music history stays on device;
  Spotify token only if the user connects.
- Content rating questionnaire (music, user-generated content from open
  catalogs; no UGC uploads in Zupper).
- Store listing: icon, feature graphic, 4-8 phone screenshots, short and full
  description.
- Attribution requirements: Creative Commons licence and artist/source shown
  in the app; link back to the original item for Internet Archive tracks.
- Target API 35+ (already compiled on API 37). Test background media service
  on a real phone, including Android 13+ notification permission.
- Do not claim a "full Spotify catalog" in the listing. Say "music from
  open catalogs and independent artists".

## 6. Zupper 1.6: design direction (shipped)

The 1.4/1.5 look borrowed standard streaming-app patterns: blurred-art hero,
dark cards, gradient buttons. User feedback was direct: it still looked
generic, and offline status read like placeholder copy. 1.6 replaces that with
a sleeve-first identity. Figma references stay as pattern research only; the
new system is original.

**Visual system**

- **Palette:** Ink `#0B090E`, Paper `#F3EADB`, Acid lime `#D8FF4F`, Signal
  coral `#FF6B4A`, Sleeve lilac `#C9B8FF`, Night shelf `#141117`.
- **Type:** Sora (display, tight tracking), Manrope (UI), monospace for
  indexes, numbers and strap lines.
- **Home:** paper liner-note cover card over a vinyl-and-artwork sleeve, lime
  strap line, indexed Quick picks list (01-08), Recently played, world shelf.
- **Genres:** 16 numbered record sleeves in four colours, each with a scene
  line ("Lagos → London", "Piano nights") and a peeking disc. The same tiles
  are used on Home and on the empty Search page.
- **Controls:** Primary actions are paper/lime with ink text; coral-to-lime
  sliders; the old pink-to-violet gradient stays only on the Zupper mark.
- **Copy:** no slogan stacking. The catalog sources and the no-account, no-ads
  stance are shown once, in normal language.

**Honest states (no placeholder copy)**

- Removed "Ready offline" from the header and sidebar. The header shows "No
  account needed" or the real number of offline songs.
- The sidebar has an "On this device" card with real count, size and folder,
  or a clear hint when empty. It opens Your Library.
- Library hides zero-value stats and filter tabs until something is saved.
- The empty footer is a real banner ("Find your next favourite") with a
  "Find music" action; the empty Now playing sheet says "The stage is empty".
- No "Nothing playing yet", "No downloaded music yet" or "Loading playlists…"
  placeholder text remains.

**Shipping**

- Android now has `github` and `play` product flavours. GitHub APK:
  `assembleGithubRelease`, self-update on, `REQUEST_INSTALL_PACKAGES` kept.
  Play AAB: `bundlePlayRelease`, no `AppUpdaterPlugin`, no update check, and
  `REQUEST_INSTALL_PACKAGES` removed by `android/app/src/play/AndroidManifest.xml`.
- The release workflow builds both, verifies the Play manifest has no
  install-packages permission (and the GitHub one does), and attaches the APK
  and AAB to the GitHub release.
- The research, screens and reasoning are presented in
  [case-study.html](case-study.html) with screenshots in `docs/shots/`.
