import React from "react";
import Brand from "./components/Brand";
import { accessUrl } from "./spotify";
import ArrowForwardIcon from "@material-ui/icons/ArrowForward";
import OfflineBoltIcon from "@material-ui/icons/OfflineBolt";
import FolderOpenIcon from "@material-ui/icons/FolderOpen";
import CloudDownloadIcon from "@material-ui/icons/CloudDownload";
import MusicNoteIcon from "@material-ui/icons/MusicNote";
import ErrorOutlineIcon from "@material-ui/icons/ErrorOutline";
import "./Login.css";

function Login({ onOffline, authError }) {
  return (
    <div className="login">
      <div className="login__glow login__glow--one" aria-hidden="true" />
      <div className="login__glow login__glow--two" aria-hidden="true" />
      <div className="login__panel">
        <section className="login__intro">
          <Brand size="xl" tagline />
          <span className="eyebrow login__eyebrow">OFFLINE-FIRST MUSIC</span>
          <h1>
            Your music.
            <br />
            <span>No signal needed.</span>
          </h1>
          <p className="login__copy">
            Zupper keeps Spotify, local files and GitHub music in one player.
            Download songs for offline listening, or play what is already on
            this device.
          </p>
          <ul className="login__features">
            <li>
              <span className="login__featureIcon">
                <FolderOpenIcon />
              </span>
              <span>
                <strong>Play local music</strong>
                <small>MP3, WAV, OGG, M4A, FLAC, AAC and OPUS files.</small>
              </span>
            </li>
            <li>
              <span className="login__featureIcon">
                <CloudDownloadIcon />
              </span>
              <span>
                <strong>Save GitHub tracks offline</strong>
                <small>Load a public repo and download tracks to this device.</small>
              </span>
            </li>
            <li>
              <span className="login__featureIcon">
                <MusicNoteIcon />
              </span>
              <span>
                <strong>Keep your Spotify</strong>
                <small>Discover Weekly, playlists and remote playback stay here.</small>
              </span>
            </li>
          </ul>
        </section>

        <section className="login__card">
          <span className="eyebrow">WELCOME</span>
          <h2>Start listening</h2>
          <p className="login__cardCopy">
            Spotify is optional. Open Zupper offline to play local and
            downloaded music with no account.
          </p>

          {authError && (
            <div className="login__error" role="alert">
              <ErrorOutlineIcon />
              <span>{authError}</span>
            </div>
          )}

          <a className="btn btn--primary btn--block login__button" href={accessUrl}>
            Continue with Spotify
            <ArrowForwardIcon />
          </a>
          <button
            type="button"
            className="btn btn--ghost btn--block login__button"
            onClick={onOffline}
          >
            <OfflineBoltIcon />
            Open Zupper offline
          </button>

          <div className="login__divider">
            <span>Ready on day one</span>
          </div>

          <div className="login__pills">
            <span>Local files</span>
            <span>GitHub downloads</span>
            <span>Offline playback</span>
            <span>Capacitor ready</span>
          </div>

          <p className="login__fineprint">
            Spotify playback needs a Spotify account, Premium for remote
            control and an active Spotify device. Local and downloaded music
            plays without Spotify.
          </p>
        </section>
      </div>
    </div>
  );
}

export default Login;
