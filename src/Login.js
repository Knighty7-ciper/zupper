import React from "react";
import Brand from "./components/Brand";
import { accessUrl, openSpotifyAuth, redirectUri } from "./spotify";
import ArrowForwardIcon from "@material-ui/icons/ArrowForward";
import OfflineBoltIcon from "@material-ui/icons/OfflineBolt";
import FavoriteIcon from "@material-ui/icons/Favorite";
import MusicNoteIcon from "@material-ui/icons/MusicNote";
import SearchIcon from "@material-ui/icons/Search";
import ErrorOutlineIcon from "@material-ui/icons/ErrorOutline";
import "./Login.css";

function Login({ onOffline, authError }) {
  return (
    <div className="login">
      <div className="login__glow login__glow--one" aria-hidden="true" />
      <div className="login__glow login__glow--two" aria-hidden="true" />
      <div className="login__rings" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>

      <div className="login__panel">
        <section className="login__intro">
          <Brand size="xl" tagline />
          <span className="eyebrow login__eyebrow">MUSIC IN MOTION</span>
          <h1>
            Find it. Play it.
            <br />
            <span>Keep it forever.</span>
          </h1>
          <p className="login__copy">
            Zupper is a music player built for the way you listen. Search
            several public music catalogs, download full songs to your Downloads
            folder, and bring your local files and Spotify along.
          </p>
          <ul className="login__features">
            <li>
              <span className="login__featureIcon">
                <SearchIcon />
              </span>
              <span>
                <strong>Find any song</strong>
                <small>
                  Play from Zupper Music, then download in high quality when
                  you want it offline.
                </small>
              </span>
            </li>
            <li>
              <span className="login__featureIcon">
                <FavoriteIcon />
              </span>
              <span>
                <strong>Your own Downloads folder</strong>
                <small>
                  Songs save to Downloads/Zupper Music, ready for offline
                  listening.
                </small>
              </span>
            </li>
            <li>
              <span className="login__featureIcon">
                <MusicNoteIcon />
              </span>
              <span>
                <strong>Spotify when you want it</strong>
                <small>
                  Connect for playlists, Discover Weekly and remote playback.
                </small>
              </span>
            </li>
          </ul>
        </section>

        <section className="login__card">
          <span className="eyebrow">WELCOME TO ZUPPER</span>
          <h2>Start listening</h2>
          <p className="login__cardCopy">
            Open Zupper right away. No account needed. Connect Spotify only if
            you want your playlists and Discover Weekly.
          </p>

          {authError && (
            <div className="login__error" role="alert">
              <ErrorOutlineIcon />
              <span>{authError}</span>
            </div>
          )}

          <button
            type="button"
            className="btn btn--primary btn--block login__button"
            onClick={onOffline}
          >
            <OfflineBoltIcon />
            Open Zupper
            <ArrowForwardIcon />
          </button>
          <a
            className="btn btn--ghost btn--block login__button"
            href={accessUrl || "#"}
            onClick={(event) => {
              event.preventDefault();
              openSpotifyAuth();
            }}
          >
            Continue with Spotify
          </a>

          <div className="login__divider">
            <span>Everything in one player</span>
          </div>

          <div className="login__pills">
            <span>Multiple music catalogs</span>
            <span>Downloads folder</span>
            <span>Offline listening</span>
            <span>Local files</span>
            <span>Background controls</span>
            <span>Automatic updates</span>
          </div>

          <p className="login__fineprint">
            Spotify playback needs a Spotify account, Premium for remote
            control, and an active Spotify device. Spotify also needs your own
            free Spotify Developer Client ID. Use redirect URI {redirectUri} in
            your Spotify app settings. Zupper Music and local files work without
            Spotify.
          </p>
        </section>
      </div>
    </div>
  );
}

export default Login;
