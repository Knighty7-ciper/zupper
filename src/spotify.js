import { Capacitor, registerPlugin } from "@capacitor/core";

// https://developer.spotify.com/documentation/web-playback-sdk/quick-start/#/
export const authEndpoint = "https://accounts.spotify.com/authorize";

const CLIENT_ID_KEY = "zupper_spotify_client_id";
const ZupperAuth = registerPlugin("ZupperAuth");

const envClientId = (process.env.REACT_APP_SPOTIFY_CLIENT_ID || "").trim();

const scopes = [
  "user-read-currently-playing",
  "user-read-recently-played",
  "user-read-playback-state",
  "user-top-read",
  "user-modify-playback-state",
  "playlist-read-private",
  "playlist-read-collaborative",
];

function isAndroidNative() {
  try {
    return (
      Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android"
    );
  } catch (error) {
    return false;
  }
}

export function getStoredSpotifyClientId() {
  try {
    return (window.localStorage.getItem(CLIENT_ID_KEY) || "").trim();
  } catch (error) {
    return "";
  }
}

export function getSpotifyClientId() {
  return envClientId || getStoredSpotifyClientId();
}

export function saveSpotifyClientId(clientId) {
  try {
    window.localStorage.setItem(CLIENT_ID_KEY, String(clientId || "").trim());
  } catch (error) {
    // Private mode may block localStorage.
  }
}

export function isSpotifyConfigured() {
  return Boolean(getSpotifyClientId());
}

export function getRedirectUri() {
  if (process.env.REACT_APP_SPOTIFY_REDIRECT_URI) {
    return process.env.REACT_APP_SPOTIFY_REDIRECT_URI;
  }
  if (isAndroidNative()) return "com.zupper.music://callback";
  if (typeof window === "undefined") return "http://localhost:3000/";
  return `${window.location.origin}${window.location.pathname}`;
}

export const redirectUri = getRedirectUri();

function buildAccessUrl() {
  const clientId = getSpotifyClientId();
  if (!clientId) return "";
  return `${authEndpoint}?client_id=${encodeURIComponent(
    clientId
  )}&redirect_uri=${encodeURIComponent(
    redirectUri
  )}&scope=${encodeURIComponent(
    scopes.join(" ")
  )}&response_type=token&show_dialog=true`;
}

export const accessUrl = buildAccessUrl();

/**
 * Starts Spotify login. If no Spotify Developer Client ID is set yet, asks
 * the user for one and shows the exact redirect URI to add in the dashboard.
 */
export function openSpotifyAuth() {
  let clientId = getSpotifyClientId();
  if (!clientId) {
    const answer = window.prompt(
      "Connect Spotify needs a free Spotify Developer Client ID.\n\n" +
        "1. Open developer.spotify.com/dashboard and create an app.\n" +
        "2. In the app settings, add this exact Redirect URI:\n" +
        redirectUri +
        "\n3. Copy the app's Client ID and paste it here.",
      ""
    );
    clientId = String(answer || "").trim();
    if (!clientId) return false;
    saveSpotifyClientId(clientId);
  }
  const url = buildAccessUrl();
  if (!url) return false;
  window.location.href = url;
  return true;
}

function parseParams(raw) {
  const result = {};
  if (!raw) return result;
  try {
    new URLSearchParams(raw).forEach((value, key) => {
      result[key] = value;
    });
  } catch (error) {
    raw.split("&").forEach((part) => {
      if (!part) return;
      const equals = part.indexOf("=");
      const key = equals >= 0 ? part.slice(0, equals) : part;
      const value = equals >= 0 ? part.slice(equals + 1) : "";
      try {
        result[decodeURIComponent(key)] = decodeURIComponent(
          value.replace(/\+/g, " ")
        );
      } catch (decodeError) {
        result[key] = value;
      }
    });
  }
  return result;
}

export function getTokenFromResponse() {
  const hash =
    typeof window !== "undefined" ? window.location.hash.replace(/^#/, "") : "";
  if (!hash) return {};
  return parseParams(hash);
}

/** Reads a token or error from a full redirect URL (web or app deep link). */
export function parseAuthUrl(url) {
  if (!url) return {};
  const hashIndex = url.indexOf("#");
  if (hashIndex >= 0) {
    const fromHash = parseParams(url.slice(hashIndex + 1));
    if (fromHash.access_token || fromHash.error) return fromHash;
  }
  const queryIndex = url.indexOf("?");
  if (queryIndex >= 0) {
    const end = hashIndex >= 0 ? hashIndex : url.length;
    const fromQuery = parseParams(url.slice(queryIndex + 1, end));
    if (fromQuery.access_token || fromQuery.error) return fromQuery;
  }
  return {};
}

/** Listens for the Android app redirect and the first launch URL. */
export function listenForSpotifyRedirect(handler) {
  if (!isAndroidNative()) return () => {};
  let cancelled = false;
  let handle = null;
  let asked = false;

  const deliver = (url) => {
    const data = parseAuthUrl(url);
    if (data && (data.access_token || data.error)) {
      handler(data);
    }
  };

  try {
    ZupperAuth.addListener("urlOpen", (event) => {
      if (!cancelled) deliver(event && event.url);
    })
      .then((listener) => {
        if (cancelled) {
          if (listener && listener.remove) listener.remove();
        } else {
          handle = listener;
        }
      })
      .catch(() => {});

    if (!asked) {
      asked = true;
      ZupperAuth.getLaunchUrl()
        .then((result) => {
          if (!cancelled) deliver(result && result.url);
        })
        .catch(() => {});
    }
  } catch (error) {
    // Deep links are only available in the Android app.
  }

  return () => {
    cancelled = true;
    if (handle && handle.remove) {
      try {
        handle.remove();
      } catch (error) {
        // Listener is already gone.
      }
    }
  };
}

export const spotifyClientId = getSpotifyClientId();
