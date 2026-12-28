import React, { useMemo } from "react";
import { useStateValue } from "../StateProvider";
import TrackRow from "../TrackRow";
import CoverArt from "../components/CoverArt";
import LogoMark from "../components/LogoMark";
import { formatTime } from "../lib/media";
import { isTrackLiked } from "../lib/tracks";
import PlayArrowIcon from "@material-ui/icons/PlayArrow";
import ShuffleIcon from "@material-ui/icons/Shuffle";
import AddIcon from "@material-ui/icons/Add";
import DeleteOutlineIcon from "@material-ui/icons/DeleteOutline";
import QueueMusicIcon from "@material-ui/icons/QueueMusic";
import SearchIcon from "@material-ui/icons/Search";
import "./Views.css";

function PlaylistView({
  onPlayQueued,
  onToggleLike,
  onNavigate,
  onDownloadCatalog,
  busyIds,
  likedTracks,
}) {
  const [
    {
      userPlaylists,
      activePlaylistId,
      localTracks,
      localCurrentId,
      playing,
      playbackSource,
    },
    dispatch,
  ] = useStateValue();

  const playlist = (userPlaylists || []).find(
    (item) => item.id === activePlaylistId
  );

  const savedKeys = useMemo(() => {
    const keys = new Set();
    localTracks.forEach((track) => {
      if (track.sourceKey) keys.add(track.sourceKey);
      if (track.catalogId) keys.add(track.catalogId);
      if (track.id) keys.add(track.id);
    });
    return keys;
  }, [localTracks]);

  if (!playlist) {
    return (
      <div className="view playlistView">
        <div className="emptyState">
          <span className="emptyState__icon">
            <QueueMusicIcon />
          </span>
          <h3>Playlist not found</h3>
          <p>It may have been deleted. Open Your Library to see your playlists.</p>
          <button
            type="button"
            className="btn btn--primary btn--small"
            onClick={() => onNavigate("library", "all")}
          >
            Open Your Library
          </button>
        </div>
      </div>
    );
  }

  const tracks = playlist.tracks || [];
  const totalDuration = tracks.reduce(
    (sum, track) => sum + (Number(track.duration) || 0),
    0
  );
  const covers = tracks
    .filter((track) => track.artwork)
    .slice(0, 4)
    .map((track) => track.artwork);

  const playAll = () => {
    if (tracks.length) onPlayQueued(tracks[0], tracks, 0);
  };

  const shufflePlay = () => {
    if (!tracks.length) return;
    const index = Math.floor(Math.random() * tracks.length);
    onPlayQueued(tracks[index], tracks, index);
  };

  const removeTrack = (track) => {
    dispatch({
      type: "REMOVE_TRACK_FROM_PLAYLIST",
      playlistId: playlist.id,
      track,
    });
  };

  const deletePlaylist = () => {
    const ok =
      typeof window === "undefined" ||
      window.confirm(`Delete the playlist "${playlist.name}"?`);
    if (!ok) return;
    dispatch({ type: "DELETE_USER_PLAYLIST", id: playlist.id });
    onNavigate("library", "all");
  };

  return (
    <div className="view playlistView">
      <section className="playlistHero">
        <div className="playlistHero__art" aria-hidden="true">
          {covers.length >= 4 ? (
            <div className="playlistHero__mosaic">
              {covers.slice(0, 4).map((art, index) => (
                <CoverArt
                  key={`${art}-${index}`}
                  className="playlistHero__mosaicArt"
                  src={art}
                  alt=""
                  seed={playlist.id}
                  lazy={false}
                />
              ))}
            </div>
          ) : covers.length ? (
            <CoverArt
              className="playlistHero__singleArt"
              src={covers[0]}
              alt=""
              seed={playlist.id}
              lazy={false}
            />
          ) : (
            <LogoMark />
          )}
        </div>
        <div className="playlistHero__text">
          <span className="eyebrow">Playlist · made by you</span>
          <h1>{playlist.name}</h1>
          <p>
            {tracks.length} {tracks.length === 1 ? "song" : "songs"}
            {totalDuration > 0 ? ` · ${formatTime(totalDuration)}` : ""}
          </p>
          <div className="playlistHero__actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={playAll}
              disabled={!tracks.length}
            >
              <PlayArrowIcon />
              Play all
            </button>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={shufflePlay}
              disabled={!tracks.length}
            >
              <ShuffleIcon />
              Shuffle
            </button>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => onNavigate("search")}
            >
              <AddIcon />
              Add songs
            </button>
            <button
              type="button"
              className="btn btn--ghost playlistHero__delete"
              onClick={deletePlaylist}
              aria-label={`Delete playlist ${playlist.name}`}
              title="Delete playlist"
            >
              <DeleteOutlineIcon />
            </button>
          </div>
        </div>
      </section>

      {tracks.length ? (
        <div className="trackList playlistView__list">
          {tracks.map((track, index) => {
            const saved =
              savedKeys.has(track.id) ||
              (track.sourceKey && savedKeys.has(track.sourceKey)) ||
              (track.catalogId && savedKeys.has(track.catalogId));
            const isStreamable =
              track.source === "catalog" ||
              Boolean(track.catalogId) ||
              Boolean(track.streamUrl);
            const isCurrent =
              playbackSource === "local" &&
              localCurrentId === track.id &&
              !(track.source === "catalog" && saved);
            return (
              <TrackRow
                key={`${playlist.id}-${track.id}`}
                index={index}
                track={track}
                isCurrent={isCurrent}
                isPlaying={playing}
                isLiked={isTrackLiked(likedTracks, track)}
                onToggleLike={onToggleLike}
                onDownload={
                  onDownloadCatalog && isStreamable && track.source !== "download"
                    ? onDownloadCatalog
                    : undefined
                }
                downloaded={saved && track.source !== "local"}
                downloading={Boolean(busyIds && busyIds[track.id])}
                onPlay={() => onPlayQueued(track, tracks, index)}
                onRemove={() => removeTrack(track)}
                removeTitle="Remove from playlist"
                meta={track.duration ? formatTime(track.duration) : ""}
              />
            );
          })}
        </div>
      ) : (
        <div className="emptyState playlistView__empty">
          <span className="emptyState__icon">
            <QueueMusicIcon />
          </span>
          <h3>This playlist is empty</h3>
          <p>
            Find a full song and press the add-to-playlist icon next to the
            heart. Or add songs below.
          </p>
          <div className="emptyState__actions">
            <button
              type="button"
              className="btn btn--primary btn--small"
              onClick={() => onNavigate("search")}
            >
              <SearchIcon />
              Find songs
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default PlaylistView;
