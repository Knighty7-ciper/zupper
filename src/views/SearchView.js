import React, { useEffect, useState } from "react";
import { useStateValue } from "../StateProvider";
import SongRow from "../SongRow";
import TrackRow from "../TrackRow";
import { accessUrl } from "../spotify";
import { formatBytes, formatTime } from "../lib/media";
import AddIcon from "@material-ui/icons/Add";
import CloudDownloadIcon from "@material-ui/icons/CloudDownload";
import MusicNoteIcon from "@material-ui/icons/MusicNote";
import "./Views.css";

function SearchView({
  onPlayLocal,
  onPlaySpotifyTrack,
  onImportLocal,
  onNavigate,
  importing,
}) {
  const [
    {
      searchQuery,
      localTracks,
      token,
      spotify,
      localCurrentId,
      playing,
      playbackSource,
      item,
    },
  ] = useStateValue();

  const [spotifyResults, setSpotifyResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [spotifyError, setSpotifyError] = useState(null);
  const query = searchQuery.trim();

  useEffect(() => {
    if (!token || !spotify || query.length < 2) {
      setSpotifyResults([]);
      setSearching(false);
      setSpotifyError(null);
      return undefined;
    }

    let cancelled = false;
    setSearching(true);
    setSpotifyError(null);
    setSpotifyResults([]);

    const timer = window.setTimeout(() => {
      Promise.resolve()
        .then(() => spotify.searchTracks(query, { limit: 20 }))
        .then((result) => {
          if (cancelled) return;
          const tracks =
            (result && result.tracks && result.tracks.items) || [];
          setSpotifyResults(tracks.filter(Boolean));
          setSearching(false);
        })
        .catch((error) => {
          if (cancelled) return;
          setSpotifyResults([]);
          setSearching(false);
          setSpotifyError(
            error && error.status === 401
              ? "Spotify search could not sign in. Reconnect Spotify and try again."
              : "Spotify search is not available right now. Local results still work."
          );
        });
    }, 450);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, token, spotify]);

  const normalizedQuery = query.toLowerCase();
  const localMatches = query
    ? localTracks.filter((track) =>
        [track.title, track.artist, track.album, track.fileName].some((value) =>
          String(value || "")
            .toLowerCase()
            .includes(normalizedQuery)
        )
      )
    : localTracks.slice(0, 8);

  return (
    <div className="view searchView">
      <div className="view__head">
        <div>
          <span className="eyebrow">Search</span>
          <h1>{query ? `Results for "${query}"` : "Find your next song"}</h1>
          <p>
            Search your offline library and Spotify at the same time. Local
            files show up instantly, even with no internet.
          </p>
        </div>
      </div>

      {!query && localTracks.length === 0 && (
        <div className="emptyState">
          <span className="emptyState__icon">
            <MusicNoteIcon />
          </span>
          <h3>Nothing to search yet</h3>
          <p>
            Add local files or download music from GitHub. Everything you save
            shows up here.
          </p>
          <div className="emptyState__actions">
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
                  Add local files
                </>
              )}
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--small"
              onClick={() => onNavigate("github")}
            >
              <CloudDownloadIcon />
              Browse GitHub source
            </button>
          </div>
        </div>
      )}

      {!query && localTracks.length > 0 && (
        <section className="searchSection">
          <div className="section__head">
            <div>
              <span className="eyebrow">On this device</span>
              <h2>In your offline library</h2>
            </div>
            <button
              type="button"
              className="textBtn"
              onClick={() => onNavigate("library", "all")}
            >
              View library
            </button>
          </div>
          <div className="trackList">
            {localMatches.map((track, index) => (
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
        </section>
      )}

      {query && (
        <>
          <section className="searchSection">
            <div className="section__head">
              <div>
                <span className="eyebrow">On this device</span>
                <h2>
                  {localMatches.length} local{" "}
                  {localMatches.length === 1 ? "match" : "matches"}
                </h2>
              </div>
            </div>
            {localMatches.length ? (
              <div className="trackList">
                {localMatches.map((track, index) => (
                  <TrackRow
                    key={track.id}
                    index={index}
                    track={track}
                    isCurrent={
                      playbackSource === "local" &&
                      localCurrentId === track.id
                    }
                    isPlaying={playing}
                    onPlay={() => onPlayLocal(track, localMatches)}
                    meta={
                      track.duration
                        ? formatTime(track.duration)
                        : formatBytes(track.size)
                    }
                  />
                ))}
              </div>
            ) : (
              <p className="searchEmptyLine">
                No offline tracks match "{query}".
              </p>
            )}
          </section>

          <section className="searchSection">
            <div className="section__head">
              <div>
                <span className="eyebrow">Spotify</span>
                <h2>From Spotify</h2>
              </div>
              {searching && (
                <span className="searching">
                  <span className="spinner spinner--small" />
                  Searching…
                </span>
              )}
            </div>

            {!token ? (
              <div className="connectPrompt">
                <span className="connectPrompt__icon">
                  <MusicNoteIcon />
                </span>
                <div className="connectPrompt__text">
                  <strong>Connect Spotify to search the full catalogue.</strong>
                  <span>Local results still work offline.</span>
                </div>
                <a className="btn btn--soft btn--small" href={accessUrl}>
                  Connect
                </a>
              </div>
            ) : spotifyError ? (
              <p className="searchEmptyLine">{spotifyError}</p>
            ) : query.length < 2 ? (
              <p className="searchEmptyLine">
                Type at least 2 characters to search Spotify.
              </p>
            ) : !searching && spotifyResults.length === 0 ? (
              <p className="searchEmptyLine">
                No Spotify tracks found for "{query}".
              </p>
            ) : (
              <div className="trackList">
                {spotifyResults.map((track, index) => (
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
            )}
          </section>
        </>
      )}
    </div>
  );
}

export default SearchView;
