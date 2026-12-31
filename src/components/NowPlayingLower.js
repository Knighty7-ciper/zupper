import React, { useEffect, useMemo, useRef, useState } from "react";
import CoverArt from "./CoverArt";
import { getLyrics } from "../lib/lyrics";
import GraphicEqIcon from "@material-ui/icons/GraphicEq";
import QueueMusicIcon from "@material-ui/icons/QueueMusic";
import SubtitlesIcon from "@material-ui/icons/Subtitles";
import "./NowPlaying.css";

function NowPlayingLower({
  track,
  progress,
  lyricsEnabled,
  queueList,
  orderedQueue,
  localTrack,
  playing,
  onPlayQueued,
}) {
  const [tab, setTab] = useState("lyrics");
  const [lyrics, setLyrics] = useState({ loading: false, data: null });
  const [reloadKey, setReloadKey] = useState(0);
  const boxRef = useRef(null);
  const hasQueue = Boolean(localTrack && orderedQueue.length > 0);
  const title = (track && track.title) || "";
  const artist = (track && track.artist) || "";
  const duration = Number(track && track.duration) || 0;
  const trackKey = `${title}|${artist}|${Math.round(duration)}`;

  useEffect(() => {
    if (!lyricsEnabled) setTab("queue");
  }, [lyricsEnabled]);

  useEffect(() => {
    if (!lyricsEnabled || !title) {
      setLyrics({ loading: false, data: null });
      return undefined;
    }
    let cancelled = false;
    setLyrics({ loading: true, data: null });
    getLyrics({ title, artist, duration })
      .then((data) => {
        if (cancelled) return;
        setLyrics({ loading: false, data: data || null });
      })
      .catch(() => {
        if (!cancelled) setLyrics({ loading: false, data: { error: true } });
      });
    return () => {
      cancelled = true;
    };
  }, [lyricsEnabled, trackKey, title, artist, duration, reloadKey]);

  const synced = useMemo(
    () => (lyrics.data && lyrics.data.synced ? lyrics.data.synced : []),
    [lyrics.data]
  );
  const plain = useMemo(
    () => (lyrics.data && lyrics.data.plain ? lyrics.data.plain : []),
    [lyrics.data]
  );

  const activeIndex = useMemo(() => {
    if (!synced.length) return -1;
    const time = Math.max(0, Number(progress) || 0) + 0.35;
    let index = -1;
    for (let i = 0; i < synced.length; i += 1) {
      if (synced[i].time <= time) index = i;
      else break;
    }
    return index;
  }, [synced, progress]);

  useEffect(() => {
    if (tab !== "lyrics" || activeIndex < 0) return;
    const box = boxRef.current;
    if (!box) return;
    const line = box.querySelector(".lyricsLine.is-active");
    if (!line) return;
    const reduce =
      document.documentElement.getAttribute("data-motion") === "reduced" ||
      (window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    box.scrollTo({
      top:
        line.offsetTop - box.clientHeight / 2 + line.clientHeight / 2,
      behavior: reduce ? "auto" : "smooth",
    });
  }, [activeIndex, tab]);

  if (!hasQueue && !lyricsEnabled) return null;

  const showLyricsTab = lyricsEnabled;
  const showQueueTab = hasQueue;
  const activeTab = tab === "lyrics" && showLyricsTab ? "lyrics" : "queue";

  const renderLyrics = () => {
    if (lyrics.loading) {
      return (
        <div className="nowPlaying__lyrics is-loading" aria-label="Loading lyrics">
          <span className="lyricsSkeleton" />
          <span className="lyricsSkeleton lyricsSkeleton--wide" />
          <span className="lyricsSkeleton" />
          <span className="lyricsSkeleton lyricsSkeleton--short" />
          <span className="lyricsSkeleton lyricsSkeleton--wide" />
        </div>
      );
    }
    const data = lyrics.data;
    if (!data || data.error) {
      return (
        <div className="nowPlaying__lyricsMsg">
          <p>
            {data && data.error
              ? "Lyrics could not load right now."
              : "No lyrics found for this song."}
          </p>
          <div className="nowPlaying__lyricsBtns">
            <button
              type="button"
              className="nowPlaying__lyricsBtn"
              onClick={() => setReloadKey((value) => value + 1)}
            >
              Try again
            </button>
            {hasQueue && (
              <button
                type="button"
                className="nowPlaying__lyricsBtn"
                onClick={() => setTab("queue")}
              >
                Show queue
              </button>
            )}
          </div>
        </div>
      );
    }
    if (data.instrumental && !synced.length) {
      return (
        <div className="nowPlaying__lyricsMsg">
          <p>This song is instrumental.</p>
        </div>
      );
    }
    if (synced.length) {
      return (
        <div className="nowPlaying__lyrics" ref={boxRef}>
          {synced.map((line, index) => (
            <p
              key={`${line.time}-${index}`}
              className={`lyricsLine${
                index === activeIndex
                  ? " is-active"
                  : index < activeIndex
                  ? " is-past"
                  : ""
              }`}
            >
              {line.text}
            </p>
          ))}
          <span className="nowPlaying__lyricsPad" aria-hidden="true" />
        </div>
      );
    }
    if (plain.length) {
      return (
        <div className="nowPlaying__lyrics nowPlaying__lyrics--plain" ref={boxRef}>
          {plain.map((line, index) => (
            <p className="lyricsLine lyricsLine--plain" key={`${line}-${index}`}>
              {line}
            </p>
          ))}
        </div>
      );
    }
    return (
      <div className="nowPlaying__lyricsMsg">
        <p>No lyrics found for this song.</p>
      </div>
    );
  };

  return (
    <section className="nowPlaying__lower">
      <div className="nowPlaying__tabs" role="tablist" aria-label="Lyrics and queue">
        {showLyricsTab && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "lyrics"}
            className={`nowPlaying__tab${activeTab === "lyrics" ? " is-active" : ""}`}
            onClick={() => setTab("lyrics")}
          >
            <SubtitlesIcon />
            <span>Lyrics</span>
            {synced.length > 0 && <i>Synced</i>}
          </button>
        )}
        {showQueueTab && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "queue"}
            className={`nowPlaying__tab${activeTab === "queue" ? " is-active" : ""}`}
            onClick={() => setTab("queue")}
          >
            <QueueMusicIcon />
            <span>Up next</span>
            <i>{orderedQueue.length}</i>
          </button>
        )}
      </div>

      {activeTab === "lyrics"
        ? renderLyrics()
        : showQueueTab && (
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
                      {isCurrent && playing ? <GraphicEqIcon /> : index + 1}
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
                  </button>
                );
              })}
            </div>
          )}
    </section>
  );
}

export default NowPlayingLower;
