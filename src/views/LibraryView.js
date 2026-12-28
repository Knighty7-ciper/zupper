import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from "@material-ui/core";
import { useStateValue } from "../StateProvider";
import TrackRow from "../TrackRow";
import { formatBytes, formatTime } from "../lib/media";
import { isTrackLiked } from "../lib/tracks";
import AddIcon from "@material-ui/icons/Add";
import FavoriteIcon from "@material-ui/icons/Favorite";
import FolderOpenIcon from "@material-ui/icons/FolderOpen";
import LibraryMusicIcon from "@material-ui/icons/LibraryMusic";
import QueueMusicIcon from "@material-ui/icons/QueueMusic";
import { newPlaylistId } from "../lib/playlists";
import "./Views.css";

function LibraryView({
  onPlayLocal,
  onPlayTrack,
  onToggleLike,
  likedTracks,
  busyIds,
  onImportLocal,
  onRemoveTrack,
  onNavigate,
  importing,
}) {
  const [
    {
      localTracks,
      libraryFilter,
      localCurrentId,
      playing,
      playbackSource,
      userPlaylists,
    },
    dispatch,
  ] = useStateValue();
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const mountedRef = useRef(true);

  useEffect(
    () => () => {
      mountedRef.current = false;
    },
    []
  );

  const localCount = localTracks.filter(
    (track) => track.source === "local"
  ).length;
  const downloadCount = localTracks.length - localCount;
  const likedCount = (likedTracks || []).length;

  const counts = {
    all: localTracks.length,
    downloads: downloadCount,
    local: localCount,
    liked: likedCount,
  };

  const filters = [
    { key: "all", label: "All offline songs" },
    { key: "downloads", label: "Downloads" },
    { key: "local", label: "Local files" },
    { key: "liked", label: "Favourites" },
  ];

  const activeFilter = counts[libraryFilter] !== undefined ? libraryFilter : "all";
  const hasLibraryItems = localTracks.length > 0 || likedCount > 0;

  const filtered = useMemo(() => {
    if (activeFilter === "all") return localTracks;
    if (activeFilter === "downloads") {
      return localTracks.filter((track) => track.source !== "local");
    }
    if (activeFilter === "local") {
      return localTracks.filter((track) => track.source === "local");
    }
    return (likedTracks || []).map((liked) => {
      const saved = localTracks.find(
        (track) =>
          track.id === liked.id ||
          (liked.sourceKey && track.sourceKey === liked.sourceKey)
      );
      return saved ? Object.assign({}, liked, saved, { _saved: true }) : liked;
    });
  }, [activeFilter, likedTracks, localTracks]);

  const totalSize = localTracks.reduce(
    (sum, track) => sum + (track.size || 0),
    0
  );

  const confirmDelete = async () => {
    if (!pendingDelete || deleting) return;
    setDeleting(true);
    await onRemoveTrack(pendingDelete);
    if (mountedRef.current) {
      setDeleting(false);
      setPendingDelete(null);
    }
  };

  const emptyState =
    activeFilter === "local"
      ? {
          icon: <FolderOpenIcon />,
          title: "No local files yet",
          text: "Pick audio from this device. Your files join downloads in one shelf and never leave the phone.",
        }
      : activeFilter === "downloads"
      ? {
          icon: <LibraryMusicIcon />,
          title: "No downloads yet",
          text: "Tap the download icon on any song in Search. It lands in Downloads/Zupper Music and plays without internet.",
        }
      : activeFilter === "liked"
      ? {
          icon: <FavoriteIcon />,
          title: "No favourite songs yet",
          text: "Tap the heart on any song you love. Zupper keeps it here. Press download to keep it offline too.",
        }
      : {
          icon: <LibraryMusicIcon />,
          title: "Nothing on your shelf yet",
          text: "Find a song in Search and tap download, or add music from this device. Everything here plays without internet.",
        };

  const openSearch = () => onNavigate("search");

  const openPlaylist = (playlistId) => {
    dispatch({ type: "SET_VIEW", view: "playlist", playlistId });
    const scroller = document.querySelector(".player__view");
    if (scroller) scroller.scrollTop = 0;
  };

  const createPlaylist = () => {
    const answer = window.prompt("Name your playlist", "");
    const name = String(answer || "").trim();
    if (!name) return;
    const id = newPlaylistId();
    dispatch({ type: "CREATE_USER_PLAYLIST", id, name });
    openPlaylist(id);
  };

  return (
    <div className="view libraryView">
      <div className="view__head">
        <div>
          <span className="eyebrow">Your collection</span>
          <h1>Your Library</h1>
          <p>
            Downloaded songs and your local files play without internet. Your
            downloads are kept in Downloads/Zupper Music.
          </p>
        </div>
        <div className="view__actions">
          <button
            type="button"
            className="btn btn--ghost btn--small"
            onClick={openSearch}
          >
            Find music
          </button>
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
        </div>
      </div>

      <section className="libraryPlaylists" aria-label="Your playlists">
        <div className="libraryPlaylists__head">
          <div>
            <span className="eyebrow">Playlists</span>
            <h2>Your playlists</h2>
          </div>
          <button
            type="button"
            className="btn btn--ghost btn--small"
            onClick={createPlaylist}
          >
            <AddIcon />
            New playlist
          </button>
        </div>
        <div className="playlistShelf">
          {(userPlaylists || []).map((playlist) => {
            const firstArt = (playlist.tracks || []).find(
              (track) => track.artwork
            );
            return (
              <button
                type="button"
                className="playlistTile"
                key={playlist.id}
                onClick={() => openPlaylist(playlist.id)}
                title={`Open ${playlist.name}`}
              >
                <span className="playlistTile__art">
                  {firstArt ? (
                    <img src={firstArt.artwork} alt="" loading="lazy" />
                  ) : (
                    <QueueMusicIcon />
                  )}
                </span>
                <span className="playlistTile__text">
                  <strong>{playlist.name}</strong>
                  <span>
                    {(playlist.tracks || []).length}{" "}
                    {(playlist.tracks || []).length === 1 ? "song" : "songs"}
                  </span>
                </span>
              </button>
            );
          })}
          <button
            type="button"
            className="playlistTile playlistTile--new"
            onClick={createPlaylist}
          >
            <span className="playlistTile__art playlistTile__art--new">
              <AddIcon />
            </span>
            <span className="playlistTile__text">
              <strong>New playlist</strong>
              <span>Build your own mix</span>
            </span>
          </button>
        </div>
      </section>

      {hasLibraryItems && (
        <>
          <div className="statStrip">
            <div className="statStrip__item">
              <span>Offline songs</span>
              <strong>{localTracks.length}</strong>
            </div>
            <div className="statStrip__item">
              <span>Space used</span>
              <strong>{formatBytes(totalSize)}</strong>
            </div>
            <div className="statStrip__item">
              <span>Favourite songs</span>
              <strong>{likedCount}</strong>
            </div>
          </div>

          <div className="filterTabs" role="tablist" aria-label="Library filter">
            {filters.map((filter) => (
              <button
                key={filter.key}
                type="button"
                role="tab"
                aria-selected={activeFilter === filter.key}
                className={`filterTab${
                  activeFilter === filter.key ? " is-active" : ""
                }`}
                onClick={() =>
                  dispatch({ type: "SET_LIBRARY_FILTER", filter: filter.key })
                }
              >
                {filter.label}
                <span className="filterTab__count">{counts[filter.key]}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {filtered.length ? (
        <div className="trackList">
          {filtered.map((track, index) => {
            const savedLocally = activeFilter === "liked" ? track._saved : true;
            const isCurrent =
              playbackSource === "local" &&
              savedLocally &&
              localCurrentId === track.id;
            return (
              <TrackRow
                key={`${activeFilter}-${track.id}`}
                index={index}
                track={track}
                isCurrent={isCurrent}
                isPlaying={playing}
                isLiked={
                  activeFilter === "liked"
                    ? true
                    : isTrackLiked(likedTracks, track)
                }
                onToggleLike={onToggleLike}
                busy={Boolean(busyIds && busyIds[track.id])}
                onPlay={() =>
                  savedLocally
                    ? onPlayLocal(track, localTracks)
                    : onPlayTrack(track)
                }
                onRemove={
                  activeFilter === "liked" && !savedLocally
                    ? undefined
                    : () => setPendingDelete(track)
                }
                meta={
                  track.duration
                    ? formatTime(track.duration)
                    : track.size
                    ? formatBytes(track.size)
                    : ""
                }
              />
            );
          })}
        </div>
      ) : (
        <div className="emptyState">
          <span className="emptyState__icon">{emptyState.icon}</span>
          <h3>{emptyState.title}</h3>
          <p>{emptyState.text}</p>
          <div className="emptyState__actions">
            <button
              type="button"
              className="btn btn--primary btn--small"
              onClick={openSearch}
            >
              Find music
            </button>
            {activeFilter !== "liked" && activeFilter !== "local" && (
              <button
                type="button"
                className="btn btn--ghost btn--small"
                onClick={onImportLocal}
                disabled={importing}
              >
                <AddIcon />
                Add local files
              </button>
            )}
          </div>
        </div>
      )}

      <Dialog
        open={Boolean(pendingDelete)}
        onClose={() => {
          if (!deleting) setPendingDelete(null);
        }}
        maxWidth="xs"
        fullWidth
        classes={{ paper: "confirmDialog" }}
      >
        <DialogTitle disableTypography>
          <h3>Remove this song?</h3>
        </DialogTitle>
        <DialogContent>
          <p>
            This deletes “
            {pendingDelete ? pendingDelete.title : "this song"}” from this
            device and from Downloads/Zupper Music. You can download it again
            later.
          </p>
        </DialogContent>
        <DialogActions>
          <button
            type="button"
            className="btn btn--ghost btn--small"
            onClick={() => setPendingDelete(null)}
            disabled={deleting}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn--danger btn--small"
            onClick={confirmDelete}
            disabled={deleting}
          >
            {deleting ? "Removing…" : "Remove song"}
          </button>
        </DialogActions>
      </Dialog>
    </div>
  );
}

export default LibraryView;
