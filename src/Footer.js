import React from "react";
import { Slider } from "@material-ui/core";
import { useStateValue } from "./StateProvider";
import { isDownloadAllowed } from "./lib/catalog";
import CoverArt from "./components/CoverArt";
import { formatTime } from "./lib/media";
import { isTrackLiked, normalizeTrackForLike } from "./lib/tracks";
import PlayArrowIcon from "@material-ui/icons/PlayArrow";
import PauseIcon from "@material-ui/icons/Pause";
import SkipPreviousIcon from "@material-ui/icons/SkipPrevious";
import SkipNextIcon from "@material-ui/icons/SkipNext";
import ShuffleIcon from "@material-ui/icons/Shuffle";
import RepeatIcon from "@material-ui/icons/Repeat";
import RepeatOneIcon from "@material-ui/icons/RepeatOne";
import VolumeDownIcon from "@material-ui/icons/VolumeDown";
import VolumeOffIcon from "@material-ui/icons/VolumeOff";
import QueueMusicIcon from "@material-ui/icons/QueueMusic";
import FavoriteIcon from "@material-ui/icons/Favorite";
import FavoriteBorderIcon from "@material-ui/icons/FavoriteBorder";
import CloudDownloadIcon from "@material-ui/icons/CloudDownload";
import KeyboardArrowUpIcon from "@material-ui/icons/KeyboardArrowUp";
import ArrowForwardIcon from "@material-ui/icons/ArrowForward";
import "./Footer.css";

function Footer({
  onTogglePlay,
  onNext,
  onPrevious,
  onSeek,
  onVolumeChange,
  onVolumeCommit,
  onToggleShuffle,
  onCycleRepeat,
  onToggleLike,
  onDownload,
  onOpenNowPlaying,
  onFindMusic,
  likedTracks,
  busyIds,
}) {
  const [
    {
      playbackSource,
      item,
      token,
      playing,
      localTracks,
      localCurrentId,
      localCurrentTrack,
      localProgress,
      localDuration,
      queueIds,
      shuffle,
      repeat,
      volume,
    },
  ] = useStateValue();

  const isLocal = playbackSource === "local";
  const savedLocalTrack = isLocal
    ? localTracks.find((track) => track.id === localCurrentId) || null
    : null;
  const localTrack =
    savedLocalTrack || (isLocal ? localCurrentTrack || null : null);
  const isStreaming = Boolean(isLocal && localTrack && !savedLocalTrack);
  const canDownload =
    isStreaming &&
    localTrack &&
    !localTrack.preview &&
    isDownloadAllowed(localTrack) &&
    (localTrack.source === "catalog" || Boolean(localTrack.catalogId));
  const downloadBusy = Boolean(
    canDownload && busyIds && busyIds[localTrack.id]
  );
  const spotifyTrack = !isLocal ? item : null;

  const title = localTrack
    ? localTrack.title
    : spotifyTrack
    ? spotifyTrack.name
    : "";
  const artist = localTrack
    ? localTrack.artist
    : spotifyTrack && spotifyTrack.artists
    ? spotifyTrack.artists.map((entry) => entry.name).join(", ")
    : "";
  const artwork = localTrack
    ? localTrack.artwork
    : spotifyTrack &&
      spotifyTrack.album &&
      spotifyTrack.album.images &&
      spotifyTrack.album.images[0]
    ? spotifyTrack.album.images[0].url
    : null;
  const seed = localTrack
    ? localTrack.id
    : spotifyTrack
    ? spotifyTrack.id
    : "zupper";

  const likeTrack = localTrack
    ? localTrack
    : spotifyTrack
    ? normalizeTrackForLike(spotifyTrack)
    : null;
  const liked = likeTrack ? isTrackLiked(likedTracks, likeTrack) : false;

  const duration = localDuration || (localTrack && localTrack.duration) || 0;
  const progress = duration > 0 ? Math.min(localProgress || 0, duration) : 0;
  const queueLength = queueIds ? queueIds.length : 0;

  const handleMute = () => {
    const next = volume > 0 ? 0 : 0.8;
    onVolumeChange(next);
    onVolumeCommit(next);
  };

  return (
    <footer className={`footer${title ? "" : " footer--empty"}`}>
      <div className="footer__left">
        <button
          type="button"
          className="footer__open"
          onClick={onOpenNowPlaying}
          aria-label="Open full player"
          title="Open full player"
        >
          <CoverArt
            className="footer__albumLogo"
            src={artwork}
            alt=""
            seed={seed}
            lazy={false}
          />
          {title ? (
            <div className="footer__songInfo">
              <span className="footer__sourceTag">
                {isLocal
                  ? isStreaming
                    ? localTrack.providerTag ||
                      localTrack.providerLabel ||
                      "Streaming online"
                    : localTrack.source === "local"
                    ? "On this device"
                    : "Saved offline"
                  : "Playing on Spotify"}
              </span>
              <h4 title={title}>{title}</h4>
              <p title={artist}>{artist || "Unknown artist"}</p>
            </div>
          ) : (
            <div className="footer__songInfo">
              <span className="footer__sourceTag">Nothing queued</span>
              <h4>Find your next favourite.</h4>
              <p>Saved songs and local files, ready to play.</p>
            </div>
          )}
        </button>
        {title && isLocal && (
          <span
            className={`footer__eq${playing ? " is-playing" : ""}`}
            aria-hidden="true"
          >
            <i />
            <i />
            <i />
            <i />
          </span>
        )}
        {!title && onFindMusic && (
          <button
            type="button"
            className="footer__findBtn"
            onClick={onFindMusic}
          >
            Find music
            <ArrowForwardIcon />
          </button>
        )}
        {likeTrack && onToggleLike && (
          <button
            type="button"
            className={`footer__like${liked ? " is-liked" : ""}`}
            onClick={() => onToggleLike(likeTrack)}
            aria-label={liked ? "Remove from Favourite songs" : "Add to Favourite songs"}
            aria-pressed={liked}
            title={liked ? "In your favourites" : "Add to Favourite songs"}
          >
            {liked ? <FavoriteIcon /> : <FavoriteBorderIcon />}
          </button>
        )}
        {canDownload && onDownload && (
          <button
            type="button"
            className="footer__like footer__download"
            onClick={() => {
              if (!downloadBusy) onDownload(localTrack);
            }}
            disabled={downloadBusy}
            aria-label={`Download ${localTrack.title || "this song"} for offline listening`}
            title={
              downloadBusy
                ? "Downloading…"
                : "Download in high quality to Downloads/Zupper Music"
            }
          >
            {downloadBusy ? (
              <span className="spinner spinner--small" />
            ) : (
              <CloudDownloadIcon />
            )}
          </button>
        )}
      </div>

      <div className="footer__center">
        <div className="footer__controls">
          <button
            type="button"
            className={`footer__iconBtn footer__modeBtn${
              shuffle ? " is-active" : ""
            }`}
            onClick={onToggleShuffle}
            aria-label={shuffle ? "Turn shuffle off" : "Turn shuffle on"}
            aria-pressed={shuffle}
            title={shuffle ? "Shuffle on" : "Shuffle off"}
          >
            <ShuffleIcon />
          </button>
          <button
            type="button"
            className="footer__iconBtn"
            onClick={onPrevious}
            aria-label="Previous song"
            title="Previous"
          >
            <SkipPreviousIcon />
          </button>
          <button
            type="button"
            className="footer__playBtn"
            onClick={onTogglePlay}
            aria-label={playing ? "Pause" : "Play"}
            title={playing ? "Pause" : "Play"}
          >
            {playing ? <PauseIcon /> : <PlayArrowIcon />}
          </button>
          <button
            type="button"
            className="footer__iconBtn"
            onClick={onNext}
            aria-label="Next song"
            title="Next"
          >
            <SkipNextIcon />
          </button>
          <button
            type="button"
            className={`footer__iconBtn footer__modeBtn${
              repeat !== "off" ? " is-active" : ""
            }`}
            onClick={onCycleRepeat}
            aria-label={`Repeat: ${repeat}`}
            title={
              repeat === "one"
                ? "Repeat one song"
                : repeat === "all"
                ? "Repeat queue"
                : "Repeat off"
            }
          >
            {repeat === "one" ? <RepeatOneIcon /> : <RepeatIcon />}
          </button>
        </div>

        {isLocal ? (
          <div className="footer__progress">
            <span className="footer__time">{formatTime(progress)}</span>
            <Slider
              className="footer__slider"
              min={0}
              max={duration > 0 ? duration : 1}
              step={1}
              value={progress}
              onChange={(event, value) => onSeek(value)}
              disabled={duration <= 0}
              aria-label="Seek in song"
            />
            <span className="footer__time">{formatTime(duration)}</span>
          </div>
        ) : (
          <div className="footer__modeLine">
            {token
              ? spotifyTrack
                ? "Playing on Spotify"
                : "Spotify is connected"
              : title
              ? "Playing now"
              : "Choose a track to begin"}
          </div>
        )}
      </div>

      <div className="footer__right">
        <button
          type="button"
          className="footer__expand"
          onClick={onOpenNowPlaying}
          aria-label="Open full player"
          title="Open full player"
        >
          <KeyboardArrowUpIcon />
        </button>
        <span
          className="footer__queue"
          title={
            queueLength
              ? `${queueLength} ${
                  queueLength === 1 ? "song" : "songs"
                } in queue`
              : "Queue is empty"
          }
        >
          <QueueMusicIcon />
          {isLocal && queueLength > 0 && (
            <span className="footer__queueCount">{queueLength}</span>
          )}
        </span>
        <button
          type="button"
          className="footer__volumeBtn"
          onClick={handleMute}
          aria-label={volume > 0 ? "Mute" : "Unmute"}
          title={volume > 0 ? "Mute" : "Unmute"}
        >
          {volume > 0 ? <VolumeDownIcon /> : <VolumeOffIcon />}
        </button>
        <Slider
          className="footer__slider footer__volumeSlider"
          min={0}
          max={1}
          step={0.01}
          value={volume}
          onChange={(event, value) => onVolumeChange(value)}
          onChangeCommitted={(event, value) => onVolumeCommit(value)}
          aria-label="Volume"
        />
      </div>
    </footer>
  );
}

export default Footer;
