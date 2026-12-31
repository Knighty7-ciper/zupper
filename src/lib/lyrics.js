// Synced lyrics from the free LRCLIB API (lrclib.net). No key is needed.
// Results are cached in localStorage so a song does not hit the network twice.

const LRCLIB_SEARCH = "https://lrclib.net/api/search";
const CACHE_KEY = "zupper_lyrics_v1";
const CACHE_LIMIT = 80;
const memoryCache = new Map();
const inFlight = new Map();

function readCache() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(CACHE_KEY) || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (error) {
    return {};
  }
}

function writeCache(cache) {
  try {
    const keys = Object.keys(cache);
    if (keys.length > CACHE_LIMIT) {
      keys
        .sort((a, b) => (cache[a].savedAt || 0) - (cache[b].savedAt || 0))
        .slice(0, keys.length - CACHE_LIMIT)
        .forEach((key) => delete cache[key]);
    }
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch (error) {
    // A full or private localStorage should not stop lyrics.
  }
}

export function clearLyricsCache() {
  memoryCache.clear();
  try {
    window.localStorage.removeItem(CACHE_KEY);
  } catch (error) {
    // Ignore storage errors.
  }
  return true;
}

function normalizeText(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/\(feat[^)]*\)|\[[^\]]*\]|\([^)]*\)/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function cacheKeyFor(track) {
  return [
    normalizeText(track.title),
    normalizeText(track.artist),
    Math.round(Number(track.duration) || 0),
  ].join("|");
}

/** Turns an LRC file into [{ time, text }], sorted by time. */
export function parseLrc(lrc) {
  const lines = [];
  String(lrc || "")
    .split(/\r?\n/)
    .forEach((rawLine) => {
      const stamps = [];
      let text = rawLine;
      const stampPattern = /\[(\d{1,2}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
      let match = stampPattern.exec(rawLine);
      while (match) {
        const minutes = Number(match[1]) || 0;
        const seconds = Number(match[2]) || 0;
        const fraction = match[3] ? Number(`0.${match[3]}`) : 0;
        stamps.push(minutes * 60 + seconds + fraction);
        match = stampPattern.exec(rawLine);
      }
      if (!stamps.length) return;
      text = rawLine.replace(stampPattern, "").trim();
      if (!text) return;
      stamps.forEach((time) => lines.push({ time, text }));
    });
  return lines
    .sort((a, b) => a.time - b.time)
    .filter((line, index, list) => {
      if (index === 0) return true;
      const previous = list[index - 1];
      return previous.time !== line.time || previous.text !== line.text;
    });
}

function plainLines(text) {
  return String(text || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function scoreResult(result, track) {
  let score = 0;
  const title = normalizeText(track.title);
  const artist = normalizeText(track.artist);
  if (normalizeText(result.trackName).includes(title) || normalizeText(result.name).includes(title)) {
    score += 4;
  }
  if (normalizeText(result.artistName).includes(artist)) score += 3;
  const wanted = Number(track.duration) || 0;
  const actual = Number(result.duration) || 0;
  if (wanted > 0 && actual > 0) {
    const gap = Math.abs(wanted - actual);
    if (gap <= 3) score += 4;
    else if (gap <= 8) score += 2;
    else if (gap > 20) score -= 3;
  }
  if (result.syncedLyrics) score += 2;
  else if (result.plainLyrics) score += 1;
  if (result.instrumental) score -= 4;
  return score;
}

function pickResult(results, track) {
  if (!Array.isArray(results) || !results.length) return null;
  const usable = results.filter(
    (item) => item && (item.syncedLyrics || item.plainLyrics)
  );
  if (!usable.length) return null;
  return usable
    .slice()
    .sort((a, b) => scoreResult(b, track) - scoreResult(a, track))[0];
}

/**
 * Finds lyrics for a track. Returns { synced, plain, instrumental } or null.
 * `synced` is a list of { time, text }. `plain` is a list of text lines.
 */
export async function getLyrics(track) {
  const title = String((track && track.title) || "").trim();
  const artist = String((track && track.artist) || "").trim();
  if (!title) return null;

  const key = cacheKeyFor(track);
  if (memoryCache.has(key)) return memoryCache.get(key);

  const cache = readCache();
  if (cache[key]) {
    const value = cache[key].value || null;
    memoryCache.set(key, value);
    return value;
  }

  if (inFlight.has(key)) return inFlight.get(key);

  const work = (async () => {
    const controller =
      typeof AbortController === "function" ? new AbortController() : null;
    const timer = controller
      ? window.setTimeout(() => controller.abort(), 9000)
      : null;
    try {
      const query = [title, artist].filter(Boolean).join(" ");
      const params = new URLSearchParams({ q: query });
      const response = await fetch(`${LRCLIB_SEARCH}?${params.toString()}`, {
        headers: { Accept: "application/json" },
        signal: controller ? controller.signal : undefined,
      });
      if (!response.ok) throw new Error("Lyrics request failed.");
      const results = await response.json();
      const best = pickResult(results, { title, artist, duration: track.duration });
      if (!best) return null;
      const synced = best.syncedLyrics ? parseLrc(best.syncedLyrics) : [];
      const plain = synced.length ? [] : plainLines(best.plainLyrics);
      if (!synced.length && !plain.length) return null;
      return {
        synced,
        plain,
        instrumental: Boolean(best.instrumental),
      };
    } catch (error) {
      return { error: true };
    } finally {
      if (timer) window.clearTimeout(timer);
    }
  })();

  inFlight.set(key, work);
  try {
    const value = await work;
    // Cache hits and misses. Do not cache network errors so a retry can work.
    if (!value || !value.error) {
      memoryCache.set(key, value);
      const nextCache = readCache();
      nextCache[key] = { value, savedAt: Date.now() };
      writeCache(nextCache);
    }
    return value && value.error ? value : value;
  } finally {
    inFlight.delete(key);
  }
}
