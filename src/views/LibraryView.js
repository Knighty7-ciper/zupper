import React, { useEffect, useRef, useState } from "react";
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from "@material-ui/core";
import { useStateValue } from "../StateProvider";
import TrackRow from "../TrackRow";
import { storageAdapterLabel } from "../lib/localDb";
import { formatBytes, formatTime } from "../lib/media";
import AddIcon from "@material-ui/icons/Add";
import CloudDownloadIcon from "@material-ui/icons/CloudDownload";
import FolderOpenIcon from "@material-ui/icons/FolderOpen";
import GitHubIcon from "@material-ui/icons/GitHub";
import LibraryMusicIcon from "@material-ui/icons/LibraryMusic";
import "./Views.css";

const FILTERS = [
  { key: "all", label: "All songs" },
  { key: "local", label: "Local files" },
  { key: "github", label: "GitHub downloads" },
];

function LibraryView({
  onPlayLocal,
  onImportLocal,
  onRemoveTrack,
  onNavigate,
  importing,
}) {
  const [
    { localTracks, libraryFilter, localCurrentId, playing, playbackSource },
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
  const githubCount = localTracks.length - localCount;
  const counts = { all: localTracks.length, local: localCount, github: githubCount };
  const totalSize = localTracks.reduce(
    (sum, track) => sum + (track.size || 0),
    0
  );

  const filtered =
    libraryFilter === "all"
      ? localTracks
      : localTracks.filter((track) =>
          libraryFilter === "local"
            ? track.source === "local"
            : track.source === "github"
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
    libraryFilter === "local"
      ? {
          icon: <FolderOpenIcon />,
          title: "No local files yet",
          text: "Choose audio files from this device. Zupper saves a copy so they play offline.",
        }
      : libraryFilter === "github"
      ? {
          icon: <GitHubIcon />,
          title: "No GitHub downloads yet",
          text: "Load a public repo with audio files and save tracks to this device for offline listening.",
        }
      : {
          icon: <LibraryMusicIcon />,
          title: "Your offline library is empty",
          text: "Add music from this device, or download public-domain tracks from a GitHub repository.",
        };

  return (
    <div className="view libraryView">
      <div className="view__head">
        <div>
          <span className="eyebrow">Offline collection</span>
          <h1>Your Library</h1>
          <p>
            Every song here is saved on this device and plays without internet.
          </p>
        </div>
        <div className="view__actions">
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
            GitHub source
          </button>
        </div>
      </div>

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
          <span>Saved in</span>
          <strong>{storageAdapterLabel()}</strong>
        </div>
      </div>

      <div className="filterTabs" role="tablist" aria-label="Library filter">
        {FILTERS.map((filter) => (
          <button
            key={filter.key}
            type="button"
            role="tab"
            aria-selected={libraryFilter === filter.key}
            className={`filterTab${
              libraryFilter === filter.key ? " is-active" : ""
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

      {filtered.length ? (
        <div className="trackList">
          {filtered.map((track, index) => (
            <TrackRow
              key={track.id}
              index={index}
              track={track}
              isCurrent={
                playbackSource === "local" && localCurrentId === track.id
              }
              isPlaying={playing}
              onPlay={() => onPlayLocal(track, filtered)}
              onRemove={() => setPendingDelete(track)}
              meta={
                track.duration
                  ? formatTime(track.duration)
                  : formatBytes(track.size)
              }
            />
          ))}
        </div>
      ) : (
        <div className="emptyState">
          <span className="emptyState__icon">{emptyState.icon}</span>
          <h3>{emptyState.title}</h3>
          <p>{emptyState.text}</p>
          <div className="emptyState__actions">
            {libraryFilter !== "github" && (
              <button
                type="button"
                className="btn btn--primary btn--small"
                onClick={onImportLocal}
                disabled={importing}
              >
                <AddIcon />
                {importing ? "Adding…" : "Add local files"}
              </button>
            )}
            {libraryFilter !== "local" && (
              <button
                type="button"
                className="btn btn--ghost btn--small"
                onClick={() => onNavigate("github")}
              >
                <CloudDownloadIcon />
                Browse GitHub source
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
            This deletes "{pendingDelete ? pendingDelete.title : "this song"}"
            from your offline library on this device. You can add it again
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
