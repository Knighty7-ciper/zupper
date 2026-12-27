import React from "react";
import CoverArt from "./components/CoverArt";
import SongRow from "./SongRow";
import TrackRow from "./TrackRow";
import { useStateValue } from "./StateProvider";
import { accessUrl } from "./spotify";
import { formatBytes, formatTime } from "./lib/media";
import PlayArrowIcon from "@material-ui/icons/PlayArrow";
import AddIcon from "@material-ui/icons/Add";
import ArrowForwardIcon from "@material-ui/icons/ArrowForward";
import CloudDownloadIcon from "@material-ui/icons/CloudDownload";
import FolderOpenIcon from "@material-ui/icons/FolderOpen";
import GitHubIcon from "@material-ui/icons/GitHub";
import MusicNoteIcon from "@material-ui/icons/MusicNote";
import "./Body.css";

function greetingForNow() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function Body({
  onPlayDiscover,
  onPlaySpotifyTrack,
  onPlayLocal,
  onImportLocal,
  onNavigate,
  importing,
}) {
  const [
    {
      discover_weekly,
      token,
      localTracks,
      localCurrentId,
      playing,
      playbackSource,
      item,
    },
  ] = useStateValue();

  const spotifyTracks = ((discover_weekly && discover_weekly.tracks &&
    discover_weekly.tracks.items) || [])
    .map((entry) => entry && entry.track)
    .filter(Boolean);
  const hasDiscover = Boolean(token && discover_weekly);
  const recent = localTracks.slice(0, 5);
  const totalSize = localTracks.reduce(
    (sum, track) => sum + (track.size || 0),
    0
  );
  const greeting = greetingForNow();

  return (
    <div className="body">
      {hasDiscover ? (
        <section className="discover">
          <div className="discover__hero">
            <CoverArt
              className="discover__cover"
              src={
                discover_weekly.images && discover_weekly.images[0]
                  ? discover_weekly.images[0].url
                  : undefined
              }
              alt="Discover Weekly cover"
              seed="discover-weekly"
              lazy={false}
            />
            <div className="discover__text">
              <span className="eyebrow">Spotify playlist</span>
              <h1>{discover_weekly.name || "Discover Weekly"}</h1>
              <p>
                {discover_weekly.description ||
                  "Your weekly mix of new music from Spotify."}
              </p>
              <div className="discover__actions">
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => onPlayDiscover(discover_weekly)}
                >
                  <PlayArrowIcon />
                  Play on Spotify
                </button>
                <span className="discover__count">
                  {spotifyTracks.length}{" "}
                  {spotifyTracks.length === 1 ? "song" : "songs"}
                </span>
              </div>
            </div>
          </div>

          {spotifyTracks.length ? (
            <div className="trackList discover__list">
              {spotifyTracks.map((track, index) => (
                <SongRow
                  key={track.id || `${track.name}-${index}`}
                  index={index}
                  track={track}
                  playSong={onPlaySpotifyTrack}
                  isActive={Boolean(
                    playbackSource === "spotify" &&
                      item &&
                      item.id === track.id
                  )}
                  isPlaying={playing}
                />
              ))}
            </div>
          ) : (
            <p className="inlineNotice">
              Spotify did not return tracks for this playlist yet. Refresh in a
              moment, or keep listening offline below.
            </p>
          )}
        </section>
      ) : (
        <section className="homeHero">
          <div className="homeHero__content">
            <span className="eyebrow">{greeting}</span>
            <h1>
              Your music, <span>without the signal.</span>
            </h1>
            <p>
              {localTracks.length
                ? `You have ${localTracks.length} ${
                    localTracks.length === 1 ? "song" : "songs"
                  } ready on this device. Add more files or pull fresh tracks from GitHub.`
                : "Start with files from this device or download public-domain tracks from GitHub. Everything you save plays offline."}
            </p>
            <div className="homeHero__actions">
              <button
                type="button"
                className="btn btn--primary"
                onClick={onImportLocal}
                disabled={importing}
              >
                {importing ? (
                  <>
                    <span className="spinner spinner--small" />
                    Adding…
                  </>
                ) : (
                  <>
                    <AddIcon />
                    Add local music
                  </>
                )}
              </button>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => onNavigate("github")}
              >
                <CloudDownloadIcon />
                Browse GitHub music
              </button>
            </div>
            <div className="homeHero__stats">
              <span>
                <strong>{localTracks.length}</strong>
                offline songs
              </span>
              <span>
                <strong>{formatBytes(totalSize)}</strong>
                saved on device
              </span>
              <span>
                <strong>Zero</strong>
                accounts needed
              </span>
            </div>
          </div>
          <div className="homeHero__art" aria-hidden="true">
            <div className="homeHero__disc">
              <MusicNoteIcon />
            </div>
          </div>
        </section>
      )}

      <section className="section">
        <div className="section__head">
          <div>
            <span className="eyebrow">On this device</span>
            <h2>
              {recent.length ? "Recently added offline" : "Build your offline library"}
            </h2>
          </div>
          {recent.length > 0 && (
            <button
              type="button"
              className="textBtn"
              onClick={() => onNavigate("library", "all")}
            >
              View all
              <ArrowForwardIcon />
            </button>
          )}
        </div>

        {recent.length ? (
          <div className="trackList">
            {recent.map((track, index) => (
              <TrackRow
                key={track.id}
                index={index}
                track={track}
                isCurrent={
                  playbackSource === "local" && localCurrentId === track.id
                }
                isPlaying={playing}
                onPlay={() => onPlayLocal(track, localTracks)}
                meta={
                  track.duration
                    ? formatTime(track.duration)
                    : formatBytes(track.size)
                }
              />
            ))}
          </div>
        ) : (
          <div className="starterGrid">
            <article className="starterCard">
              <span className="starterCard__icon">
                <FolderOpenIcon />
              </span>
              <h3>Add local files</h3>
              <p>
                Pick MP3, WAV, OGG, M4A, FLAC, AAC or OPUS files. Zupper keeps
                a copy for offline playback.
              </p>
              <button
                type="button"
                className="btn btn--primary btn--small"
                onClick={onImportLocal}
                disabled={importing}
              >
                {importing ? (
                  <>
                    <span className="spinner spinner--small" />
                    Adding…
                  </>
                ) : (
                  <>
                    <AddIcon />
                    Choose files
                  </>
                )}
              </button>
            </article>

            <article className="starterCard">
              <span className="starterCard__icon starterCard__icon--github">
                <GitHubIcon />
              </span>
              <h3>Download from GitHub</h3>
              <p>
                Browse a CC0 public-domain collection, or load any public repo
                with audio files and save tracks to this device.
              </p>
              <button
                type="button"
                className="btn btn--ghost btn--small"
                onClick={() => onNavigate("github")}
              >
                <CloudDownloadIcon />
                Open GitHub source
              </button>
            </article>

            {!token && (
              <article className="starterCard">
                <span className="starterCard__icon starterCard__icon--spotify">
                  <MusicNoteIcon />
                </span>
                <h3>Bring Spotify back</h3>
                <p>
                  Discover Weekly, playlists and remote playback stay one tap
                  away when you connect your account.
                </p>
                <a className="btn btn--ghost btn--small" href={accessUrl}>
                  Connect Spotify
                </a>
              </article>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

export default Body;
