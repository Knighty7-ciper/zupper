import { useCallback, useEffect, useRef, useState } from "react";
import { Capacitor, registerPlugin } from "@capacitor/core";

export const APP_VERSION = "1.10.1";

const RELEASE_API =
  "https://api.github.com/repos/Knighty7-ciper/zupper/releases/latest";
const RELEASE_CACHE_KEY = "zupper_update_cache_v1";
const RELEASE_CACHE_MS = 10 * 60 * 1000;

const AppUpdater = registerPlugin("AppUpdater");

function isAndroidNative() {
  try {
    return (
      Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android"
    );
  } catch (error) {
    return false;
  }
}

function hasNativeUpdater() {
  // The Play build does not register AppUpdater and has no install permission.
  if (!isAndroidNative()) return false;
  try {
    return Capacitor.isPluginAvailable("AppUpdater");
  } catch (error) {
    return false;
  }
}

function cleanVersion(value) {
  return String(value || "")
    .trim()
    .replace(/^v/i, "")
    .split(/[-\s+]/)[0];
}

function versionParts(value) {
  return cleanVersion(value)
    .split(".")
    .map((part) => parseInt(part, 10) || 0);
}

export function isNewerVersion(candidate, current) {
  const next = versionParts(candidate);
  const now = versionParts(current);
  const length = Math.max(next.length, now.length);
  for (let index = 0; index < length; index += 1) {
    const a = next[index] || 0;
    const b = now[index] || 0;
    if (a > b) return true;
    if (a < b) return false;
  }
  return false;
}

function readReleaseCache() {
  try {
    const raw = window.localStorage.getItem(RELEASE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.savedAt || !parsed.release) return null;
    if (Date.now() - parsed.savedAt > RELEASE_CACHE_MS) return null;
    return parsed.release;
  } catch (error) {
    return null;
  }
}

function writeReleaseCache(release) {
  try {
    window.localStorage.setItem(
      RELEASE_CACHE_KEY,
      JSON.stringify({ savedAt: Date.now(), release })
    );
  } catch (error) {
    // Cache is optional.
  }
}

async function getInstalledVersion() {
  if (!isAndroidNative()) return APP_VERSION;
  try {
    const info = await AppUpdater.getVersion();
    if (info && info.versionName) return info.versionName;
  } catch (error) {
    // Fall back to the bundled version if the bridge is unavailable.
  }
  return APP_VERSION;
}

async function fetchLatestRelease(force = false) {
  if (!force) {
    const cached = readReleaseCache();
    if (cached) return cached;
  }
  let response;
  try {
    response = await fetch(RELEASE_API, {
      headers: { Accept: "application/vnd.github+json" },
      cache: "no-store",
    });
  } catch (error) {
    throw new Error("Could not check for updates. Check your connection.");
  }
  if (!response.ok) {
    throw new Error("Could not check for updates right now.");
  }
  const data = await response.json();
  const assets = Array.isArray(data && data.assets) ? data.assets : [];
  const apk =
    assets.find((asset) => /\.apk$/i.test(asset.name || "")) ||
    assets.find(
      (asset) => asset.content_type === "application/vnd.android.package-archive"
    );
  if (!apk || !apk.browser_download_url) {
    throw new Error("No update package is available yet.");
  }
  const release = {
    version: cleanVersion(data.tag_name || data.name),
    name: data.name || data.tag_name || "Zupper update",
    notes: data.body || "",
    url: apk.browser_download_url,
    size: apk.size || 0,
    publishedAt: data.published_at || null,
    releaseUrl: data.html_url || null,
  };
  writeReleaseCache(release);
  return release;
}

function delay(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export function useAppUpdate(onNotify) {
  const [webReady, setWebReady] = useState(false);
  const [nativeUpdate, setNativeUpdate] = useState(null);
  const [installing, setInstalling] = useState(false);
  const [progress, setProgress] = useState(0);
  const webReadyRef = useRef(false);
  const notifyRef = useRef(onNotify);
  notifyRef.current = onNotify;

  const notify = useCallback((message, tone = "info") => {
    if (notifyRef.current) notifyRef.current(message, tone);
  }, []);

  const markWebReady = useCallback(() => {
    if (webReadyRef.current) return;
    webReadyRef.current = true;
    setWebReady(true);
  }, []);

  // Listen for web/PWA service worker updates.
  useEffect(() => {
    if (isAndroidNative()) return undefined;
    if (
      typeof navigator === "undefined" ||
      !("serviceWorker" in navigator)
    ) {
      return undefined;
    }
    let cancelled = false;
    const handleReadyEvent = () => {
      if (!cancelled) markWebReady();
    };
    window.addEventListener("zupper:update-ready", handleReadyEvent);

    const probe = async () => {
      try {
        const registration = await navigator.serviceWorker.getRegistration();
        if (cancelled || !registration) return;
        if (registration.waiting && navigator.serviceWorker.controller) {
          markWebReady();
          return;
        }
        await registration.update();
      } catch (error) {
        // Offline checks simply wait for the next try.
      }
    };

    const timer = window.setTimeout(probe, 2500);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") probe();
    }, 60000);
    const onVisibility = () => {
      if (document.visibilityState === "visible") probe();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("zupper:update-ready", handleReadyEvent);
    };
  }, [markWebReady]);

  const checkNativeUpdate = useCallback(async (force = false) => {
    if (!isAndroidNative()) return "unsupported";
    if (!hasNativeUpdater()) return "store";
    try {
      const current = await getInstalledVersion();
      const latest = await fetchLatestRelease(force);
      if (latest && isNewerVersion(latest.version, current)) {
        setNativeUpdate(latest);
        return "available";
      }
      setNativeUpdate(null);
      return "latest";
    } catch (error) {
      return "error";
    }
  }, []);

  // Listen for download progress and check for app updates on Android APK builds.
  useEffect(() => {
    if (!hasNativeUpdater()) return undefined;
    let cancelled = false;
    let listenerHandle = null;

    Promise.resolve()
      .then(() =>
        AppUpdater.addListener("downloadProgress", (data) => {
          if (cancelled) return;
          const percent = Math.max(
            0,
            Math.min(100, Number(data && data.percent) || 0)
          );
          setProgress(percent);
        })
      )
      .then((handle) => {
        if (cancelled) {
          if (handle && handle.remove) handle.remove();
        } else {
          listenerHandle = handle;
        }
      })
      .catch(() => {});

    const initial = window.setTimeout(() => {
      checkNativeUpdate(false);
    }, 1800);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") checkNativeUpdate(false);
    }, 30 * 60 * 1000);
    const onVisibility = () => {
      if (document.visibilityState === "visible") checkNativeUpdate(false);
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      window.clearTimeout(initial);
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
      if (listenerHandle && listenerHandle.remove) {
        try {
          listenerHandle.remove();
        } catch (error) {
          // Listener may already be gone.
        }
      }
    };
  }, [checkNativeUpdate]);

  const checkNow = useCallback(async () => {
    if (isAndroidNative()) {
      if (!hasNativeUpdater()) {
        notify("Updates for this build come from Google Play.", "info");
        return "store";
      }
      const result = await checkNativeUpdate(true);
      if (result === "available") {
        notify("A new update is ready to install.", "info");
      } else if (result === "latest") {
        notify("Zupper is up to date.", "success");
      } else {
        notify("Could not check for updates right now.", "error");
      }
      return result;
    }
    if (
      typeof navigator === "undefined" ||
      !("serviceWorker" in navigator)
    ) {
      notify("Zupper is up to date.", "success");
      return "latest";
    }
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration) {
        notify("Zupper is up to date.", "success");
        return "latest";
      }
      await registration.update();
      await delay(800);
      if (webReadyRef.current || registration.waiting) {
        markWebReady();
        notify("A new version is ready. Restart Zupper to apply it.", "info");
        return "available";
      }
      notify("Zupper is up to date.", "success");
      return "latest";
    } catch (error) {
      notify(
        "Could not check for updates right now. Check your connection.",
        "error"
      );
      return "error";
    }
  }, [checkNativeUpdate, markWebReady, notify]);

  const applyWebUpdate = useCallback(async () => {
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration && registration.waiting) {
        registration.waiting.postMessage({ type: "SKIP_WAITING" });
      }
    } catch (error) {
      // Reloading still picks up an activated worker.
    }
    window.setTimeout(() => window.location.reload(), 300);
  }, []);

  const applyNativeUpdate = useCallback(async () => {
    if (!nativeUpdate || installing) return;
    setInstalling(true);
    setProgress(0);
    try {
      await AppUpdater.downloadAndInstall({ url: nativeUpdate.url });
      notify(
        "Update downloaded. Confirm the install. Zupper opens again when it finishes.",
        "success"
      );
    } catch (error) {
      const message = String(
        (error && (error.message || error.errorMessage)) || ""
      );
      const code = error && error.code;
      if (code === "PERMISSION_REQUIRED" || /allow installs/i.test(message)) {
        notify("Allow Zupper to install updates, then tap Update again.", "info");
      } else {
        notify(message || "Could not install the update. Try again.", "error");
      }
    } finally {
      setInstalling(false);
    }
  }, [installing, nativeUpdate, notify]);

  return {
    webReady,
    nativeUpdate,
    installing,
    progress,
    isAndroidNative: isAndroidNative(),
    canCheckUpdates: !isAndroidNative() || hasNativeUpdater(),
    checkNow,
    applyWebUpdate,
    applyNativeUpdate,
  };
}
