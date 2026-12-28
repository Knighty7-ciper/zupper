import React, { useEffect, useMemo, useState } from "react";
import { useStateValue } from "../StateProvider";
import SongRow from "../SongRow";
import TrackRow from "../TrackRow";
import { accessUrl, openSpotifyAuth } from "../spotify";
import { formatBytes, formatTime } from "../lib/media";
import {
  CATALOG_GENRES,
  searchCatalog,
} from "../lib/catalog";
import { isTrackLiked } from "../lib/tracks";
import AddIcon from "@material-ui/icons/Add";
import MusicNoteIcon from "@material-ui/icons/MusicNote";
import "./Views.css";

function SearchView({
  onPlayLocal,
  onPlaySpotifyTrack,
  onPlayCatalog,
  onDownloadCatalog,
  onToggleLike,
  likedTracks,
  busyIds,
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
    dispatch,
  ] = useStateValue();

  const [spotifyResults, setSpotifyResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [spotifyError, setSpotifyError] = useState(null);
  const [catalogResults, setCatalogResults] = useState([]);
  const [catalogSearching, setCatalogSearching] = useState(false);
  const [catalogError, setCatalogError] = useState(null);
  const [sourceFilter, setSourceFilter] = useState("all");

  const query = searchQuery.trim();
  const normalizedQuery = query.toLowerCase();

  useEffect(() => {
    setSourceFilter("all");
  }, [query]);

  useEffect(() => {
    if (query.length < 2) {
      setCatalogResults([]);
      setCatalogSearching(false);
      setCatalogError(null);
      return undefined;
    }

    let cancelled = false;
    setCatalogSearching(true);
    setCatalogError(null);

    const timer = window.setTimeout(() => {
      searchCatalog(query, { limit: 80 })
        .then((tracks) => {
          if (cancelled) return;
          setCatalogResults(tracks);
          setCatalogSearching(false);
        })
        .catch((error) => {
          if (cancelled) return;
          setCatalogResults([]);
          setCatalogSearching(false);
          setCatalogError(
            error && error.message
              ? error.message
              : "Could not search music right now."
          );
        });
    }, 380);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query]);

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
        .then(() => spotify.searchTracks(query, { limit: 12 }))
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

  const localMatches = useMemo(() => {
    if (!query) return localTracks.slice(0, 8);
    return localTracks.filter((track) =>
      [track.title, track.artist, track.album, track.fileName].some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(normalizedQuery)
      )
    );
  }, [localTracks, normalizedQuery, query]);

  const providerOptions = useMemo(() => {
    const counts = {};
    const order = [];
    catalogResults.forEach((track) => {
      const key = track.provider || "other";
      if (!counts[key]) {
        counts[key] = {
          key,
          label: track.providerLabel || "Other",
          count: 0,
        };
        order.push(key);
      }
      counts[key].count += 1;
    });
    return order.map((key) => counts[key]);
  }, [catalogResults]);

  const visibleCatalogResults = useMemo(() => {
    if (sourceFilter === "all") return catalogResults;
    return catalogResults.filter(
      (track) => (track.provider || "other") === sourceFilter
    );
  }, [catalogResults, sourceFilter]);

  const savedCatalogKeys = useMemo(() => {
    const keys = new Set();
    localTracks.forEach((track) => {
      if (track.sourceKey) keys.add(track.sourceKey);
      if (track.catalogId) keys.add(`catalog:${track.catalogId}`);
    });
    return keys;
  }, [localTracks]);

  const browseGenre = (genreQuery) => {
    dispatch({ type: "SET_SEARCH_QUERY", query: genreQuery });
  };

  return (
    <div className="view searchView">
      <div className="view__head">
        <div>
          <span className="eyebrow">Search</span>
          <h1>
            {query ? `Results for “${query}”` : "Find your next favourite song"}
          </h1>
          <p>
            {query
              ? "Press play to stream, or press the download icon to keep a song offline in Downloads/Zupper Music."
              : "Search Audius and independent artists on the Internet Archive. Play online, or download songs to your Downloads folder for offline listening."}
          </p>
        </div>
      </div>

      {!query && (
        <>
          <section className="searchSection">
            <div className="section__head">
              <div>
                <span className="eyebrow">Pull a sleeve</span>
                <h2>Scenes, not just genres</h2>
                <p className="section__note">
                  Sixteen sounds, from Afrobeats to Amapiano and Lo-Fi. Pick a
                  sleeve to start listening.
                </p>
              </div>
            </div>
            <div className="genreGrid">
              {CATALOG_GENRES.map((genre, index) => (
                <button
                  key={genre.name}
                  type="button"
                  className={`genreTile genreTile--${genre.tone}`}
                  onClick={() => browseGenre(genre.query)}
                  title={`Browse ${genre.name}`}
                >
                  <span className="genreTile__index">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="genreTile__disc" aria-hidden="true" />
                  <span className="genreTile__label">
                    <span className="genreTile__name">{genre.name}</span>
                    <span className="genreTile__meta">{genre.meta}</span>
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section className="searchSection">
            <div className="section__head">
              <div>
                <span className="eyebrow">On this device</span>
                <h2>
                  {localTracks.length
                    ? "Recently added"
                    : "Save your first song"}
                </h2>
              </div>
              {localTracks.length > 0 && (
                <button
                  type="button"
                  className="textBtn"
                  onClick={() => onNavigate("library", "all")}
                >
                  View library
                </button>
              )}
            </div>

            {localTracks.length ? (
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
                    isLiked={isTrackLiked(likedTracks, track)}
                    onToggleLike={onToggleLike}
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
              <div className="searchEmptyCard">
                <span className="searchEmptyCard__icon">
                  <MusicNoteIcon />
                </span>
                <div className="searchEmptyCard__text">
                  <strong>Your offline library is empty</strong>
                  <span>
                    Search above and press the download icon on a
                    song, or add music from this device.
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn--ghost btn--small"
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
              </div>
            )}
          </section>
        </>
      )}

      {query && (
        <>
          {localMatches.length > 0 && (
            <section className="searchSection">
              <div className="section__head">
                <div>
                  <span className="eyebrow">On this device</span>
                  <h2>
                    {localMatches.length} saved{" "}
                    {localMatches.length === 1 ? "match" : "matches"}
                  </h2>
                </div>
              </div>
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
                    isLiked={isTrackLiked(likedTracks, track)}
                    onToggleLike={onToggleLike}
                    onPlay={() => onPlayLocal(track, localMatches)}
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

          <section className="searchSection">
            <div className="section__head">
              <div>
                <span className="eyebrow">All sources</span>
                <h2>
                  {catalogSearching
                    ? "Searching Audius and the Internet Archive…"
                    : `${visibleCatalogResults.length} ${
                        visibleCatalogResults.length === 1 ? "song" : "songs"
                      } found`}
                </h2>
              </div>
              {catalogSearching && (
                <span className="searching">
                  <span className="spinner spinner--small" />
                  Searching…
                </span>
              )}
            </div>

            {!catalogSearching && providerOptions.length > 0 && (
              <div className="sourceChips" role="group" aria-label="Filter by source">
                <button
                  type="button"
                  className={`sourceChip${
                    sourceFilter === "all" ? " is-active" : ""
                  }`}
                  onClick={() => setSourceFilter("all")}
                  aria-pressed={sourceFilter === "all"}
                >
                  All sources
                  <span>{catalogResults.length}</span>
                </button>
                {providerOptions.map((option) => (
                  <button
                    type="button"
                    key={option.key}
                    className={`sourceChip${
                      sourceFilter === option.key ? " is-active" : ""
                    }`}
                    onClick={() => setSourceFilter(option.key)}
                    aria-pressed={sourceFilter === option.key}
                  >
                    {option.label}
                    <span>{option.count}</span>
                  </button>
                ))}
              </div>
            )}

            {catalogError ? (
              <p className="searchEmptyLine">{catalogError}</p>
            ) : catalogSearching && catalogResults.length === 0 ? (
              <div className="catalogSkeleton" aria-hidden="true">
                {[0, 1, 2, 3].map((row) => (
                  <div className="catalogSkeleton__row" key={row}>
                    <span className="catalogSkeleton__art" />
                    <span className="catalogSkeleton__lines">
                      <span />
                      <span />
                    </span>
                  </div>
                ))}
              </div>
            ) : visibleCatalogResults.length === 0 ? (
              <p className="searchEmptyLine">
                {catalogResults.length
                  ? "This source has no songs for this search. Choose All sources to see every result."
                  : `No songs found for “${query}”. Try fewer words, another spelling, a different artist, or a broader genre.`}
              </p>
            ) : (
              <div className="trackList">
                {visibleCatalogResults.map((track, index) => (
                  <TrackRow
                    key={track.id}
                    index={index}
                    track={track}
                    isCurrent={
                      playbackSource === "local" && localCurrentId === track.id
                    }
                    isPlaying={playing}
                    isLiked={isTrackLiked(likedTracks, track)}
                    onToggleLike={onToggleLike}
                    onDownload={onDownloadCatalog}
                    downloaded={savedCatalogKeys.has(track.sourceKey)}
                    downloading={Boolean(busyIds && busyIds[track.id])}
                    onPlay={() => onPlayCatalog(track, visibleCatalogResults)}
                    meta={formatTime(track.duration)}
                  />
                ))}
              </div>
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
                  <strong>Connect Spotify to search your playlists.</strong>
                  <span>Zupper Music and local results work without Spotify.</span>
                </div>
                <a
                  className="btn btn--soft btn--small"
                  href={accessUrl || "#"}
                  onClick={(event) => {
                    event.preventDefault();
                    openSpotifyAuth();
                  }}
                >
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
                No Spotify tracks found for “{query}”.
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
                    isLiked={isTrackLiked(likedTracks, track)}
                    onToggleLike={onToggleLike}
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
