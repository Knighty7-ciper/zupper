import React, { useEffect, useRef, useState } from "react";
import Brand from "./Brand";
import "./UpdatePrompt.css";

const NOTES = ["♪", "♫", "♬", "♪", "♫"];

function UpdatePrompt({ update }) {
  const [dismissed, setDismissed] = useState(false);
  const autoRef = useRef("");
  const showNative = update.isAndroidNative && Boolean(update.nativeUpdate);
  const showWeb = !showNative && update.webReady;
  const nativeVersion =
    showNative && update.nativeUpdate ? update.nativeUpdate.version : "";
  const versionKey = showNative ? nativeVersion : showWeb ? "web" : "";
  const { installing, applyNativeUpdate, applyWebUpdate } = update;

  useEffect(() => {
    setDismissed(false);
  }, [versionKey]);

  // Android APK builds install the new version by themselves. The user only
  // confirms the system install screen; Zupper opens again with all songs,
  // downloads, playlists and settings still on the device.
  useEffect(() => {
    if (!showNative || !nativeVersion || installing) return;
    if (autoRef.current === nativeVersion) return;
    autoRef.current = nativeVersion;
    applyNativeUpdate();
  }, [showNative, nativeVersion, installing, applyNativeUpdate]);

  if (!showNative && !showWeb) return null;
  if (dismissed) return null;

  const percent = Math.max(0, Math.min(100, Number(update.progress) || 0));
  const busy = showNative && installing;
  const title = showNative
    ? `Zupper ${nativeVersion}`
    : "A new Zupper is ready";
  const subtitle = showNative
    ? "The update installs on this phone. Your songs, downloads and playlists stay safe."
    : "Restart Zupper to load the new version. Nothing is lost.";

  const handleAction = () => {
    if (busy) return;
    if (showNative) applyNativeUpdate();
    else applyWebUpdate();
  };

  return (
    <div
      className="updateHolo"
      role="dialog"
      aria-modal="true"
      aria-label="Zupper update"
    >
      <div className="updateHolo__backdrop" aria-hidden="true" />
      <div className={`updateHolo__panel${busy ? " is-busy" : ""}`}>
        <div className="updateHolo__holo" aria-hidden="true">
          <span className="updateHolo__aura" />
          <span className="updateHolo__ring updateHolo__ring--a" />
          <span className="updateHolo__ring updateHolo__ring--b" />
          <span className="updateHolo__ring updateHolo__ring--c" />
          <span className="updateHolo__core">
            <Brand size="lg" wordmark={false} />
          </span>
          <span className="updateHolo__eq">
            <i />
            <i />
            <i />
            <i />
            <i />
          </span>
          <span className="updateHolo__notes">
            {NOTES.map((note, index) => (
              <span key={index}>{note}</span>
            ))}
          </span>
        </div>

        <span className="eyebrow">Music hologram</span>
        <h2 className="updateHolo__title">{title}</h2>
        <p className="updateHolo__sub">{subtitle}</p>

        {busy && (
          <>
            <div
              className="updateHolo__progress"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              aria-label="Update download progress"
            >
              <span
                className="updateHolo__bar"
                style={{ width: `${Math.max(6, percent)}%` }}
              />
            </div>
            <span className="updateHolo__percent">
              Downloading update… {percent}%
            </span>
          </>
        )}

        {showNative && !busy && (
          <span className="updateHolo__hint">
            Confirm the install on the next screen. Zupper opens again by
            itself.
          </span>
        )}

        <div className="updateHolo__actions">
          <button
            type="button"
            className="btn btn--primary btn--small"
            onClick={handleAction}
            disabled={busy}
          >
            {showNative
              ? busy
                ? `${percent}%`
                : "Update now"
              : "Restart now"}
          </button>
          {!busy && (
            <button
              type="button"
              className="btn btn--ghost btn--small"
              onClick={() => setDismissed(true)}
            >
              Later
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default UpdatePrompt;
