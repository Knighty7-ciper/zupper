const API_BASE = "https://api.audius.co/v1";
const APP_NAME = "Zupper";
const CACHE_PREFIX = "zupper_music_v4_";
const SEARCH_CACHE_MS = 15 * 60 * 1000;
const HOME_CACHE_MS = 45 * 60 * 1000;
const ARCHIVE_SEARCH = "https://archive.org/advancedsearch.php";
const ARCHIVE_METADATA = "https://archive.org/metadata";
const ARCHIVE_DOWNLOAD = "https://archive.org/download";
const MIN_FULL_SECONDS = 40;
const MAX_SONG_SECONDS = 1800;
const JAMENDO_API = "https://api.jamendo.com/v3.0/tracks/";
const JAMENDO_CLIENT_ID = (process.env.REACT_APP_JAMENDO_CLIENT_ID || "").trim();

// Small in-memory cache keeps repeat searches instant without touching localStorage.
const memoryCache = new Map();
const inFlight = new Map();
const archiveItemCache = new Map();

export const CATALOG_GENRES = [
  { name: "Afrobeats", query: "afrobeats", tone: "lime", meta: "Lagos → London" },
  { name: "Amapiano", query: "amapiano", tone: "amber", meta: "Piano nights" },
  { name: "Latin", query: "latin", tone: "coral", meta: "Ritmo abierto" },
  { name: "Reggaeton", query: "reggaeton", tone: "rose", meta: "Perreo heat" },
  { name: "K-Pop", query: "k-pop", tone: "pink", meta: "Seoul spotlight" },
  { name: "Bollywood", query: "bollywood", tone: "amber", meta: "Filmi colour" },
  { name: "Arabic", query: "arabic", tone: "teal", meta: "Cairo nights" },
  { name: "French", query: "french pop", tone: "violet", meta: "Pop en français" },
  { name: "Gospel", query: "gospel", tone: "blue", meta: "Sunday soul" },
  { name: "Jazz", query: "jazz", tone: "amber", meta: "Late brass" },
  { name: "Hip-Hop", query: "hip hop", tone: "coral", meta: "Block party" },
  { name: "R&B", query: "rnb", tone: "rose", meta: "Slow jams" },
  { name: "Electronic", query: "electronic", tone: "violet", meta: "Circuit glow" },
  { name: "House", query: "house", tone: "pink", meta: "Four to the floor" },
  { name: "Dance", query: "dance", tone: "teal", meta: "Hands up" },
  { name: "Lo-Fi", query: "lofi", tone: "blue", meta: "Study haze" },
];

const HOME_QUERIES = [
  "afrobeats",
  "electronic",
  "chill",
  "hip hop",
  "house",
  "dance",
  "jazz",
  "latin",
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

/** Clears saved search results. Used by Settings → Clear search cache. */
export function clearCatalogCache() {
  memoryCache.clear();
  archiveItemCache.clear();
  try {
    const keys = [];
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index);
      if (key && key.indexOf(CACHE_PREFIX) === 0) keys.push(key);
    }
    keys.forEach((key) => window.localStorage.removeItem(key));
  } catch (error) {
    // Private mode can block storage. The memory cache is still cleared.
  }
  return true;
}

/** True when Zupper has a legal download route for this track. */
export function isDownloadAllowed(track) {
  if (!track) return false;
  if (track.provider === "jamendo") return Boolean(track.downloadUrl);
  return true;
}

export function jamendoEnabled() {
  return Boolean(JAMENDO_CLIENT_ID);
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

function isFullSong(duration) {
  const value = Number(duration) || 0;
  if (value > 0 && value < MIN_FULL_SECONDS) return false;
  if (value > MAX_SONG_SECONDS) return false;
  return true;
}

function isClipTitle(title) {
  return /\b(teaser|snippet|preview)\b/i.test(String(title || ""));
}

function textValue(value, fallback = "") {
  if (Array.isArray(value)) {
    const first = value.find((item) => item !== undefined && item !== null);
    return first === undefined ? fallback : textValue(first, fallback);
  }
  if (value === undefined || value === null) return fallback;
  return String(value).replace(/\s+/g, " ").trim() || fallback;
}

function shortLicense(licenseUrl) {
  const value = String(licenseUrl || "").toLowerCase();
  if (value.includes("publicdomain") || value.includes("mark/1.0"))
    return "Public domain";
  const match = value.match(/licenses\/([a-z-]+)\/([0-9.]+)/);
  if (match) return `CC ${match[1].toUpperCase()} ${match[2]}`;
  return value.includes("creativecommons.org") ? "Creative Commons" : "";
}

/* ------------------------------ Audius (tracks) ---------------------- */

function normalizeAudius(raw) {
  if (!raw || !raw.id || raw.is_delete) return null;
  if (raw.is_available === false || raw.is_streamable === false) return null;
  if (raw.is_stream_gated === true) return null;
  const duration = Number(raw.duration) || 0;
  if (duration && !isFullSong(duration)) return null;
  const title = textValue(raw.title, "Untitled");
  if (isClipTitle(title)) return null;
  const user = raw.user || {};
  const artwork = raw.artwork || {};
  return {
    id: `catalog-${raw.id}`,
    catalogId: raw.id,
    source: "catalog",
    sourceKey: `catalog:${raw.id}`,
    provider: "audius",
    providerLabel: null,
    providerTag: null,
    preview: false,
    title,
    artist: user.name || user.handle || "Unknown artist",
    album: raw.genre || "",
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

/* ------------------------------ Internet Archive (tracks) ------------ */

function archiveLength(raw) {
  if (typeof raw === "number") return raw;
  const text = String(raw || "").trim();
  if (!text) return 0;
  if (/^\d+(\.\d+)?$/.test(text)) return Number(text);
  const parts = text.split(":").map((part) => Number(part) || 0);
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

function archiveFileUrl(identifier, fileName) {
  const path = String(fileName || "")
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
  return `${ARCHIVE_DOWNLOAD}/${encodeURIComponent(identifier)}/${path}`;
}

function slugId(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function audioFilesFromItem(item, doc) {
  const metadata = item.metadata || {};
  if (textValue(metadata["access-restricted-item"]) === "true") return [];
  const collections = textValue(metadata.collection);
  if (collections.includes("stream_only")) return [];
  const licenseUrl = textValue(metadata.licenseurl || doc.licenseurl);
  if (
    !licenseUrl ||
    !/creativecommons\.org|publicdomain/i.test(licenseUrl)
  ) {
    return [];
  }

  const identifier =
    textValue(item.metadata && item.metadata.identifier) ||
    textValue(doc.identifier);
  if (!identifier) return [];

  const files = Array.isArray(item.files) ? item.files : [];
  const artist = textValue(
    metadata.creator || doc.creator,
    "Unknown artist"
  );
  const itemTitle = textValue(metadata.title || doc.title, "Untitled");
  const album = textValue(metadata.album || metadata.title || doc.title, "");
  const genre = textValue(
    metadata.genre || (Array.isArray(metadata.subject) ? metadata.subject[0] : metadata.subject),
    "Open music"
  );
  const license = shortLicense(licenseUrl);
  const artwork = `https://archive.org/services/img/${encodeURIComponent(
    identifier
  )}`;

  const candidates = files
    .filter((file) => {
      const name = String((file && file.name) || "");
      const format = String((file && file.format) || "");
      if (!/\.mp3$/i.test(name)) return false;
      if (!/MP3/i.test(format) && format !== "") return false;
      if (String(file.private || "") === "true") return false;
      const seconds = archiveLength(file.length);
      if (seconds < MIN_FULL_SECONDS || seconds > MAX_SONG_SECONDS) return false;
      const size = Number(file.size) || 0;
      if (size > 60 * 1024 * 1024) return false;
      return true;
    })
    .sort((a, b) => {
      const score = (file) =>
        /VBR MP3/i.test(file.format) ? 0 : /MP3/i.test(file.format) ? 1 : 2;
      return score(a) - score(b) || (Number(b.size) || 0) - (Number(a.size) || 0);
    })
    .slice(0, 2);

  return candidates.map((file) => {
    const fileName = String(file.name);
    const seconds = archiveLength(file.length);
    const fileSlug = slugId(fileName.replace(/\.mp3$/i, ""));
    const catalogId = `${identifier}::${fileName}`;
    const title = textValue(file.title, itemTitle);
    if (isClipTitle(title)) return null;
    return {
      id: `archive-${slugId(identifier)}-${fileSlug || "track"}`.slice(0, 180),
      catalogId,
      source: "catalog",
      sourceKey: `archive:${catalogId}`,
      provider: "archive",
      providerLabel: null,
      providerTag: null,
      preview: false,
      title,
      artist: textValue(file.artist, artist),
      album,
      genre,
      artwork,
      duration: Math.round(seconds),
      streamUrl: archiveFileUrl(identifier, fileName),
      permalink: `https://archive.org/details/${encodeURIComponent(identifier)}`,
      license,
      licenseUrl,
      downloadable: true,
      playCount: Number(doc.downloads) || 0,
    };
  });
}

async function fetchArchiveItem(identifier) {
  const key = String(identifier);
  const cached = archiveItemCache.get(key);
  if (cached && Date.now() - cached.savedAt < HOME_CACHE_MS) {
    return cached.data;
  }
  try {
    const body = await fetchJson(
      `${ARCHIVE_METADATA}/${encodeURIComponent(key)}`,
      9000
    );
    archiveItemCache.set(key, { savedAt: Date.now(), data: body });
    return body;
  } catch (error) {
    return null;
  }
}

async function searchArchive(query, maxItems = 9) {
  const params = new URLSearchParams();
  params.set(
    "q",
    `(${query}) AND mediatype:(audio) AND format:(MP3) AND licenseurl:(*creativecommons.org* OR *publicdomain*) AND (collection:(jamendo-albums) OR collection:(netlabels))`
  );
  ["identifier", "title", "creator", "year", "licenseurl", "downloads"].forEach(
    (field) => params.append("fl[]", field)
  );
  params.append("sort[]", "downloads desc");
  params.set("rows", String(maxItems));
  params.set("page", "1");
  params.set("output", "json");

  let body;
  try {
    body = await fetchJson(`${ARCHIVE_SEARCH}?${params.toString()}`, 10000);
  } catch (error) {
    return [];
  }
  const docs =
    (body && body.response && Array.isArray(body.response.docs)
      ? body.response.docs
      : []
    ).filter(
      (doc) =>
        doc &&
        doc.identifier &&
        /creativecommons\.org|publicdomain/i.test(String(doc.licenseurl || ""))
    );
  if (!docs.length) return [];

  const items = await Promise.all(
    docs.map((doc) => fetchArchiveItem(doc.identifier))
  );
  const tracks = [];
  items.forEach((item, index) => {
    if (!item) return;
    tracks.push(...audioFilesFromItem(item, docs[index]));
  });
  return uniqueTracks(tracks).slice(0, 30);
}

/* ------------------------------ Jamendo (Creative Commons tracks) ------- */

function normalizeJamendo(raw) {
  if (!raw) return null;
  const duration = Number(raw.duration) || 0;
  if (!isFullSong(duration)) return null;
  const streamUrl = textValue(raw.audio);
  const title = textValue(raw.name, "Untitled");
  if (!streamUrl || isClipTitle(title)) return null;
  const genres =
    raw.musicinfo && raw.musicinfo.tags && raw.musicinfo.tags.genres;
  return {
    id: `jamendo-${raw.id}`,
    catalogId: raw.id,
    source: "catalog",
    sourceKey: `jamendo:${raw.id}`,
    provider: "jamendo",
    providerLabel: null,
    providerTag: null,
    preview: false,
    title,
    artist: textValue(raw.artist_name, "Unknown artist"),
    album: textValue(raw.album_name, ""),
    genre: textValue(Array.isArray(genres) ? genres[0] : "", "Music"),
    artwork:
      textValue(raw.album_image) || textValue(raw.image) || null,
    duration: Math.round(duration),
    streamUrl,
    downloadUrl:
      raw.audiodownload_allowed && raw.audiodownload
        ? textValue(raw.audiodownload)
        : null,
    license: shortLicense(raw.license_ccurl) || "Creative Commons",
    licenseUrl: textValue(raw.license_ccurl),
    permalink: textValue(raw.shareurl) || null,
  };
}

async function searchJamendo(query, limit = 14) {
  if (!JAMENDO_CLIENT_ID) return [];
  const params = new URLSearchParams({
    client_id: JAMENDO_CLIENT_ID,
    format: "json",
    limit: String(Math.max(1, limit)),
    search: query,
    include: "musicinfo licenses",
    audioformat: "mp32",
    order: "relevance",
  });
  const body = await fetchJson(`${JAMENDO_API}?${params.toString()}`, 10000);
  const list = Array.isArray(body && body.results) ? body.results : [];
  return uniqueTracks(list.map(normalizeJamendo));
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
  let merged = uniqueTracks(popular.concat(newest)).filter((track) =>
    isFullSong(track.duration)
  );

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
      merged = uniqueTracks(merged.concat(group)).filter((track) =>
        isFullSong(track.duration)
      );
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
    // Query every source together. One failing source does not stop the others.
    const [audius, archive, jamendo] = await Promise.all([
      searchAudius(clean).catch(() => []),
      searchArchive(clean).catch(() => []),
      searchJamendo(clean, 14).catch(() => []),
    ]);
    const merged = interleave([audius, archive, jamendo])
      .filter((track) => isFullSong(track.duration))
      .slice(0, 120);
    if (merged.length) writeCache(cacheKey, merged);
    return merged;
  })();

  inFlight.set(cacheKey, work);
  try {
    const merged = await work;
    if (!merged.length) {
      // Fresh error message if Audius also failed.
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
        if (!isFullSong(track.duration)) return;
        merged.push(track);
      });
    });
    // Mix in a few songs from other catalogs so Home is not one-note.
    if (JAMENDO_CLIENT_ID) {
      const extra = await Promise.all(
        ["afrobeat", "chill", "electronic"].map((query) =>
          searchJamendo(query, 3).catch(() => [])
        )
      );
      extra.forEach((group) => group.forEach((track) => merged.push(track)));
    }
    const byArtist = {};
    const balanced = [];
    uniqueTracks(merged).forEach((track) => {
      byArtist[track.artist] = (byArtist[track.artist] || 0) + 1;
      if (byArtist[track.artist] <= 2) balanced.push(track);
    });
    const result = balanced.slice(0, 14);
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
  if (track.preview || !isDownloadAllowed(track)) {
    throw new Error("This track cannot be downloaded.");
  }
  const url =
    track.downloadUrl ||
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
    provider: catalogTrack.provider || "audius",
    providerLabel: null,
    providerTag: null,
    license: catalogTrack.license || "",
    licenseUrl: catalogTrack.licenseUrl || "",
    permalink: catalogTrack.permalink || null,
    source: "download",
    title: catalogTrack.title || "Untitled",
    artist: catalogTrack.artist || "Unknown artist",
    album: catalogTrack.album || catalogTrack.genre || "Zupper Music",
    artwork: catalogTrack.artwork || null,
    duration: catalogTrack.duration || null,
    fileName: catalogFileName(catalogTrack),
    mime:
      blob && blob.type && blob.type.indexOf("audio/") === 0
        ? blob.type
        : "audio/mpeg",
    extension: "mp3",
    quality: "320kbps",
    size: (blob && blob.size) || 0,
    addedAt: Date.now(),
  };
}

export function catalogGenreTiles() {
  return CATALOG_GENRES;
}
