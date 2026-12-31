import React, { useRef } from "react";
import { Avatar } from "@material-ui/core";
import SearchIcon from "@material-ui/icons/Search";
import CloseIcon from "@material-ui/icons/Close";
import SettingsIcon from "@material-ui/icons/Settings";
import { useStateValue } from "./StateProvider";
import Brand from "./components/Brand";
import { accessUrl, isSpotifyConfigured, openSpotifyAuth } from "./spotify";
import "./Header.css";

function Header({ onOpenSettings }) {
  const [{ searchQuery, view, token, user, localTracks }, dispatch] =
    useStateValue();
  const inputRef = useRef(null);
  const spotifyReady = isSpotifyConfigured();

  const handleChange = (event) => {
    const query = event.target.value;
    dispatch({ type: "SET_SEARCH_QUERY", query });
    if (view !== "search") {
      dispatch({ type: "SET_VIEW", view: "search" });
    }
  };

  const clearSearch = () => {
    dispatch({ type: "SET_SEARCH_QUERY", query: "" });
    if (inputRef.current) inputRef.current.focus();
  };

  const avatarSrc =
    user && user.images && user.images[0] ? user.images[0].url : undefined;
  const displayName = (user && (user.display_name || user.id)) || "Spotify";

  return (
    <header className="header">
      <button
        type="button"
        className="header__brandMobile"
        onClick={() => dispatch({ type: "SET_VIEW", view: "home" })}
        aria-label="Zupper home"
        title="Zupper home"
      >
        <Brand size="sm" wordmark={false} />
      </button>
      <div className="header__left">
        <SearchIcon className="header__searchIcon" aria-hidden="true" />
        <input
          ref={inputRef}
          type="text"
          value={searchQuery}
          onChange={handleChange}
          placeholder="Search songs, artists"
          aria-label="Search songs, artists and albums"
          autoComplete="off"
          spellCheck="false"
        />
        {searchQuery && (
          <button
            type="button"
            className="header__clear"
            onClick={clearSearch}
            aria-label="Clear search"
          >
            <CloseIcon />
          </button>
        )}
      </div>

      <div className="header__right">
        {onOpenSettings && (
          <button
            type="button"
            className="header__settings iconBtn"
            onClick={onOpenSettings}
            aria-label="Open settings"
            title="Settings"
          >
            <SettingsIcon />
          </button>
        )}
        <div
          className="header__status"
          title={
            token
              ? "Spotify account linked"
              : "Search and play music. No account needed."
          }
        >
          <span
            className={`statusDot ${token ? "statusDot--on" : "statusDot--idle"}`}
            aria-hidden="true"
          />
          {token
            ? "Spotify connected"
            : localTracks.length
            ? `${localTracks.length} ${
                localTracks.length === 1 ? "song" : "songs"
              } offline`
            : "No account needed"}
        </div>

        {token && (
          <div className="header__user" title={displayName}>
            <Avatar className="header__avatar" alt={displayName} src={avatarSrc}>
              {displayName.charAt(0).toUpperCase()}
            </Avatar>
            <span className="header__userName">{displayName}</span>
          </div>
        )}

        {!token && spotifyReady && (
          <a
            className="btn btn--primary btn--small header__connect"
            href={accessUrl || "#"}
            onClick={(event) => {
              event.preventDefault();
              openSpotifyAuth();
            }}
          >
            <span className="header__connectFull">Connect Spotify</span>
            <span className="header__connectShort">Connect</span>
          </a>
        )}
      </div>
    </header>
  );
}

export default Header;
