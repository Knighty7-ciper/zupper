// https://developer.spotify.com/documentation/web-playback-sdk/quick-start/#/
export const authEndpoint = "https://accounts.spotify.com/authorize";

// Set REACT_APP_SPOTIFY_CLIENT_ID in .env.local to use your own Spotify app.
// The fallback keeps the original demo client ID so localhost still works.
const clientId =
  process.env.REACT_APP_SPOTIFY_CLIENT_ID || "cff76213089a4e228206c8bf120d67cb";

const scopes = [
  "user-read-currently-playing",
  "user-read-recently-played",
  "user-read-playback-state",
  "user-top-read",
  "user-modify-playback-state",
];

export function getRedirectUri() {
  if (process.env.REACT_APP_SPOTIFY_REDIRECT_URI) {
    return process.env.REACT_APP_SPOTIFY_REDIRECT_URI;
  }
  if (typeof window === "undefined") return "http://localhost:3000/";
  return `${window.location.origin}${window.location.pathname}`;
}

export const redirectUri = getRedirectUri();

export function getTokenFromResponse() {
  const hash =
    typeof window !== "undefined" ? window.location.hash.replace(/^#/, "") : "";
  if (!hash) return {};
  const result = {};
  try {
    new URLSearchParams(hash).forEach((value, key) => {
      result[key] = value;
    });
  } catch (error) {
    hash.split("&").forEach((part) => {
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

export const accessUrl = `${authEndpoint}?client_id=${encodeURIComponent(
  clientId
)}&redirect_uri=${encodeURIComponent(
  redirectUri
)}&scope=${encodeURIComponent(
  scopes.join(" ")
)}&response_type=token&show_dialog=true`;

export const spotifyClientId = clientId;
