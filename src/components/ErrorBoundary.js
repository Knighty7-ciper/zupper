import React from "react";
import Brand from "./Brand";
import "./ErrorBoundary.css";

/**
 * Keeps a render error from turning the app into a blank screen. The library
 * lives in IndexedDB, so a reload brings every song back.
 */
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error, info) {
    try {
      window.localStorage.setItem(
        "zupper_last_error",
        JSON.stringify({
          message: String((error && error.message) || error || "Unknown error"),
          at: Date.now(),
        })
      );
    } catch (storageError) {
      // Logging is optional.
    }
    if (window.console && console.error) {
      console.error("Zupper screen error", error, info);
    }
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="crashScreen" role="alert">
        <span className="crashScreen__mark" aria-hidden="true">
          <Brand size="lg" wordmark={false} />
        </span>
        <span className="eyebrow">Zupper</span>
        <h1>Something went wrong.</h1>
        <p>Your songs, downloads and playlists are safe. Reload to continue.</p>
        <div className="crashScreen__actions">
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => window.location.reload()}
          >
            Reload Zupper
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={async () => {
              try {
                const registrations = await navigator.serviceWorker.getRegistrations();
                for (const registration of registrations) {
                  await registration.unregister();
                }
                if (window.caches) {
                  const keys = await window.caches.keys();
                  for (const key of keys) await window.caches.delete(key);
                }
              } catch (error) {
                // Reload still helps.
              }
              window.location.reload();
            }}
          >
            Fix and reload
          </button>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
