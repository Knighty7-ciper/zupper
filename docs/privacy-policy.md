# Zupper Privacy Policy

Effective date: 31 December 2026

Zupper ("the app", "we") is a music player for Android, iOS and the web. This
policy explains what Zupper does with your information. In short: **Zupper has
no account, no ads, no analytics and no developer server. Your library stays on
your device.**

## Information stored on your device

Zupper saves the following on your device only. It is not sent to us.

- Audio files you download or import, and their title, artist, album, cover and
  file details.
- Your playlists, Favourite songs, recently played list, playback settings,
  app preferences and cached catalog results.
- Your optional Spotify connection: the Spotify access token, the Spotify
  Client ID you enter, and your offline-mode choice. These are kept in the
  app's local storage.

On Android, downloaded songs are saved in the public
`Downloads/Zupper Music` folder so other music apps can also use them. Removing
a download in Zupper deletes the file from that folder.

## Network connections

Zupper works offline for downloaded and local music. When you search, browse,
stream or check for updates, the app connects directly to these services:

| Service | Purpose | Data your device sends |
| --- | --- | --- |
| Audius (`api.audius.co`, `audius.co`) | Search, audio streaming, artwork | Search terms, track requests, IP address, basic device and app details |
| Internet Archive (`archive.org`) | Search, audio streaming, artwork | Search terms, item requests, IP address, basic device and app details |
| Jamendo (`api.jamendo.com`, Jamendo audio servers), when the Jamendo catalog is enabled | Search, audio streaming, artwork and downloads | Search terms, track requests, IP address, basic device and app details |
| LRCLIB (`lrclib.net`) | Synced lyrics lookup in the full player | Song title, artist name, song length, IP address, basic device and app details |
| GitHub (`api.github.com`, `github.com`) | Update check and APK download on Android | IP address, app version, basic device details |
| Spotify (`accounts.spotify.com`, Spotify API), only if you connect | Your Spotify playlists, Discover Weekly, search and remote playback | OAuth token and requests you make to Spotify, as described in the [Spotify Privacy Policy](https://www.spotify.com/legal/privacy-policy/) |

These providers receive the request as normal internet traffic. Zupper does not
send your library, playlists, local files or listening history to them. Each
provider handles data under its own privacy policy. We do not sell data, and we
do not use advertising or analytics SDKs.

## Permissions on Android

- **Internet:** search, streaming, artwork and update checks.
- **Files and media / storage:** read audio files you choose, and save or
  delete downloads in `Downloads/Zupper Music`.
- **Notifications and foreground media service:** show playback controls in
  the notification shade and on the lock screen while music plays.
- **Install unknown apps:** only for Zupper's optional self-update. The app
  downloads the APK from the official GitHub release and opens Android's
  installer. You confirm each install.

Zupper does not read your contacts, location, camera, microphone or messages.

## Children

Zupper is not directed to children under 13. Because the app does not collect
personal information, it does not knowingly collect data from children.

## Your choices and data deletion

- Delete any playlist, Favourite song, recent entry or download inside the app.
- Disconnect Spotify at any time from your Spotify account's apps page. To
  remove the saved token from the device, sign out in Zupper or clear app data.
- Uninstall the app or clear its storage in Android settings to remove all
  local Zupper data. Files in `Downloads/Zupper Music` stay on your device until
  you delete them.

## Security

Connections to the services listed above use HTTPS. Spotify tokens stay on
your device. No method of transmission or storage is fully secure, so keep your
device and Spotify account protected.

## Changes

We may update this policy when Zupper changes. The new version appears on this
page with a new effective date.

## Contact

Questions about privacy: open an issue at
[github.com/Knighty7-ciper/zupper/issues](https://github.com/Knighty7-ciper/zupper/issues)
or email **[add your support email before publishing]**.
