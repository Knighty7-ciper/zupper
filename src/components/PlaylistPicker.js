import React, { useEffect, useState } from "react";
import { useStateValue } from "../StateProvider";
import { showToast } from "./Toast";
import { newPlaylistId, sameTrack, snapshotForPlaylist } from "../lib/playlists";
import PlaylistAddIcon from "@material-ui/icons/PlaylistAdd";
import CloseIcon from "@material-ui/icons/Close";
import CheckIcon from "@material-ui/icons/Check";
import "./PlaylistPicker.css";

function PlaylistPicker({ track, onClose }) {
  const [{ userPlaylists }, dispatch] = useStateValue();
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!track) return undefined;
    setName("");
    setError("");
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [track, onClose]);

  if (!track) return null;
  const snapshot = snapshotForPlaylist(track);
  const playlists = userPlaylists || [];

  const addTo = (playlist) => {
    const alreadyIn = (playlist.tracks || []).some((item) =>
      sameTrack(item, snapshot)
    );
    if (alreadyIn) {
      showToast(
        dispatch,
        `"${snapshot.title}" is already in "${playlist.name}".`,
        "info"
      );
      onClose();
      return;
    }
    dispatch({
      type: "ADD_TRACK_TO_PLAYLIST",
      playlistId: playlist.id,
      track: snapshot,
    });
    showToast(
      dispatch,
      `Added "${snapshot.title}" to "${playlist.name}".`,
      "success"
    );
    onClose();
  };

  const createAndAdd = (event) => {
    event.preventDefault();
    const clean = name.trim();
    if (!clean) {
      setError("Give your playlist a name.");
      return;
    }
    const id = newPlaylistId();
    dispatch({ type: "CREATE_USER_PLAYLIST", id, name: clean });
    dispatch({
      type: "ADD_TRACK_TO_PLAYLIST",
      playlistId: id,
      track: snapshot,
    });
    showToast(dispatch, `Created "${clean}" and added "${snapshot.title}".`, "success");
    onClose();
  };

  return (
    <div
      className="playlistPicker"
      role="dialog"
      aria-modal="true"
      aria-label="Add song to playlist"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="playlistPicker__panel">
        <header className="playlistPicker__head">
          <div>
            <span className="eyebrow">Add to playlist</span>
            <h2>{snapshot.title}</h2>
            <p>{snapshot.artist}</p>
          </div>
          <button
            type="button"
            className="playlistPicker__close"
            onClick={onClose}
            aria-label="Close"
            title="Close"
          >
            <CloseIcon />
          </button>
        </header>

        <div className="playlistPicker__list">
          {playlists.length ? (
            playlists.map((playlist) => {
              const contains = (playlist.tracks || []).some((item) =>
                sameTrack(item, snapshot)
              );
              return (
                <button
                  type="button"
                  key={playlist.id}
                  className={`playlistPicker__item${
                    contains ? " is-added" : ""
                  }`}
                  onClick={() => addTo(playlist)}
                >
                  <span className="playlistPicker__icon">
                    {contains ? <CheckIcon /> : <PlaylistAddIcon />}
                  </span>
                  <span className="playlistPicker__itemText">
                    <strong>{playlist.name}</strong>
                    <span>
                      {(playlist.tracks || []).length}{" "}
                      {(playlist.tracks || []).length === 1 ? "song" : "songs"}
                      {contains ? " · already added" : ""}
                    </span>
                  </span>
                </button>
              );
            })
          ) : (
            <p className="playlistPicker__empty">
              No playlists yet. Make your first one below.
            </p>
          )}
        </div>

        <form className="playlistPicker__create" onSubmit={createAndAdd}>
          <label htmlFor="playlistPickerName">New playlist</label>
          <div className="playlistPicker__formRow">
            <input
              id="playlistPickerName"
              type="text"
              value={name}
              maxLength={60}
              placeholder="Playlist name"
              onChange={(event) => {
                setName(event.target.value);
                if (error) setError("");
              }}
              autoComplete="off"
            />
            <button
              type="submit"
              className="btn btn--primary btn--small"
              disabled={!name.trim()}
            >
              Create
            </button>
          </div>
          {error && <p className="playlistPicker__error">{error}</p>}
        </form>
      </div>
    </div>
  );
}

export default PlaylistPicker;
