import React from "react";
import CoverArt from "./components/CoverArt";
import { formatTime } from "./lib/media";
import PlayArrowIcon from "@material-ui/icons/PlayArrow";
import FavoriteIcon from "@material-ui/icons/Favorite";
import FavoriteBorderIcon from "@material-ui/icons/FavoriteBorder";
import "./SongRow.css";

function SongRow({
  track,
  playSong,
  index,
  isActive = false,
  isPlaying = false,
  isLiked = false,
  onToggleLike,
}) {
  if (!track) return null;

  const album = track.album || {};
  const image =
    album.images && album.images[0] ? album.images[0].url : undefined;
  const artists = (track.artists || [])
    .map((artist) => artist.name)
    .filter(Boolean)
    .join(", ");
  const duration = track.duration_ms ? track.duration_ms / 1000 : 0;

  return (
    <div className={`songRow${isActive ? " songRow--active" : ""}`}>
      <button
        type="button"
        className="songRow__main"
        onClick={() => playSong(track)}
        title={`Play ${track.name || "song"} on Spotify`}
      >
        <span className="songRow__index">
          {isActive && isPlaying ? (
            <span className="playingBars" aria-label="Playing">
              <span />
              <span />
              <span />
            </span>
          ) : (
            index + 1
          )}
        </span>
        <CoverArt
          className="songRow__album"
          src={image}
          alt=""
          seed={track.id || track.name || "spotify"}
        />
        <span className="songRow__info">
          <span className="songRow__title">{track.name || "Untitled"}</span>
          <span className="songRow__sub">
            {artists || "Unknown artist"}
            {album.name ? ` · ${album.name}` : ""}
          </span>
        </span>
        <span className="badge badge--spotify songRow__badge">Spotify</span>
        {duration > 0 && (
          <span className="songRow__duration">{formatTime(duration)}</span>
        )}
        <span className="songRow__playIcon" aria-hidden="true">
          <PlayArrowIcon />
        </span>
      </button>
      {onToggleLike && (
        <button
          type="button"
          className={`iconBtn songRow__like${isLiked ? " is-liked" : ""}`}
          onClick={() => onToggleLike(track)}
          aria-label={
            isLiked
              ? `Remove ${track.name || "song"} from Favourite songs`
              : `Add ${track.name || "song"} to Favourite songs`
          }
          aria-pressed={isLiked}
          title={isLiked ? "Remove from Favourite songs" : "Add to Favourite songs"}
        >
          {isLiked ? <FavoriteIcon /> : <FavoriteBorderIcon />}
        </button>
      )}
    </div>
  );
}

export default SongRow;
