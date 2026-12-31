import React from "react";
import CoverArt from "./CoverArt";
import GraphicEqIcon from "@material-ui/icons/GraphicEq";
import "./NowPlaying.css";

function NowPlayingLower({
  queueList,
  orderedQueue,
  localTrack,
  playing,
  onPlayQueued,
}) {
  if (!localTrack || !orderedQueue.length) return null;

  return (
    <section className="nowPlaying__lower">
      <div className="nowPlaying__tabs" role="tablist" aria-label="Up next">
        <button
          type="button"
          role="tab"
          aria-selected="true"
          className="nowPlaying__tab is-active"
        >
          <GraphicEqIcon />
          <span>Up next</span>
          <i>{orderedQueue.length}</i>
        </button>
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
              className={`nowPlaying__queueRow${isCurrent ? " is-current" : ""}`}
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
    </section>
  );
}

export default NowPlayingLower;
