import React, { useEffect } from "react";
import CloseIcon from "@material-ui/icons/Close";
import SearchIcon from "@material-ui/icons/Search";
import GraphicEqIcon from "@material-ui/icons/GraphicEq";
import LibraryMusicIcon from "@material-ui/icons/LibraryMusic";
import SystemUpdateAltIcon from "@material-ui/icons/SystemUpdateAlt";
import { useStateValue } from "../StateProvider";
import { showToast } from "./Toast";
import { APP_VERSION } from "../lib/appUpdate";
import { clearCatalogCache } from "../lib/catalog";
import { clearLyricsCache } from "../lib/lyrics";
import { formatBytes } from "../lib/media";
import { accessUrl, isSpotifyConfigured, openSpotifyAuth } from "../spotify";
import "./SettingsSheet.css";

const ACCENTS = [
  { id: "lime", name: "Acid lime", color: "#d8ff4f" },
  { id: "coral", name: "Signal coral", color: "#ff8a6c" },
  { id: "lilac", name: "Sleeve lilac", color: "#c9b8ff" },
  { id: "mint", name: "Cool mint", color: "#7defd2" },
];

function Toggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`settings__switch${checked ? " is-on" : ""}`}
      onClick={() => onChange(!checked)}
    >
      <span />
    </button>
  );
}

function SettingsSheet({ open, onClose, update, onLogout, onNavigate }) {
  const [{ settings, localTracks, token }, dispatch] = useStateValue();
  const active = settings || {};

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const spotifyReady = isSpotifyConfigured();
  const offlineSize = (localTracks || []).reduce(
    (sum, track) => sum + (track.size || 0),
    0
  );
  const setSetting = (key, value) =>
    dispatch({ type: "SET_SETTING", key, value });

  return (
    <div className="settings" role="dialog" aria-modal="true" aria-label="Settings">
      <button
        type="button"
        className="settings__backdrop"
        onClick={onClose}
        aria-label="Close settings"
        tabIndex={-1}
      />
      <aside className="settings__panel">
        <header className="settings__head">
          <h2>Settings</h2>
          <button
            type="button"
            className="settings__close"
            onClick={onClose}
            aria-label="Close settings"
          >
            <CloseIcon />
          </button>
        </header>

        <div className="settings__scroll">
          <section className="settings__section">
            <h3>Look</h3>
            <div className="settings__accents" role="group" aria-label="Accent colour">
              {ACCENTS.map((accent) => {
                const selected = (active.accent || "lime") === accent.id;
                return (
                  <button
                    type="button"
                    key={accent.id}
                    className={`settings__accent${selected ? " is-active" : ""}`}
                    onClick={() => setSetting("accent", accent.id)}
                    aria-pressed={selected}
                    title={accent.name}
                  >
                    <i style={{ background: accent.color }} aria-hidden="true" />
                    <span>{accent.name}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="settings__section">
            <h3>Player</h3>
            <div className="settings__row">
              <strong>Synced lyrics</strong>
              <Toggle
                checked={active.lyrics !== false}
                onChange={(value) => setSetting("lyrics", value)}
                label="Synced lyrics"
              />
            </div>
            <div className="settings__row">
              <strong>Reduce motion</strong>
              <Toggle
                checked={Boolean(active.reduceMotion)}
                onChange={(value) => setSetting("reduceMotion", value)}
                label="Reduce motion"
              />
            </div>
          </section>

          <section className="settings__section">
            <h3>Storage</h3>
            <div className="settings__stats">
              <div>
                <strong>{(localTracks || []).length}</strong>
                <span>Songs</span>
              </div>
              <div>
                <strong>{formatBytes(offlineSize)}</strong>
                <span>Size</span>
              </div>
            </div>
            <div className="settings__actions">
              <button
                type="button"
                className="settings__action"
                onClick={() => {
                  clearCatalogCache();
                  showToast(dispatch, "Search cache cleared.", "success");
                }}
              >
                <SearchIcon />
                Clear search cache
              </button>
              <button
                type="button"
                className="settings__action"
                onClick={() => {
                  clearLyricsCache();
                  showToast(dispatch, "Lyric cache cleared.", "success");
                }}
              >
                <GraphicEqIcon />
                Clear lyric cache
              </button>
              {onNavigate && (
                <button
                  type="button"
                  className="settings__action"
                  onClick={() => onNavigate("library", "all")}
                >
                  <LibraryMusicIcon />
                  Open library
                </button>
              )}
            </div>
          </section>

          {spotifyReady && (
            <section className="settings__section">
              <h3>Spotify</h3>
              <div className="settings__row">
                <strong>Spotify</strong>
                {token ? (
                  <button
                    type="button"
                    className="btn btn--ghost btn--small"
                    onClick={onLogout}
                  >
                    Disconnect
                  </button>
                ) : (
                  <a
                    className="btn btn--primary btn--small"
                    href={accessUrl || "#"}
                    onClick={(event) => {
                      event.preventDefault();
                      openSpotifyAuth();
                    }}
                  >
                    Connect
                  </a>
                )}
              </div>
            </section>
          )}

          <section className="settings__section">
            <h3>Updates</h3>
            <div className="settings__row">
              <strong>Version {APP_VERSION}</strong>
              {update && update.canCheckUpdates && update.checkNow && (
                <button
                  type="button"
                  className="btn btn--ghost btn--small"
                  onClick={update.checkNow}
                  disabled={Boolean(update.installing)}
                >
                  <SystemUpdateAltIcon />
                  {update.installing
                    ? `${Math.round(update.progress || 0)}%`
                    : "Check"}
                </button>
              )}
            </div>
            {update && update.webReady && update.applyWebUpdate && (
              <button
                type="button"
                className="btn btn--primary btn--small btn--block"
                onClick={update.applyWebUpdate}
              >
                Restart to finish the update
              </button>
            )}
          </section>

          <section className="settings__section">
            <h3>About</h3>
            <div className="settings__links">
              <a href="privacy.html" target="_blank" rel="noopener noreferrer">
                Privacy policy
              </a>
              <a
                href="https://github.com/Knighty7-ciper/zupper"
                target="_blank"
                rel="noopener noreferrer"
              >
                GitHub
              </a>
              <a
                href="https://github.com/Knighty7-ciper/zupper/releases"
                target="_blank"
                rel="noopener noreferrer"
              >
                Releases
              </a>
            </div>
          </section>
        </div>

        <footer className="settings__foot">Version {APP_VERSION}</footer>
      </aside>
    </div>
  );
}

export default SettingsSheet;
