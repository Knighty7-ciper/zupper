import React from "react";
import Brand from "./components/Brand";
import { accessUrl, isSpotifyConfigured, openSpotifyAuth } from "./spotify";
import ArrowForwardIcon from "@material-ui/icons/ArrowForward";
import OfflineBoltIcon from "@material-ui/icons/OfflineBolt";
import CloudDownloadIcon from "@material-ui/icons/CloudDownload";
import DevicesIcon from "@material-ui/icons/Devices";
import SearchIcon from "@material-ui/icons/Search";
import ErrorOutlineIcon from "@material-ui/icons/ErrorOutline";
import "./Login.css";

function Login({ onOffline, authError }) {
  const spotifyReady = isSpotifyConfigured();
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
            A quiet music player for the way you listen. Search songs from
            around the world, play them with lyrics, and keep them offline.
          </p>
          <ul className="login__features">
            <li>
              <span className="login__featureIcon">
                <SearchIcon />
              </span>
              <span>
                <strong>Find any song</strong>
                <small>
                  Search one list from several catalogs and press play.
                </small>
              </span>
            </li>
            <li>
              <span className="login__featureIcon">
                <CloudDownloadIcon />
              </span>
              <span>
                <strong>Keep it offline</strong>
                <small>
                  Save songs to Downloads/Zupper Music or add your own files.
                </small>
              </span>
            </li>
            <li>
              <span className="login__featureIcon">
                <DevicesIcon />
              </span>
              <span>
                <strong>Fits every screen</strong>
                <small>
                  Small phones, tablets and wide monitors. Synced lyrics
                  included.
                </small>
              </span>
            </li>
          </ul>
        </section>

        <section className="login__card">
          <span className="eyebrow">WELCOME TO ZUPPER</span>
          <h2>Start listening</h2>
          <p className="login__cardCopy">
            Open Zupper right away. No account needed.
            {spotifyReady
              ? " You can also connect Spotify for your playlists."
              : ""}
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
          {spotifyReady && (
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
          )}

          <div className="login__divider">
            <span>Everything in one player</span>
          </div>

          <div className="login__pills">
            <span>No ads</span>
            <span>No account</span>
            <span>Synced lyrics</span>
            <span>Offline listening</span>
            <span>Local files</span>
            <span>Every screen</span>
          </div>
        </section>
      </div>
    </div>
  );
}

export default Login;
