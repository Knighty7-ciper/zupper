import React, { useEffect, useState } from "react";
import { Slider } from "@material-ui/core";
import { useStateValue } from "../StateProvider";
import CoverArt from "./CoverArt";
import { formatTime } from "../lib/media";
import { isTrackLiked, normalizeTrackForLike } from "../lib/tracks";
import KeyboardArrowDownIcon from "@material-ui/icons/KeyboardArrowDown";
import PlayArrowIcon from "@material-ui/icons/PlayArrow";
import PauseIcon from "@material-ui/icons/Pause";
import SkipPreviousIcon from "@material-ui/icons/SkipPrevious";
import SkipNextIcon from "@material-ui/icons/SkipNext";
import ShuffleIcon from "@material-ui/icons/Shuffle";
import RepeatIcon from "@material-ui/icons/Repeat";
import RepeatOneIcon from "@material-ui/icons/RepeatOne";
import FavoriteIcon from "@material-ui/icons/Favorite";
import FavoriteBorderIcon from "@material-ui/icons/FavoriteBorder";
import CloudDownloadIcon from "@material-ui/icons/CloudDownload";
import GraphicEqIcon from "@material-ui/icons/GraphicEq";
import QueueMusicIcon from "@material-ui/icons/QueueMusic";
import VolumeDownIcon from "@material-ui/icons/VolumeDown";
import VolumeOffIcon from "@material-ui/icons/VolumeOff";
import PlaylistAddIcon from "@material-ui/icons/PlaylistAdd";
import TimerIcon from "@material-ui/icons/Timer";
import CheckIcon from "@material-ui/icons/Check";
import "./NowPlaying.css";

function NowPlaying({
  open,
  onClose,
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
  onPlayQueued,
  onAddToPlaylist,
  sleepRemaining = 0,
  onSetSleepTimer,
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
      queueTracks,
      queueIndex,
      queueIds,
      shuffle,
      repeat,
      volume,
    },
  ] = useStateValue();
  const [timerOpen, setTimerOpen] = useState(false);

  useEffect(() => {
    if (!open) setTimerOpen(false);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isLocal = playbackSource === "local";
  const savedLocalTrack = isLocal
    ? localTracks.find((track) => track.id === localCurrentId) || null
    : null;
  const localTrack =
    savedLocalTrack || (isLocal ? localCurrentTrack || null : null);
  const spotifyTrack = !isLocal ? item : null;
  const isStreaming = Boolean(isLocal && localTrack && !savedLocalTrack);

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
  const album =
    localTrack && localTrack.album && localTrack.album !== artist
      ? localTrack.album
      : spotifyTrack && spotifyTrack.album
      ? spotifyTrack.album.name
      : "";
  const seed = localTrack
    ? localTrack.id
    : spotifyTrack
    ? spotifyTrack.id
    : "zupper";

  const provider = isLocal
    ? !localTrack
      ? "Zupper"
      : localTrack.source === "catalog"
      ? localTrack.providerLabel || "Streaming online"
      : localTrack.source === "local"
      ? "On this device"
      : "Downloaded · offline"
    : "Spotify";

  const likeTrack = localTrack
    ? localTrack
    : spotifyTrack
    ? normalizeTrackForLike(spotifyTrack)
    : null;
  const liked = likeTrack ? isTrackLiked(likedTracks, likeTrack) : false;

  const duration = localDuration || (localTrack && localTrack.duration) || 0;
  const progress = duration > 0 ? Math.min(localProgress || 0, duration) : 0;

  const canDownload = Boolean(
    isStreaming &&
      localTrack &&
      !localTrack.preview &&
      (localTrack.source === "catalog" || localTrack.catalogId) &&
      onDownload
  );
  const downloadBusy = Boolean(
    canDownload && busyIds && busyIds[localTrack.id]
  );

  const queue = Array.isArray(queueTracks) ? queueTracks : [];
  let activeQueueIndex = localTrack
    ? queue.findIndex(
        (track) =>
          track.id === localTrack.id ||
          (localTrack.sourceKey && track.sourceKey === localTrack.sourceKey)
      )
    : -1;
  if (activeQueueIndex < 0 && typeof queueIndex === "number") {
    activeQueueIndex = queueIndex;
  }
  const queueList = queue.length
    ? queue
    : (queueIds || [])
        .map((id) => localTracks.find((track) => track.id === id))
        .filter(Boolean);
  // Show the current song at the top, followed by the songs that come next.
  const orderedQueue = queueList
    .slice(Math.max(activeQueueIndex, 0))
    .concat(queueList.slice(0, Math.max(activeQueueIndex, 0)));

  const handleMute = () => {
    const next = volume > 0 ? 0 : 0.8;
    onVolumeChange(next);
    onVolumeCommit(next);
  };

  return (
    <div
      className="nowPlaying"
      role="dialog"
      aria-modal="true"
      aria-label="Now playing"
    >
      <div
        className="nowPlaying__ambient"
        style={artwork ? { backgroundImage: `url(${artwork})` } : undefined}
        aria-hidden="true"
      />
      <div className="nowPlaying__scrim" aria-hidden="true" />
      <div className="nowPlaying__panel">
        <header className="nowPlaying__bar">
          <button
            type="button"
            className="nowPlaying__close"
            onClick={onClose}
            aria-label="Close full player"
            title="Close"
          >
            <KeyboardArrowDownIcon />
          </button>
          <span className="nowPlaying__barTitle">Now playing</span>
          <span className="nowPlaying__provider">{provider}</span>
        </header>

        {title ? (
          <div className="nowPlaying__content">
            <div className="nowPlaying__main">
              <div className="nowPlaying__artCol">
                <div
                  className={`nowPlaying__artWrap${
                    playing ? " is-playing" : ""
                  }`}
                >
                  <CoverArt
                    className="nowPlaying__art"
                    src={artwork}
                    alt={`Cover art for ${title}`}
                    seed={seed}
                    lazy={false}
                  />
                  <div className="nowPlaying__artGlow" aria-hidden="true" />
                </div>
              </div>

              <div className="nowPlaying__infoCol">
                <span className="eyebrow nowPlaying__eyebrow">
                  {provider}
                  {localTrack && localTrack.license
                    ? ` · ${localTrack.license}`
                    : ""}
                </span>
                <h1 className="nowPlaying__title">{title}</h1>
                <p className="nowPlaying__artist">{artist || "Unknown artist"}</p>
                {album && <p className="nowPlaying__album">{album}</p>}

                <div className="nowPlaying__actions">
                  {likeTrack && onToggleLike && (
                    <button
                      type="button"
                      className={`nowPlaying__action${
                        liked ? " is-liked" : ""
                      }`}
                      onClick={() => onToggleLike(likeTrack)}
                      aria-pressed={liked}
                      aria-label={
                        liked
                          ? "Remove from Favourite songs"
                          : "Add to Favourite songs"
                      }
                      title={
                        liked
                          ? "In your Favourite songs"
                          : "Add to Favourite songs"
                      }
                    >
                      {liked ? <FavoriteIcon /> : <FavoriteBorderIcon />}
                    </button>
                  )}
                  {canDownload && (
                    <button
                      type="button"
                      className="nowPlaying__action"
                      onClick={() => {
                        if (!downloadBusy) onDownload(localTrack);
                      }}
                      disabled={downloadBusy}
                      aria-label={`Download ${
                        localTrack.title || "this song"
                      } for offline listening`}
                      title={
                        downloadBusy
                          ? "Downloading…"
                          : "Download for offline listening"
                      }
                    >
                      {downloadBusy ? (
                        <span className="spinner spinner--small" />
                      ) : (
                        <CloudDownloadIcon />
                      )}
                    </button>
                  )}
                  {isLocal &&
                    localTrack &&
                    onAddToPlaylist &&
                    localTrack.source !== "spotify" && (
                      <button
                        type="button"
                        className="nowPlaying__action"
                        onClick={() => onAddToPlaylist(localTrack)}
                        aria-label={`Add ${
                          localTrack.title || "this song"
                        } to a playlist`}
                        title="Add to playlist"
                      >
                        <PlaylistAddIcon />
                      </button>
                    )}
                  {onSetSleepTimer && (
                    <button
                      type="button"
                      className={`nowPlaying__action nowPlaying__timerBtn${
                        sleepRemaining > 0 ? " is-active" : ""
                      }`}
                      onClick={() => setTimerOpen((value) => !value)}
                      aria-label={
                        sleepRemaining > 0
                          ? `Sleep timer, ${formatTime(sleepRemaining)} left`
                          : "Sleep timer"
                      }
                      aria-expanded={timerOpen}
                      title={
                        sleepRemaining > 0
                          ? `Sleep in ${formatTime(sleepRemaining)}`
                          : "Sleep timer"
                      }
                    >
                      <TimerIcon />
                    </button>
                  )}
                  {sleepRemaining > 0 && !timerOpen && (
                    <span className="nowPlaying__timerLabel">
                      Sleep in {formatTime(sleepRemaining)}
                    </span>
                  )}
                  {isLocal && queueList.length > 0 && (
                    <span className="nowPlaying__queueTag">
                      <QueueMusicIcon />
                      {queueList.length}{" "}
                      {queueList.length === 1 ? "song" : "songs"} in queue
                    </span>
                  )}
                </div>

                {timerOpen && onSetSleepTimer && (
                  <div className="nowPlaying__timerMenu" role="group" aria-label="Sleep timer">
                    {[15, 30, 45, 60].map((minutes) => (
                      <button
                        type="button"
                        key={minutes}
                        className={`nowPlaying__timerOption${
                          sleepRemaining > 0 &&
                          Math.abs(sleepRemaining - minutes * 60) < 2
                            ? " is-active"
                            : ""
                        }`}
                        onClick={() => {
                          onSetSleepTimer(minutes);
                          setTimerOpen(false);
                        }}
                      >
                        {minutes} min
                      </button>
                    ))}
                    <button
                      type="button"
                      className="nowPlaying__timerOption nowPlaying__timerOff"
                      onClick={() => {
                        onSetSleepTimer(0);
                        setTimerOpen(false);
                      }}
                    >
                      {sleepRemaining <= 0 ? <CheckIcon /> : null}
                      Off
                    </button>
                  </div>
                )}

                {isLocal ? (
                  <div className="nowPlaying__seek">
                    <Slider
                      className="nowPlaying__slider"
                      min={0}
                      max={duration > 0 ? duration : 1}
                      step={1}
                      value={progress}
                      onChange={(event, value) => onSeek(value)}
                      disabled={duration <= 0}
                      aria-label="Seek in song"
                    />
                    <div className="nowPlaying__times">
                      <span>{formatTime(progress)}</span>
                      <span>{formatTime(duration)}</span>
                    </div>
                  </div>
                ) : (
                  <p className="nowPlaying__hint">
                    {token
                      ? "Playback is controlled in your Spotify app."
                      : "Connect Spotify to control playback."}
                  </p>
                )}

                <div className="nowPlaying__controls">
                  <button
                    type="button"
                    className={`nowPlaying__ctrl${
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
                    className="nowPlaying__ctrl"
                    onClick={onPrevious}
                    aria-label="Previous song"
                    title="Previous"
                  >
                    <SkipPreviousIcon />
                  </button>
                  <button
                    type="button"
                    className="nowPlaying__play"
                    onClick={onTogglePlay}
                    aria-label={playing ? "Pause" : "Play"}
                    title={playing ? "Pause" : "Play"}
                  >
                    {playing ? <PauseIcon /> : <PlayArrowIcon />}
                  </button>
                  <button
                    type="button"
                    className="nowPlaying__ctrl"
                    onClick={onNext}
                    aria-label="Next song"
                    title="Next"
                  >
                    <SkipNextIcon />
                  </button>
                  <button
                    type="button"
                    className={`nowPlaying__ctrl${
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

                <div className="nowPlaying__volume">
                  <button
                    type="button"
                    className="nowPlaying__volumeBtn"
                    onClick={handleMute}
                    aria-label={volume > 0 ? "Mute" : "Unmute"}
                    title={volume > 0 ? "Mute" : "Unmute"}
                  >
                    {volume > 0 ? <VolumeDownIcon /> : <VolumeOffIcon />}
                  </button>
                  <Slider
                    className="nowPlaying__slider nowPlaying__volumeSlider"
                    min={0}
                    max={1}
                    step={0.01}
                    value={volume}
                    onChange={(event, value) => onVolumeChange(value)}
                    onChangeCommitted={(event, value) => onVolumeCommit(value)}
                    aria-label="Volume"
                  />
                </div>
              </div>
            </div>

            {isLocal && orderedQueue.length > 0 && (
              <section className="nowPlaying__queue">
                <div className="nowPlaying__queueHead">
                  <span className="eyebrow">Queue</span>
                  <h2>Up next</h2>
                </div>
                <div className="nowPlaying__queueList">
                  {orderedQueue.map((track, index) => {
                    const sourceIndex = queueList.findIndex(
                      (entry) => entry.id === track.id
                    );
                    const isCurrent = Boolean(
                      localTrack &&
                        (track.id === localTrack.id ||
                          (localTrack.sourceKey &&
                            track.sourceKey === localTrack.sourceKey))
                    );
                    return (
                      <button
                        type="button"
                        key={`${track.id}-${index}`}
                        className={`nowPlaying__queueRow${
                          isCurrent ? " is-current" : ""
                        }`}
                        onClick={() => {
                          if (onPlayQueued && sourceIndex >= 0) {
                            onPlayQueued(track, queueList, sourceIndex);
                          }
                        }}
                        title={
                          isCurrent
                            ? `Playing ${track.title || "song"}`
                            : `Play ${track.title || "song"}`
                        }
                      >
                        <span className="nowPlaying__queueIndex">
                          {isCurrent && playing ? (
                            <GraphicEqIcon />
                          ) : (
                            index + 1
                          )}
                        </span>
                        <CoverArt
                          className="nowPlaying__queueArt"
                          src={track.artwork}
                          alt=""
                          seed={track.id}
                        />
                        <span className="nowPlaying__queueInfo">
                          <strong>{track.title || "Untitled"}</strong>
                          <span>{track.artist || "Unknown artist"}</span>
                        </span>
                        {track.providerTag && isCurrent && (
                          <span className="nowPlaying__queueTagSmall">
                            {track.providerTag}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        ) : (
          <div className="nowPlaying__empty">
            <QueueMusicIcon />
            <h2>The stage is empty</h2>
            <p>Pick a track from Home or Search. It will play here.</p>
            <button
              type="button"
              className="btn btn--primary btn--small"
              onClick={onClose}
            >
              Back to music
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default NowPlaying;
