import React from "react";
import CoverArt from "./components/CoverArt";
import PlayArrowIcon from "@material-ui/icons/PlayArrow";
import GraphicEqIcon from "@material-ui/icons/GraphicEq";
import DeleteOutlineIcon from "@material-ui/icons/DeleteOutline";
import "./TrackRow.css";

function TrackRow({
  track,
  index,
  isCurrent = false,
  isPlaying = false,
  onPlay,
  onRemove,
  meta,
}) {
  if (!track) return null;
  const badge = track.source === "github" ? "GitHub" : "Local";
  const badgeClass = track.source === "github" ? "github" : "local";
  const subtitle = [track.artist, track.album]
    .filter((value, position, list) => value && list.indexOf(value) === position)
    .join(" • ");

  return (
    <div className={`trackRow${isCurrent ? " trackRow--active" : ""}`}>
      <button
        type="button"
        className="trackRow__main"
        onClick={onPlay}
        title={`Play ${track.title || "track"}`}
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
        <span className={`badge badge--${badgeClass} trackRow__badge`}>
          {badge}
        </span>
        {meta && <span className="trackRow__meta">{meta}</span>}
        <span className="trackRow__play" aria-hidden="true">
          {isCurrent && isPlaying ? <GraphicEqIcon /> : <PlayArrowIcon />}
        </span>
      </button>
      {onRemove && (
        <button
          type="button"
          className="iconBtn trackRow__remove"
          onClick={onRemove}
          aria-label={`Remove ${track.title || "track"}`}
          title="Remove from this device"
        >
          <DeleteOutlineIcon />
        </button>
      )}
    </div>
  );
}

export default TrackRow;
