import React from "react";
import CoverArt from "./components/CoverArt";
import LogoMark from "./components/LogoMark";
import PlayArrowIcon from "@material-ui/icons/PlayArrow";
import GraphicEqIcon from "@material-ui/icons/GraphicEq";
import DeleteOutlineIcon from "@material-ui/icons/DeleteOutline";
import FavoriteIcon from "@material-ui/icons/Favorite";
import FavoriteBorderIcon from "@material-ui/icons/FavoriteBorder";
import CloudDownloadIcon from "@material-ui/icons/CloudDownload";
import PlaylistAddIcon from "@material-ui/icons/PlaylistAdd";
import CheckCircleIcon from "@material-ui/icons/CheckCircle";
import "./TrackRow.css";

function badgeFor(track) {
  if (track.source === "local") return { label: "Local", className: "local" };
  if (track.source === "catalog") return { label: "Zupper", className: "catalog" };
  if (track.source === "spotify") return { label: "Spotify", className: "spotify" };
  if (track.source === "download") {
    return { label: "Downloaded", className: "saved" };
  }
  return { label: "Offline", className: "saved" };
}

function TrackRow({
  track,
  index,
  isCurrent = false,
  isPlaying = false,
  isLiked = false,
  busy = false,
  onPlay,
  onRemove,
  onToggleLike,
  onDownload,
  downloaded = false,
  downloading = false,
  onAddToPlaylist,
  removeTitle = "Remove from this device",
  meta,
}) {
  if (!track) return null;
  const badge = badgeFor(track);
  const showZ = badge.className === "catalog";
  const canAddToPlaylist =
    track.source !== "spotify" && !track.spotifyId && Boolean(track.id);
  const addToPlaylist =
    onAddToPlaylist ||
    (() => {
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("zupper:add-to-playlist", { detail: track })
        );
      }
    });
  const subtitle = [track.artist, track.album]
    .filter((value, position, list) => value && list.indexOf(value) === position)
    .join(" · ");

  return (
    <div
      className={`trackRow${isCurrent ? " trackRow--active" : ""}${
        busy ? " trackRow--busy" : ""
      }`}
    >
      <button
        type="button"
        className="trackRow__main"
        onClick={onPlay}
        disabled={busy}
        title={`Play ${track.title || "song"}`}
      >
        {typeof index === "number" && (
          <span className="trackRow__index">
            {isCurrent && isPlaying ? (
              <span className="playingBars" aria-label="Playing">
                <span />
                <span />
                <span />
              </span>
            ) : (
              index + 1
            )}
          </span>
        )}
        <CoverArt
          className="trackRow__art"
          src={track.artwork}
          alt=""
          seed={track.id || track.title || "zupper"}
        />
        <span className="trackRow__info">
          <span className="trackRow__title">{track.title || "Untitled"}</span>
          <span className="trackRow__sub">{subtitle || "Unknown artist"}</span>
        </span>
        {showZ ? (
          <span
            className={`trackRow__z${isCurrent ? " is-current" : ""}${
              isCurrent && isPlaying ? " is-spinning" : ""
            }`}
            title={track.providerLabel || "Zupper Music"}
            aria-hidden="true"
          >
            <span className="trackRow__zRing" />
            <LogoMark />
          </span>
        ) : (
          <span className={`badge badge--${badge.className} trackRow__badge`}>
            {badge.label}
          </span>
        )}
        {showZ && track.providerTag && (
          <span className="trackRow__sourceTag">{track.providerTag}</span>
        )}
        {meta && <span className="trackRow__meta">{meta}</span>}
        <span className="trackRow__play" aria-hidden="true">
          {busy ? (
            <span className="spinner spinner--tiny" />
          ) : isCurrent && isPlaying ? (
            <GraphicEqIcon />
          ) : (
            <PlayArrowIcon />
          )}
        </span>
      </button>
      {onDownload && (
        <button
          type="button"
          className={`iconBtn trackRow__download${
            downloaded ? " is-downloaded" : ""
          }`}
          onClick={() => {
            if (!downloaded && !downloading) onDownload(track);
          }}
          disabled={downloaded || downloading}
          aria-label={
            downloaded
              ? `${track.title || "Song"} is downloaded`
              : `Download ${track.title || "song"} for offline listening`
          }
          aria-pressed={downloaded}
          title={
            downloaded
              ? "Downloaded to Downloads/Zupper Music"
              : downloading
              ? "Downloading…"
              : "Download in high quality for offline listening"
          }
        >
          {downloading ? (
            <span className="spinner spinner--tiny" />
          ) : downloaded ? (
            <CheckCircleIcon />
          ) : (
            <CloudDownloadIcon />
          )}
        </button>
      )}
      {canAddToPlaylist && (
        <button
          type="button"
          className="iconBtn trackRow__playlist"
          onClick={() => addToPlaylist(track)}
          aria-label={`Add ${track.title || "song"} to a playlist`}
          title="Add to playlist"
        >
          <PlaylistAddIcon />
        </button>
      )}
      {onToggleLike && (
        <button
          type="button"
          className={`iconBtn trackRow__like${isLiked ? " is-liked" : ""}`}
          onClick={() => onToggleLike(track)}
          aria-label={
            isLiked
              ? `Remove ${track.title || "song"} from Favourite songs`
              : `Add ${track.title || "song"} to Favourite songs`
          }
          aria-pressed={isLiked}
          title={isLiked ? "Remove from Favourite songs" : "Add to Favourite songs"}
        >
          {isLiked ? <FavoriteIcon /> : <FavoriteBorderIcon />}
        </button>
      )}
      {onRemove && (
        <button
          type="button"
          className="iconBtn trackRow__remove"
          onClick={onRemove}
          aria-label={`Remove ${track.title || "song"}`}
          title={removeTitle}
        >
          <DeleteOutlineIcon />
        </button>
      )}
    </div>
  );
}

export default TrackRow;
