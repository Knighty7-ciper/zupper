import React, { useEffect, useMemo, useRef, useState } from "react";
import { useStateValue } from "../StateProvider";
import SongRow from "../SongRow";
import TrackRow from "../TrackRow";
import { accessUrl, isSpotifyConfigured, openSpotifyAuth } from "../spotify";
import { formatBytes, formatTime } from "../lib/media";
import {
  CATALOG_GENRES,
  getArtistTracks,
  searchCatalogPage,
} from "../lib/catalog";
import { rankTracks } from "../lib/search";
import { isTrackLiked } from "../lib/tracks";
import MusicNoteIcon from "@material-ui/icons/MusicNote";
import "./Views.css";

const PAGE_SIZE = 20;

function pageItems(page, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }
  const items = [1];
  const start = page <= 2 ? 2 : page - 1;
  const end = Math.min(totalPages - 1, Math.max(page + 1, 4));
  if (start > 2) items.push("start-gap");
  for (let number = start; number <= end; number += 1) items.push(number);
  if (end < totalPages - 1) items.push("end-gap");
  items.push(totalPages);
  return items;
}

function Pager({ page, totalPages, onChange, label }) {
  if (totalPages <= 1) return null;
  const go = (next) => {
    const safe = Math.min(totalPages, Math.max(1, next));
    if (safe !== page) onChange(safe);
  };
  return (
    <nav className="pager" aria-label={label || "Pages"}>
      <button
        type="button"
        className="pager__step"
        onClick={() => go(page - 1)}
        disabled={page <= 1}
        aria-label="Previous page"
      >
        Prev
      </button>
      <div className="pager__pages">
        {pageItems(page, totalPages).map((entry) =>
          typeof entry === "number" ? (
            <button
              key={entry}
              type="button"
              className={`pager__page${entry === page ? " is-active" : ""}`}
              aria-current={entry === page ? "page" : undefined}
              aria-label={`Page ${entry}`}
              onClick={() => go(entry)}
            >
              {entry}
            </button>
          ) : (
            <span key={entry} className="pager__gap" aria-hidden="true">
              …
            </span>
          )
        )}
      </div>
      <button
        type="button"
        className="pager__step"
        onClick={() => go(page + 1)}
        disabled={page >= totalPages}
        aria-label="Next page"
      >
        Next
      </button>
    </nav>
  );
}

function SearchView({
  onPlayLocal,
  onPlaySpotifyTrack,
  onPlayCatalog,
  onDownloadCatalog,
  onToggleLike,
  likedTracks,
  busyIds,
  onNavigate,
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
  const [catalogArtists, setCatalogArtists] = useState([]);
  const [catalogTotal, setCatalogTotal] = useState(0);
  const [catalogMissingArtist, setCatalogMissingArtist] = useState(null);
  const [catalogTotalPages, setCatalogTotalPages] = useState(0);
  const [catalogPage, setCatalogPage] = useState(1);
  const [catalogSearching, setCatalogSearching] = useState(false);
  const [catalogError, setCatalogError] = useState(null);
  const [artistView, setArtistView] = useState(null);
  const [artistPage, setArtistPage] = useState(1);
  const [artistTotal, setArtistTotal] = useState(0);
  const [artistTotalPages, setArtistTotalPages] = useState(0);
  const [retryKey, setRetryKey] = useState(0);

  const query = searchQuery.trim();
  const previousQueryRef = useRef(query);
  const pendingResetRef = useRef(false);

  // A new search starts on page 1 and closes any open artist view.
  useEffect(() => {
    if (previousQueryRef.current === query) return;
    previousQueryRef.current = query;
    pendingResetRef.current = true;
    setCatalogPage(1);
    setArtistPage(1);
    setArtistView(null);
    setCatalogResults([]);
    setCatalogArtists([]);
    setCatalogTotal(0);
    setCatalogMissingArtist(null);
    setCatalogTotalPages(0);
    setArtistTotal(0);
    setArtistTotalPages(0);
    setCatalogError(null);
  }, [query]);

  useEffect(() => {
    if (query.length < 2) {
      pendingResetRef.current = false;
      setCatalogResults([]);
      setCatalogArtists([]);
      setCatalogTotal(0);
      setCatalogMissingArtist(null);
      setCatalogTotalPages(0);
      setCatalogSearching(false);
      setCatalogError(null);
      return undefined;
    }
    // Wait for the reset effect to move us to page 1 after a query change.
    if (pendingResetRef.current) {
      if (artistView || catalogPage !== 1) return undefined;
      pendingResetRef.current = false;
    }

    let cancelled = false;
    setCatalogSearching(true);
    setCatalogError(null);

    const timer = window.setTimeout(
      () => {
        const work = artistView
          ? getArtistTracks(artistView, { page: artistPage, pageSize: PAGE_SIZE }).then(
              (result) => {
                if (cancelled) return;
                setCatalogResults(result.items);
                setArtistTotal(result.total);
                setArtistTotalPages(result.totalPages);
                setCatalogSearching(false);
              }
            )
          : searchCatalogPage(query, {
              page: catalogPage,
              pageSize: PAGE_SIZE,
            }).then((result) => {
              if (cancelled) return;
              setCatalogResults(result.items);
              setCatalogArtists(result.artists || []);
              setCatalogTotal(result.total);
              setCatalogMissingArtist(result.missingArtist || null);
              setCatalogTotalPages(result.totalPages);
              setCatalogSearching(false);
              if (result.page && result.page !== catalogPage) {
                setCatalogPage(result.page);
              }
            });

        work.catch((error) => {
          if (cancelled) return;
          setCatalogResults([]);
          setCatalogMissingArtist(null);
          setCatalogSearching(false);
          setCatalogError(
            error && error.message
              ? error.message
              : "Could not search music right now."
          );
        });
      },
      artistView ? 60 : 420
    );

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, catalogPage, artistView, artistPage, retryKey]);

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
    return rankTracks(localTracks, query, { limit: 12 });
  }, [localTracks, query]);

  const savedCatalogKeys = useMemo(() => {
    const keys = new Set();
    localTracks.forEach((track) => {
      if (track.sourceKey) keys.add(track.sourceKey);
      if (track.catalogId) keys.add(`catalog:${track.catalogId}`);
    });
    return keys;
  }, [localTracks]);

  const scrollToTop = () => {
    const view = document.querySelector(".player__view");
    if (view && view.scrollTo) {
      view.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const browseGenre = (genreQuery) => {
    dispatch({ type: "SET_SEARCH_QUERY", query: genreQuery });
  };

  const openArtist = (artist) => {
    setArtistView(artist);
    setArtistPage(1);
    setArtistTotal(0);
    setArtistTotalPages(0);
    setCatalogResults([]);
    setCatalogError(null);
    scrollToTop();
  };

  const closeArtist = () => {
    setArtistView(null);
    setArtistPage(1);
    setCatalogPage(1);
    scrollToTop();
  };

  const changeCatalogPage = (next) => {
    setCatalogPage(next);
    scrollToTop();
  };

  const changeArtistPage = (next) => {
    setArtistPage(next);
    scrollToTop();
  };

  const songsList = (
    <div className="trackList">
      {catalogResults.map((track, index) => (
        <TrackRow
          key={track.id}
          index={
            ((artistView ? artistPage : catalogPage) - 1) * PAGE_SIZE + index
          }
          track={track}
          isCurrent={playbackSource === "local" && localCurrentId === track.id}
          isPlaying={playing}
          isLiked={isTrackLiked(likedTracks, track)}
          onToggleLike={onToggleLike}
          onDownload={onDownloadCatalog}
          downloaded={savedCatalogKeys.has(track.sourceKey)}
          downloading={Boolean(busyIds && busyIds[track.id])}
          onPlay={() => onPlayCatalog(track, catalogResults)}
          meta={formatTime(track.duration)}
        />
      ))}
    </div>
  );

  return (
    <div className="view searchView">
      <div className="view__head">
        <div>
          <span className="eyebrow">{artistView ? "Artist" : "Search"}</span>
          <h1>{artistView ? artistView.name : query ? "Results" : "Search"}</h1>
        </div>
        {artistView && (
          <button
            type="button"
            className="btn btn--soft btn--small"
            onClick={closeArtist}
          >
            All results
          </button>
        )}
      </div>

      {!query && (
        <>
          <section className="searchSection">
            <div className="section__head">
              <div>
                <span className="eyebrow">Pull a sleeve</span>
                <h2>Scenes, not just genres</h2>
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

          {localTracks.length > 0 && (
            <section className="searchSection">
              <div className="section__head">
                <div>
                  <span className="eyebrow">Library</span>
                  <h2>Recently added</h2>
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
            </section>
          )}
        </>
      )}

      {query && (
        <>
          {localMatches.length > 0 && (
            <section className="searchSection">
              <div className="section__head">
                <div>
                  <span className="eyebrow">Library</span>
                  <h2>In your library</h2>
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

          {artistView ? (
            <section className="searchSection">
              <div className="artistHero">
                <span className="artistHero__art" aria-hidden="true">
                  <span className="artistHero__initial">
                    {artistView.name.slice(0, 1).toUpperCase()}
                  </span>
                  {artistView.avatar && (
                    <img
                      src={artistView.avatar}
                      alt=""
                      loading="lazy"
                      onError={(event) => {
                        event.currentTarget.style.display = "none";
                      }}
                    />
                  )}
                </span>
                <div className="artistHero__text">
                  <span className="artistHero__handle">
                    {artistView.handle
                      ? `@${artistView.handle}`
                      : artistView.name}
                  </span>
                  <span className="artistHero__meta">
                    {catalogSearching && artistTotal === 0
                      ? "Loading…"
                      : `${artistTotal} ${
                          artistTotal === 1 ? "song" : "songs"
                        }`}
                  </span>
                </div>
              </div>

              <div className="section__head">
                <div>
                  <span className="eyebrow">Songs</span>
                  <h2>
                    {catalogSearching && catalogResults.length === 0
                      ? "Searching…"
                      : `${artistTotal} ${
                          artistTotal === 1 ? "song" : "songs"
                        }`}
                  </h2>
                </div>
                {catalogSearching && catalogResults.length > 0 && (
                  <span className="searching">
                    <span className="spinner spinner--small" />
                    Searching…
                  </span>
                )}
              </div>

              {catalogError ? (
                <div className="searchError">
                  <p className="searchEmptyLine">{catalogError}</p>
                  <button
                    type="button"
                    className="btn btn--soft btn--small"
                    onClick={() => setRetryKey((value) => value + 1)}
                  >
                    Try again
                  </button>
                </div>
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
              ) : catalogResults.length === 0 ? (
                <p className="searchEmptyLine">
                  No songs for {artistView.name}.
                </p>
              ) : (
                songsList
              )}

              <Pager
                page={artistPage}
                totalPages={artistTotalPages}
                onChange={changeArtistPage}
                label="Artist song pages"
              />
            </section>
          ) : (
            <>
              {catalogPage === 1 &&
                !catalogError &&
                catalogArtists.length > 0 && (
                  <section className="searchSection">
                    <div className="section__head">
                      <div>
                        <h2>Artists</h2>
                      </div>
                    </div>
                    <div className="artistRow">
                      {catalogArtists.map((artist) => (
                        <button
                          key={artist.id}
                          type="button"
                          className="artistCard"
                          onClick={() => openArtist(artist)}
                          aria-label={`Open artist ${artist.name}`}
                        >
                          <span className="artistCard__art" aria-hidden="true">
                            <span className="artistCard__initial">
                              {artist.name.slice(0, 1).toUpperCase()}
                            </span>
                            {artist.avatar && (
                              <img
                                src={artist.avatar}
                                alt=""
                                loading="lazy"
                                onError={(event) => {
                                  event.currentTarget.style.display = "none";
                                }}
                              />
                            )}
                          </span>
                          <span className="artistCard__name">
                            {artist.name}
                          </span>
                          <span className="artistCard__meta">
                            Artist · {artist.trackCount}{" "}
                            {artist.trackCount === 1 ? "song" : "songs"}
                          </span>
                        </button>
                      ))}
                    </div>
                  </section>
                )}

              <section className="searchSection searchSection--songs">
                <div className="section__head">
                  <div>
                    <span className="eyebrow">Songs</span>
                    <h2>
                      {catalogSearching && catalogResults.length === 0
                        ? "Searching…"
                        : `${catalogTotal} ${
                            catalogTotal === 1 ? "song" : "songs"
                          }`}
                    </h2>
                  </div>
                  {catalogSearching && catalogResults.length > 0 ? (
                    <span className="searching">
                      <span className="spinner spinner--small" />
                      Searching…
                    </span>
                  ) : catalogTotalPages > 1 ? (
                    <span className="searchPageLabel">
                      Page {catalogPage} of {catalogTotalPages}
                    </span>
                  ) : null}
                </div>

                {catalogError ? (
                  <div className="searchError">
                    <p className="searchEmptyLine">{catalogError}</p>
                    <button
                      type="button"
                      className="btn btn--soft btn--small"
                      onClick={() => setRetryKey((value) => value + 1)}
                    >
                      Try again
                    </button>
                  </div>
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
                ) : catalogResults.length === 0 ? (
                  <div className="searchNote">
                    <p className="searchEmptyLine">
                      {catalogMissingArtist
                        ? `No full songs match “${catalogMissingArtist}” in the open catalogs.`
                        : `No full songs found for “${query}” in the open catalogs.`}
                    </p>
                    <p className="searchNote__hint">
                      {catalogArtists.length > 0
                        ? "Tap an artist above to open their songs."
                        : "Open catalogs only carry music that artists and labels allow. Connect Spotify in Settings, or add local files, to play major-label songs."}
                    </p>
                  </div>
                ) : (
                  songsList
                )}

                <Pager
                  page={catalogPage}
                  totalPages={catalogTotalPages}
                  onChange={changeCatalogPage}
                  label="Search result pages"
                />
              </section>
            </>
          )}

          {isSpotifyConfigured() && (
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
          )}
        </>
      )}
    </div>
  );
}

export default SearchView;
