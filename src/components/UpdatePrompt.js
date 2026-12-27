import React, { useEffect, useState } from "react";
import CloseIcon from "@material-ui/icons/Close";
import SystemUpdateAltIcon from "@material-ui/icons/SystemUpdateAlt";
import "./UpdatePrompt.css";

function UpdatePrompt({ update }) {
  const [dismissed, setDismissed] = useState(false);
  const showNative = update.isAndroidNative && Boolean(update.nativeUpdate);
  const showWeb = !showNative && update.webReady;
  const versionKey = showNative
    ? update.nativeUpdate.version
    : showWeb
    ? "web"
    : "";

  useEffect(() => {
    setDismissed(false);
  }, [versionKey]);

  if (!showNative && !showWeb) return null;
  if (dismissed) return null;

  const handleInstall = () => {
    if (update.installing) return;
    if (showNative) update.applyNativeUpdate();
    else update.applyWebUpdate();
  };

  const percent = Math.max(0, Math.min(100, Number(update.progress) || 0));

  return (
    <div className="updatePrompt" role="status" aria-live="polite">
      <span className="updatePrompt__icon" aria-hidden="true">
        <SystemUpdateAltIcon />
      </span>
      <div className="updatePrompt__content">
        <strong className="updatePrompt__title">
          {showNative
            ? "Update available"
            : "A new version of Zupper is ready"}
        </strong>
        <span className="updatePrompt__sub">
          {showNative
            ? update.installing
              ? `Downloading update… ${percent}%`
              : `Version ${update.nativeUpdate.version} is ready to install.`
            : "Restart to apply the latest fixes and features."}
        </span>
        {showNative && update.installing && (
          <span className="updatePrompt__track" aria-hidden="true">
            <span
              className="updatePrompt__bar"
              style={{ width: `${Math.max(4, percent)}%` }}
            />
          </span>
        )}
      </div>
      <button
        type="button"
        className="btn btn--primary btn--small updatePrompt__action"
        onClick={handleInstall}
        disabled={update.installing}
      >
        {showNative
          ? update.installing
            ? `${percent}%`
            : "Install"
          : "Restart"}
      </button>
      <button
        type="button"
        className="updatePrompt__close"
        aria-label="Dismiss update notice"
        onClick={() => setDismissed(true)}
      >
        <CloseIcon />
      </button>
    </div>
  );
}

export default UpdatePrompt;
