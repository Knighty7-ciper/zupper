const API_BASE = "https://api.audius.co/v1";
const APP_NAME = "Zupper";
const CACHE_PREFIX = "zupper_music_v3_";
const SEARCH_CACHE_MS = 15 * 60 * 1000;
const HOME_CACHE_MS = 45 * 60 * 1000;
const ITUNES_BASE = "https://itunes.apple.com";
const DEEZER_PROXY = "https://proxy.cors.dev/https://api.deezer.com";

// Small in-memory cache keeps repeat searches instant without touching localStorage.
const memoryCache = new Map();
const inFlight = new Map();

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
  const hit = memoryCache.get(key);
  if (hit) {
    if (Date.now() - hit.savedAt <= maxAge) return hit.data;
    memoryCache.delete(key);
  }
  try {
    const raw = window.localStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.savedAt || !Array.isArray(parsed.data)) return null;
    if (Date.now() - parsed.savedAt > maxAge) return null;
    memoryCache.set(key, { savedAt: parsed.savedAt, data: parsed.data });
    return parsed.data;
  } catch (error) {
    return null;
  }
}

function writeCache(key, data) {
  memoryCache.set(key, { savedAt: Date.now(), data });
  try {
    window.localStorage.setItem(
      CACHE_PREFIX + key,
      JSON.stringify({ savedAt: Date.now(), data })
    );
  } catch (error) {
    // A full or private localStorage should not stop music discovery.
  }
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

/* ------------------------------ Audius (full songs) ---------------------- */

function normalizeAudius(raw) {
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
    provider: "audius",
    providerLabel: "Zupper Music",
    preview: false,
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

/* ------------------------------ iTunes previews -------------------------- */

function normalizeItunes(raw) {
  if (!raw || !raw.previewUrl || !raw.trackId) return null;
  const trackId = String(raw.trackId);
  return {
    id: `itunes-${trackId}`,
    catalogId: `itunes-${trackId}`,
    source: "catalog",
    sourceKey: `itunes:${trackId}`,
    provider: "itunes",
    providerLabel: "Apple Music preview",
    preview: true,
    title: raw.trackName || "Untitled",
    artist: raw.artistName || "Unknown artist",
    album: raw.collectionName || "Apple Music",
    genre: raw.primaryGenreName || "Music",
    artwork: raw.artworkUrl100
      ? String(raw.artworkUrl100).replace("100x100", "300x300")
      : raw.artworkUrl60 || null,
    duration: 30,
    streamUrl: String(raw.previewUrl).replace(/^http:/, "https:"),
    permalink: raw.trackViewUrl || null,
    downloadable: false,
    playCount: 0,
  };
}

/* ------------------------------ Deezer previews -------------------------- */

function normalizeDeezer(raw) {
  if (!raw || !raw.preview || !raw.id) return null;
  const artist = raw.artist || {};
  const album = raw.album || {};
  return {
    id: `deezer-${raw.id}`,
    catalogId: `deezer-${raw.id}`,
    source: "catalog",
    sourceKey: `deezer:${raw.id}`,
    provider: "deezer",
    providerLabel: "Deezer preview",
    preview: true,
    title: raw.title_short || raw.title || "Untitled",
    artist: artist.name || "Unknown artist",
    album: album.title || "Deezer",
    genre: "Music",
    artwork:
      album.cover_medium ||
      album.cover_big ||
      album.cover_small ||
      artist.picture_medium ||
      null,
    duration: 30,
    streamUrl: raw.preview,
    permalink: raw.link || null,
    downloadable: false,
    playCount: 0,
  };
}

/* ------------------------------ HTTP helpers ----------------------------- */

async function fetchJson(url, timeoutMs = 12000) {
  const controller =
    typeof AbortController === "function" ? new AbortController() : null;
  const timer = controller
    ? window.setTimeout(() => controller.abort(), timeoutMs)
    : null;
  try {
    let response;
    try {
      response = await fetch(url, {
        headers: { Accept: "application/json" },
        signal: controller ? controller.signal : undefined,
      });
    } catch (error) {
      throw new Error(
        "Could not reach the music catalog. Check your connection and try again."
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

async function catalogGet(path) {
  return fetchJson(`${API_BASE}${path}`);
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
  return uniqueTracks(list.map(normalizeAudius));
}

async function searchItunes(query, limit = 50) {
  const params = new URLSearchParams({
    term: query,
    media: "music",
    entity: "song",
    limit: String(limit),
  });
  const body = await fetchJson(`${ITUNES_BASE}/search?${params.toString()}`);
  const list = Array.isArray(body && body.results) ? body.results : [];
  return uniqueTracks(list.map(normalizeItunes));
}

async function searchDeezer(query, limit = 50) {
  const params = new URLSearchParams({
    q: query,
    limit: String(limit),
  });
  const body = await fetchJson(
    `${DEEZER_PROXY}/search/track?${params.toString()}`
  );
  const list = Array.isArray(body && body.data) ? body.data : [];
  return uniqueTracks(list.map(normalizeDeezer));
}

async function searchAudius(query) {
  const errors = [];
  const fetchSafe = (value, count, popular) =>
    searchRaw(value, count, popular).catch((error) => {
      errors.push(error);
      return [];
    });

  // Merge popular and newest results so fewer songs are hidden.
  const [popular, newest] = await Promise.all([
    fetchSafe(query, 100, true),
    fetchSafe(query, 100, false),
  ]);
  let merged = uniqueTracks(popular.concat(newest));

  // A long query can be too narrow. Search single words as a fallback.
  const words = query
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
  return merged;
}

function interleave(groups) {
  const result = [];
  const seen = new Set();
  const longest = groups.reduce(
    (max, group) => Math.max(max, group ? group.length : 0),
    0
  );
  for (let index = 0; index < longest; index += 1) {
    for (let g = 0; g < groups.length; g += 1) {
      const group = groups[g];
      const track = group && group[index];
      if (track && !seen.has(track.id)) {
        seen.add(track.id);
        result.push(track);
      }
    }
  }
  return result;
}

export async function searchCatalog(query, options = {}) {
  const clean = String(query || "").trim();
  if (clean.length < 2) return [];
  const limit = Math.max(1, options.limit || 80);
  const cacheKey = `search:${clean.toLowerCase()}`;
  if (options.force !== true) {
    const cached = readCache(cacheKey, SEARCH_CACHE_MS);
    if (cached) return cached.slice(0, limit);
  }

  if (inFlight.has(cacheKey) && options.force !== true) {
    const tracks = await inFlight.get(cacheKey);
    return tracks.slice(0, limit);
  }

  const work = (async () => {
    // Query every public source together. One failing source does not stop others.
    const [audius, itunes, deezer] = await Promise.all([
      searchAudius(clean).catch(() => []),
      searchItunes(clean, 50).catch(() => []),
      searchDeezer(clean, 50).catch(() => []),
    ]);
    const merged = interleave([audius, itunes, deezer]).slice(0, 120);
    if (merged.length) writeCache(cacheKey, merged);
    return merged;
  })();

  inFlight.set(cacheKey, work);
  try {
    const merged = await work;
    if (!merged.length) {
      // Fresh error message if every source failed.
      await catalogGet(
        `/tracks/search?${new URLSearchParams({
          query: clean,
          limit: "1",
          app_name: APP_NAME,
        }).toString()}`
      );
    }
    return merged.slice(0, limit);
  } finally {
    inFlight.delete(cacheKey);
  }
}

export async function getHomeCatalog(options = {}) {
  if (options.force !== true) {
    const cached = readCache("home", HOME_CACHE_MS);
    if (cached) return cached;
  }
  if (inFlight.has("home") && options.force !== true) {
    return inFlight.get("home");
  }
  const work = (async () => {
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
  })();
  inFlight.set("home", work);
  try {
    return await work;
  } finally {
    inFlight.delete("home");
  }
}

export async function downloadCatalogTrack(track) {
  if (!track || !track.catalogId) {
    throw new Error("This song is not available to download.");
  }
  if (track.preview) {
    throw new Error(
      "This is a 30-second preview. It cannot be downloaded."
    );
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
