import React, { useEffect, useMemo, useState } from "react";
import CoverArt from "./components/CoverArt";
import LogoMark from "./components/LogoMark";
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
import CloudDownloadIcon from "@material-ui/icons/CloudDownload";
import CheckCircleIcon from "@material-ui/icons/CheckCircle";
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
      discover_weekly,
      token,
      localTracks,
      localCurrentId,
      playing,
      playbackSource,
      item,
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

  const spotifyTracks = ((discover_weekly &&
    discover_weekly.tracks &&
    discover_weekly.tracks.items) ||
    [])
    .map((entry) => entry && entry.track)
    .filter(Boolean);
  const hasDiscover = Boolean(token && discover_weekly);
  const recent = localTracks.slice(0, 5);
  const totalSize = localTracks.reduce(
    (sum, track) => sum + (track.size || 0),
    0
  );
  const greeting = greetingForNow();

  const savedKeys = useMemo(() => {
    const keys = new Set();
    localTracks.forEach((track) => {
      if (track.sourceKey) keys.add(track.sourceKey);
      if (track.catalogId) keys.add(`catalog:${track.catalogId}`);
    });
    return keys;
  }, [localTracks]);

  const collageTracks = catalogTracks.slice(0, 3);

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
        <section className="homeHero">
          <div className="homeHero__content">
            <span className="eyebrow">{greeting}</span>
            <h1>
              Every song, full length. <span>Made for your world.</span>
            </h1>
            <p>
              Stream full songs from Audius and independent artists on the
              Internet Archive. Download the ones you love to your Downloads
              folder and keep listening without internet.
            </p>
            <div className="homeHero__actions">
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
            <div className="homeHero__stats">
              <span>
                <strong>{localTracks.length}</strong>
                saved songs
              </span>
              <span>
                <strong>{formatBytes(totalSize)}</strong>
                on this device
              </span>
              <span>
                <strong>Full length</strong>
                songs only, no clips
              </span>
            </div>
          </div>
          <div className="homeHero__art" aria-hidden="true">
            {collageTracks.length ? (
              <div className="homeHero__collage">
                {collageTracks.map((track, index) => (
                  <div
                    className={`homeHero__card homeHero__card--${index}`}
                    key={track.id}
                  >
                    <CoverArt
                      src={track.artwork}
                      alt=""
                      seed={track.id}
                      lazy={false}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="homeHero__logo">
                <LogoMark />
              </div>
            )}
          </div>
        </section>
      )}

      {(catalogLoading || catalogTracks.length > 0) && (
        <section className="section">
          <div className="section__head">
            <div>
              <span className="eyebrow">Fresh picks</span>
              <h2>Trending right now</h2>
              <p className="section__note">
                Tap a song to stream it in full. Use the download icon to keep
                it offline in Downloads/Zupper Music.
              </p>
            </div>
            <button
              type="button"
              className="textBtn"
              onClick={() => onNavigate("search")}
            >
              Search all
              <ArrowForwardIcon />
            </button>
          </div>

          {catalogLoading ? (
            <div className="shelfRow" aria-hidden="true">
              {[0, 1, 2, 3, 4, 5].map((item) => (
                <div className="shelfCard shelfCard--skeleton" key={item}>
                  <span className="shelfCard__artSkeleton" />
                  <span className="shelfCard__line" />
                  <span className="shelfCard__line shelfCard__line--short" />
                </div>
              ))}
            </div>
          ) : (
            <div className="shelfRow">
              {catalogTracks.map((track, index) => {
                const id = track.id;
                const downloading = Boolean(busyIds && busyIds[id]);
                const liked = isTrackLiked(likedTracks, track);
                const saved = savedKeys.has(track.sourceKey);
                return (
                  <div className="shelfCard" key={id}>
                    <button
                      type="button"
                      className="shelfCard__main"
                      onClick={() => onPlayCatalog(track, catalogTracks)}
                      title={`Play ${track.title}`}
                    >
                      <span className="shelfCard__artWrap">
                        <CoverArt
                          className="shelfCard__art"
                          src={track.artwork}
                          alt=""
                          seed={track.id}
                          lazy={index > 4}
                        />
                        <span className="shelfCard__play" aria-hidden="true">
                          <PlayArrowIcon />
                        </span>
                        {saved && (
                          <span className="shelfCard__saved">Downloaded</span>
                        )}
                      </span>
                      <span className="shelfCard__title">{track.title}</span>
                      <span className="shelfCard__artist">{track.artist}</span>
                    </button>
                    {(onToggleLike || onDownloadCatalog) && (
                      <div
                        className={`shelfCard__actions${
                          liked || saved ? " is-visible" : ""
                        }`}
                      >
                        {onToggleLike && (
                          <button
                            type="button"
                            className={`shelfCard__action shelfCard__like${
                              liked ? " is-liked" : ""
                            }`}
                            onClick={() => onToggleLike(track)}
                            aria-label={
                              liked
                                ? `Remove ${track.title} from Favourite songs`
                                : `Add ${track.title} to Favourite songs`
                            }
                            aria-pressed={liked}
                            title={
                              liked
                                ? "Remove from Favourite songs"
                                : "Add to Favourite songs"
                            }
                          >
                            {liked ? <FavoriteIcon /> : <FavoriteBorderIcon />}
                          </button>
                        )}
                        {onDownloadCatalog && !track.preview && (
                          <button
                            type="button"
                            className={`shelfCard__action shelfCard__download${
                              saved ? " is-saved" : ""
                            }`}
                            onClick={() => {
                              if (!saved && !downloading) {
                                onDownloadCatalog(track);
                              }
                            }}
                            disabled={saved || downloading}
                            aria-label={
                              saved
                                ? `${track.title} is downloaded`
                                : `Download ${track.title} for offline listening`
                            }
                            aria-pressed={saved}
                            title={
                              saved
                                ? "Downloaded to Downloads/Zupper Music"
                                : downloading
                                ? "Downloading…"
                                : "Download in high quality for offline listening"
                            }
                          >
                            {downloading ? (
                              <span className="spinner spinner--small" />
                            ) : saved ? (
                              <CheckCircleIcon />
                            ) : (
                              <CloudDownloadIcon />
                            )}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {(worldLoading || worldTracks.length > 0) && (
        <section className="section">
          <div className="section__head">
            <div>
              <span className="eyebrow">Across the world</span>
              <h2>Sounds beyond borders</h2>
              <p className="section__note">
                Full songs from independent artists and open labels on the
                Internet Archive and Audius.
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
            <div className="shelfRow" aria-hidden="true">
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
                      {track.providerTag || "Full song"}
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
            <span className="eyebrow">Browse</span>
            <h2>Explore by sound</h2>
            <p className="section__note">
              Afrobeats, amapiano, Latin, K-pop, Bollywood, jazz and more. Pick
              a mood and discover full songs.
            </p>
          </div>
        </div>
        <div className="genreGrid">
          {CATALOG_GENRES.map((genre) => (
            <button
              key={genre.name}
              type="button"
              className={`genreTile genreTile--${genre.tone}`}
              onClick={() => browseGenre(genre.query)}
            >
              <span className="genreTile__name">{genre.name}</span>
              <span className="genreTile__art" aria-hidden="true">
                <MusicNoteIcon />
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section__head">
          <div>
            <span className="eyebrow">On this device</span>
            <h2>
              {recent.length ? "Recently added" : "Start your collection"}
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
          <div className="starterGrid">
            <article className="starterCard starterCard--feature">
              <span className="starterCard__icon">
                <SearchIcon />
              </span>
              <h3>Find any song</h3>
              <p>
                Search full songs from Audius and the Internet Archive. Tap the
                download icon to save a song to Downloads/Zupper Music for
                offline listening.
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
        )}
      </section>
    </div>
  );
}

export default Body;
