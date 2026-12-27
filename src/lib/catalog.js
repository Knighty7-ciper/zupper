const API_BASE = "https://api.audius.co/v1";
const APP_NAME = "Zupper";
const CACHE_PREFIX = "zupper_music_v2_";
const SEARCH_CACHE_MS = 15 * 60 * 1000;
const HOME_CACHE_MS = 45 * 60 * 1000;

export const CATALOG_GENRES = [
  { name: "Electronic", query: "electronic", tone: "violet" },
  { name: "Hip-Hop", query: "hip hop", tone: "amber" },
  { name: "Chill", query: "chill", tone: "teal" },
  { name: "House", query: "house", tone: "pink" },
  { name: "Dance", query: "dance", tone: "coral" },
  { name: "Afrobeats", query: "afrobeats", tone: "lime" },
  { name: "Lo-Fi", query: "lofi", tone: "blue" },
  { name: "R&B", query: "rnb", tone: "rose" },
];

const HOME_QUERIES = [
  "electronic",
  "chill",
  "hip hop",
  "house",
  "dance",
  "afrobeats",
];

function readCache(key, maxAge) {
  try {
    const raw = window.localStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.savedAt || !Array.isArray(parsed.data)) return null;
    if (Date.now() - parsed.savedAt > maxAge) return null;
    return parsed.data;
  } catch (error) {
    return null;
  }
}

function writeCache(key, data) {
  try {
    window.localStorage.setItem(
      CACHE_PREFIX + key,
      JSON.stringify({ savedAt: Date.now(), data })
    );
  } catch (error) {
    // A full or private localStorage should not stop music discovery.
  }
}

function normalizeTrack(raw) {
  if (!raw || !raw.id || raw.is_delete) return null;
  if (raw.is_available === false || raw.is_streamable === false) return null;
  if (raw.is_stream_gated === true) return null;
  const duration = Number(raw.duration) || 0;
  if (duration > 0 && duration > 1800) return null;
  const user = raw.user || {};
  const artwork = raw.artwork || {};
  return {
    id: `catalog-${raw.id}`,
    catalogId: raw.id,
    source: "catalog",
    sourceKey: `catalog:${raw.id}`,
    title: raw.title || "Untitled",
    artist: user.name || user.handle || "Unknown artist",
    album: raw.genre || "Zupper Music",
    genre: raw.genre || "Music",
    artwork:
      artwork["480x480"] ||
      artwork["150x150"] ||
      artwork["1000x1000"] ||
      null,
    duration,
    streamUrl: `${API_BASE}/tracks/${encodeURIComponent(
      raw.id
    )}/stream?app_name=${encodeURIComponent(APP_NAME)}`,
    permalink: raw.permalink ? `https://audius.co${raw.permalink}` : null,
    downloadable: true,
    playCount: Number(raw.play_count) || 0,
  };
}

function uniqueTracks(list) {
  const seen = new Set();
  const result = [];
  list.forEach((track) => {
    if (!track || seen.has(track.id)) return;
    seen.add(track.id);
    result.push(track);
  });
  return result;
}

async function catalogGet(path, timeoutMs = 12000) {
  const controller =
    typeof AbortController === "function" ? new AbortController() : null;
  const timer = controller
    ? window.setTimeout(() => controller.abort(), timeoutMs)
    : null;
  try {
    let response;
    try {
      response = await fetch(`${API_BASE}${path}`, {
        headers: { Accept: "application/json" },
        signal: controller ? controller.signal : undefined,
      });
    } catch (error) {
      throw new Error(
        "Could not reach Zupper Music. Check your connection and try again."
      );
    }
    if (!response.ok) {
      if (response.status === 429) {
        throw new Error(
          "Music search is busy right now. Wait a moment and try again."
        );
      }
      throw new Error("Could not load music right now. Try again in a moment.");
    }
    return response.json();
  } finally {
    if (timer) window.clearTimeout(timer);
  }
}

async function searchRaw(query, limit, sortByPopular, offset = 0) {
  const params = new URLSearchParams({
    query,
    limit: String(limit),
    app_name: APP_NAME,
  });
  if (offset > 0) params.set("offset", String(offset));
  if (sortByPopular) params.set("sort_method", "popular");
  const body = await catalogGet(`/tracks/search?${params.toString()}`);
  const list = Array.isArray(body && body.data) ? body.data : [];
  return uniqueTracks(list.map(normalizeTrack));
}

export async function searchCatalog(query, options = {}) {
  const clean = String(query || "").trim();
  if (clean.length < 2) return [];
  const limit = Math.max(1, options.limit || 60);
  const cacheKey = `search:${clean.toLowerCase()}`;
  if (options.force !== true) {
    const cached = readCache(cacheKey, SEARCH_CACHE_MS);
    if (cached) return cached.slice(0, limit);
  }

  const errors = [];
  const fetchSafe = (value, count, popular) =>
    searchRaw(value, count, popular).catch((error) => {
      errors.push(error);
      return [];
    });

  // Merge popular and newest results so fewer songs are hidden.
  const [popular, newest] = await Promise.all([
    fetchSafe(clean, 100, true),
    fetchSafe(clean, 100, false),
  ]);
  let merged = uniqueTracks(popular.concat(newest));

  // A long query can be too narrow. Search single words as a fallback.
  const words = clean
    .split(/\s+/)
    .filter((word) => word.length >= 3)
    .slice(0, 3);
  if (merged.length < 25 && words.length > 1) {
    const extraGroups = await Promise.all(
      words.map((word) => fetchSafe(word, 40, true))
    );
    extraGroups.forEach((group) => {
      merged = uniqueTracks(merged.concat(group));
    });
  }

  if (!merged.length && errors.length) throw errors[0];
  writeCache(cacheKey, merged);
  return merged.slice(0, limit);
}

export async function getHomeCatalog(options = {}) {
  if (options.force !== true) {
    const cached = readCache("home", HOME_CACHE_MS);
    if (cached) return cached;
  }
  const requests = HOME_QUERIES.map((query) =>
    searchRaw(query, 8, true).catch(() => [])
  );
  const groups = await Promise.all(requests);
  const merged = [];
  groups.forEach((group) => {
    group.forEach((track) => {
      if (track.duration > 0 && track.duration < 40) return;
      merged.push(track);
    });
  });
  const byArtist = {};
  const balanced = [];
  uniqueTracks(merged).forEach((track) => {
    byArtist[track.artist] = (byArtist[track.artist] || 0) + 1;
    if (byArtist[track.artist] <= 2) balanced.push(track);
  });
  const result = balanced.slice(0, 12);
  if (result.length) writeCache("home", result);
  return result;
}

export async function downloadCatalogTrack(track) {
  if (!track || !track.catalogId) {
    throw new Error("This song is not available to download.");
  }
  const url =
    track.streamUrl ||
    `${API_BASE}/tracks/${encodeURIComponent(
      track.catalogId
    )}/stream?app_name=${encodeURIComponent(APP_NAME)}`;

  let response;
  try {
    response = await fetch(url, { headers: { Accept: "audio/*" } });
  } catch (error) {
    throw new Error(
      "Could not download this song. Check your internet connection."
    );
  }
  if (!response.ok) {
    throw new Error(
      response.status === 429
        ? "Music downloads are busy right now. Try again in a moment."
        : "Could not download this song right now. Try again in a moment."
    );
  }
  const contentType = (response.headers.get("content-type") || "").toLowerCase();
  if (
    contentType.indexOf("text/") === 0 ||
    contentType.indexOf("application/json") === 0 ||
    contentType.indexOf("application/xml") === 0
  ) {
    throw new Error("This song is not available to download right now.");
  }
  const rawBlob = await response.blob();
  if (!rawBlob || !rawBlob.size) {
    throw new Error("This song came back empty. Try another song.");
  }
  if (rawBlob.type && rawBlob.type.indexOf("audio/") === 0) return rawBlob;
  return new Blob([rawBlob], { type: "audio/mpeg" });
}

function safeFilePart(value) {
  const printable = Array.from(String(value || ""))
    .filter((character) => character.charCodeAt(0) >= 32)
    .join("");
  return printable
    .replace(/[\\/:*?"<>|]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60)
    .trim();
}

export function catalogFileName(catalogTrack) {
  const title = safeFilePart(catalogTrack && catalogTrack.title) || "Untitled";
  const artist = safeFilePart(catalogTrack && catalogTrack.artist);
  return `${artist ? `${artist} - ${title}` : title}.mp3`;
}

export function buildCatalogLocalTrack(catalogTrack, blob) {
  return {
    id: catalogTrack.id,
    catalogId: catalogTrack.catalogId,
    sourceKey: catalogTrack.sourceKey,
    source: "download",
    title: catalogTrack.title || "Untitled",
    artist: catalogTrack.artist || "Unknown artist",
    album: catalogTrack.album || catalogTrack.genre || "Zupper Music",
    artwork: catalogTrack.artwork || null,
    duration: catalogTrack.duration || null,
    fileName: catalogFileName(catalogTrack),
    mime: (blob && blob.type && blob.type.indexOf("audio/") === 0
      ? blob.type
      : "audio/mpeg"),
    extension: "mp3",
    quality: "320kbps",
    size: (blob && blob.size) || 0,
    addedAt: Date.now(),
  };
}

export function catalogGenreTiles() {
  return CATALOG_GENRES;
}
