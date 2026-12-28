import React, { useEffect, useState } from "react";
import CoverArt from "./components/CoverArt";
import SongRow from "./SongRow";
import TrackRow from "./TrackRow";
import { useStateValue } from "./StateProvider";
import { accessUrl, openSpotifyAuth } from "./spotify";
import { formatBytes, formatTime } from "./lib/media";
import { CATALOG_GENRES, getHomeCatalog, searchCatalog } from "./lib/catalog";
import { isTrackLiked } from "./lib/tracks";
import PlayArrowIcon from "@material-ui/icons/PlayArrow";
import AddIcon from "@material-ui/icons/Add";
import ArrowForwardIcon from "@material-ui/icons/ArrowForward";
import FolderOpenIcon from "@material-ui/icons/FolderOpen";
import MusicNoteIcon from "@material-ui/icons/MusicNote";
import FavoriteIcon from "@material-ui/icons/Favorite";
import FavoriteBorderIcon from "@material-ui/icons/FavoriteBorder";
import SearchIcon from "@material-ui/icons/Search";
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
  onPlayCatalog,
  onPlayTrack,
  onToggleLike,
  likedTracks,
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
      recentTracks,
    },
    dispatch,
  ] = useStateValue();

  const [catalogTracks, setCatalogTracks] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [worldTracks, setWorldTracks] = useState([]);
  const [worldLoading, setWorldLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    getHomeCatalog()
      .then((tracks) => {
        if (cancelled) return;
        setCatalogTracks(tracks || []);
        setCatalogLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setCatalogTracks([]);
        setCatalogLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    searchCatalog("afrobeat", { limit: 12 })
      .then((tracks) => {
        if (cancelled) return;
        setWorldTracks(tracks || []);
        setWorldLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setWorldTracks([]);
        setWorldLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const browseGenre = (genreQuery) => {
    dispatch({ type: "SET_SEARCH_QUERY", query: genreQuery });
    dispatch({ type: "SET_VIEW", view: "search" });
  };

  const spotifyTracks = (
    (discover_weekly &&
      discover_weekly.tracks &&
      discover_weekly.tracks.items) ||
    []
  )
    .map((entry) => entry && entry.track)
    .filter(Boolean);
  const hasDiscover = Boolean(token && discover_weekly);
  const recentLocal = localTracks.slice(0, 4);
  const greeting = greetingForNow();

  const featured = catalogTracks[0] || null;
  const quickPicks = catalogTracks.slice(1, 9);
  const featuredLiked = featured ? isTrackLiked(likedTracks, featured) : false;
  const recentShelf = (recentTracks || []).slice(0, 12);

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
              <span className="eyebrow">Made for you</span>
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
                  isLiked={isTrackLiked(likedTracks, track)}
                  onToggleLike={onToggleLike}
                />
              ))}
            </div>
          ) : (
            <p className="inlineNotice">
              Spotify did not return songs for this playlist yet. Refresh in a
              moment, or keep listening below.
            </p>
          )}
        </section>
      ) : (
        <section className="featured" aria-label="Featured song">
          {catalogLoading ? (
            <div className="featured__loading" aria-hidden="true">
              <div className="featured__copy">
                <span className="featured__skeleton featured__skeleton--eyebrow" />
                <span className="featured__skeleton featured__skeleton--title" />
                <span className="featured__skeleton featured__skeleton--sub" />
                <span className="featured__skeleton featured__skeleton--btn" />
              </div>
              <div className="featured__sleeve">
                <div className="featured__artWrap featured__artWrap--skeleton" />
              </div>
            </div>
          ) : featured ? (
            <>
              <div className="featured__copy">
                <span className="eyebrow featured__eyebrow">
                  {greeting} · Featured track
                </span>
                <h1>{featured.title}</h1>
                <p className="featured__artist">{featured.artist}</p>
                <div className="featured__tags">
                  <span>{formatTime(featured.duration)}</span>
                  {featured.genre && <span>{featured.genre}</span>}
                  <span>{featured.providerLabel || "Audius"}</span>
                </div>
                <div className="featured__actions">
                  <button
                    type="button"
                    className="btn btn--primary featured__play"
                    onClick={() => onPlayCatalog(featured, catalogTracks)}
                  >
                    <PlayArrowIcon />
                    Play now
                  </button>
                  {onToggleLike && (
                    <button
                      type="button"
                      className={`featured__like${
                        featuredLiked ? " is-liked" : ""
                      }`}
                      onClick={() => onToggleLike(featured)}
                      aria-label={
                        featuredLiked
                          ? "Remove from Favourite songs"
                          : "Add to Favourite songs"
                      }
                      aria-pressed={featuredLiked}
                      title={
                        featuredLiked
                          ? "In your Favourite songs"
                          : "Add to Favourite songs"
                      }
                    >
                      {featuredLiked ? (
                        <FavoriteIcon />
                      ) : (
                        <FavoriteBorderIcon />
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={() => onNavigate("search")}
                  >
                    <SearchIcon />
                    Browse catalog
                  </button>
                </div>
                <p className="featured__footnote">
                  No account needed. Tap the download icon on any track to
                  keep it on this device.
                </p>
              </div>
              <div className="featured__sleeve">
                <span className="featured__vinyl" aria-hidden="true" />
                <div className="featured__artWrap">
                  <CoverArt
                    className="featured__art"
                    src={featured.artwork}
                    alt=""
                    seed={featured.id}
                    lazy={false}
                  />
                </div>
                <span className="featured__badge">Featured</span>
              </div>
            </>
          ) : (
            <div className="featured__copy featured__fallback">
              <span className="eyebrow featured__eyebrow">
                {greeting} · Zupper
              </span>
              <h1>Music, minus the noise.</h1>
              <p className="featured__artist">
                Audius and the Internet Archive, in one quiet player. No ads.
                No account.
              </p>
              <div className="featured__actions">
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => onNavigate("search")}
                >
                  <SearchIcon />
                  Find music
                </button>
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={onImportLocal}
                  disabled={importing}
                >
                  <AddIcon />
                  Add local files
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      <div className="ticker" aria-hidden="true">
        <div className="ticker__track">
          {[0, 1].map((group) => (
            <span className="ticker__group" key={group}>
              <span>Audius + Internet Archive</span>
              <i>✦</i>
              <span>Independent artists</span>
              <i>✦</i>
              <span>No ads · no account</span>
              <i>✦</i>
              <span>Save songs for offline</span>
              <i>✦</i>
              <span>Playlists · sleep timer</span>
              <i>✦</i>
              <span>Local files welcome</span>
              <i>✦</i>
            </span>
          ))}
        </div>
      </div>

      {(catalogLoading || quickPicks.length > 0) && (
        <section className="section">
          <div className="section__head">
            <div>
              <span className="eyebrow">The index</span>
              <h2>Quick picks</h2>
              <p className="section__note">
                Eight picks from Audius and the Internet Archive. One tap starts
                the track.
              </p>
            </div>
            <button
              type="button"
              className="textBtn"
              onClick={() => onNavigate("search")}
            >
              Explore all
              <ArrowForwardIcon />
            </button>
          </div>
          {catalogLoading ? (
            <div className="quickGrid" aria-hidden="true">
              {[0, 1, 2, 3, 4, 5, 6, 7].map((item) => (
                <div className="quickCard quickCard--skeleton" key={item}>
                  <span className="quickCard__art quickCard__art--skeleton" />
                  <span className="quickCard__text">
                    <span className="shelfCard__line" />
                    <span className="shelfCard__line shelfCard__line--short" />
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="quickGrid">
              {quickPicks.map((track, index) => (
                <button
                  type="button"
                  className="quickCard"
                  key={track.id}
                  onClick={() => onPlayCatalog(track, catalogTracks)}
                  title={`Play ${track.title}`}
                >
                  <span className="quickCard__index">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <CoverArt
                    className="quickCard__art"
                    src={track.artwork}
                    alt=""
                    seed={track.id}
                  />
                  <span className="quickCard__text">
                    <strong>{track.title}</strong>
                    <span>{track.artist}</span>
                  </span>
                  <span className="quickCard__meta">
                    {formatTime(track.duration)}
                  </span>
                  <span className="quickCard__play" aria-hidden="true">
                    <PlayArrowIcon />
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {recentShelf.length > 0 && (
        <section className="section">
          <div className="section__head">
            <div>
              <span className="eyebrow">For you</span>
              <h2>Recently played</h2>
              <p className="section__note">Pick up where you left off.</p>
            </div>
          </div>
          <div className="worldRow">
            {recentShelf.map((track, index) => (
              <button
                type="button"
                className="worldCard"
                key={`${track.id}-recent-${index}`}
                onClick={() => {
                  if (onPlayTrack) onPlayTrack(track);
                  else if (track.source === "catalog" || track.catalogId) {
                    onPlayCatalog(track, recentShelf);
                  } else {
                    onPlayLocal(track, localTracks);
                  }
                }}
                title={`Play ${track.title}`}
              >
                <span className="worldCard__artWrap">
                  <CoverArt
                    className="worldCard__art"
                    src={track.artwork}
                    alt=""
                    seed={track.id}
                    lazy={index > 4}
                  />
                  <span className="worldCard__play" aria-hidden="true">
                    <PlayArrowIcon />
                  </span>
                  <span className="worldCard__source">
                    {track.providerTag ||
                      (track.source === "local" ? "Local" : "Saved")}
                  </span>
                </span>
                <span className="worldCard__title">{track.title}</span>
                <span className="worldCard__artist">{track.artist}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {(worldLoading || worldTracks.length > 0) && (
        <section className="section">
          <div className="section__head">
            <div>
              <span className="eyebrow">Across the world</span>
              <h2>Sounds beyond borders</h2>
              <p className="section__note">
                Independent artists and open-label releases from Audius and the
                Internet Archive.
              </p>
            </div>
            <button
              type="button"
              className="textBtn"
              onClick={() => onNavigate("search")}
            >
              Explore all
              <ArrowForwardIcon />
            </button>
          </div>
          {worldLoading ? (
            <div className="worldRow" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((item) => (
                <div className="worldCard worldCard--skeleton" key={item}>
                  <span className="shelfCard__artSkeleton" />
                  <span className="shelfCard__line" />
                  <span className="shelfCard__line shelfCard__line--short" />
                </div>
              ))}
            </div>
          ) : (
            <div className="worldRow">
              {worldTracks.map((track, index) => (
                <button
                  type="button"
                  className="worldCard"
                  key={track.id}
                  onClick={() => onPlayCatalog(track, worldTracks)}
                  title={`Play ${track.title}`}
                >
                  <span className="worldCard__artWrap">
                    <CoverArt
                      className="worldCard__art"
                      src={track.artwork}
                      alt=""
                      seed={track.id}
                      lazy={index > 4}
                    />
                    <span className="worldCard__play" aria-hidden="true">
                      <PlayArrowIcon />
                    </span>
                    <span className="worldCard__source">
                      {track.providerTag || "Open catalog"}
                    </span>
                  </span>
                  <span className="worldCard__title">{track.title}</span>
                  <span className="worldCard__artist">{track.artist}</span>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      <section className="section">
        <div className="section__head">
          <div>
            <span className="eyebrow">Pull a sleeve</span>
            <h2>Scenes, not just genres</h2>
            <p className="section__note">
              Sixteen sounds, from Lagos and Johannesburg to Seoul, Cairo and
              Kingston. Pick a scene and press play.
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

      {recentLocal.length > 0 && (
        <section className="section">
          <div className="section__head">
            <div>
              <span className="eyebrow">On this device</span>
              <h2>Recently added</h2>
            </div>
            <button
              type="button"
              className="textBtn"
              onClick={() => onNavigate("library", "all")}
            >
              View all
              <ArrowForwardIcon />
            </button>
          </div>
          <div className="trackList">
            {recentLocal.map((track, index) => (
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

      {localTracks.length === 0 && (
        <section className="section">
          <div className="section__head">
            <div>
              <span className="eyebrow">Getting started</span>
              <h2>Make Zupper yours</h2>
            </div>
          </div>
          <div className="starterGrid">
            <article className="starterCard starterCard--feature">
              <span className="starterCard__icon">
                <SearchIcon />
              </span>
              <h3>Find something new</h3>
              <p>
                Search Audius and the Internet Archive. Tap the download icon to
                save a song to Downloads/Zupper Music for offline listening.
              </p>
              <button
                type="button"
                className="btn btn--primary btn--small"
                onClick={() => onNavigate("search")}
              >
                <SearchIcon />
                Start searching
              </button>
            </article>

            <article className="starterCard">
              <span className="starterCard__icon starterCard__icon--soft">
                <FolderOpenIcon />
              </span>
              <h3>Bring your own music</h3>
              <p>
                Add MP3, WAV, OGG, M4A, FLAC, AAC or OPUS files from this
                device. They join your downloads in one offline list.
              </p>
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
                    Choose files
                  </>
                )}
              </button>
            </article>

            {!token && (
              <article className="starterCard">
                <span className="starterCard__icon starterCard__icon--mint">
                  <MusicNoteIcon />
                </span>
                <h3>Keep your Spotify</h3>
                <p>
                  Connect Spotify for your playlists, Discover Weekly and remote
                  playback whenever you want them.
                </p>
                <a
                  className="btn btn--ghost btn--small"
                  href={accessUrl || "#"}
                  onClick={(event) => {
                    event.preventDefault();
                    openSpotifyAuth();
                  }}
                >
                  Connect Spotify
                </a>
              </article>
            )}
          </div>
        </section>
      )}

    </div>
  );
}

export default Body;
