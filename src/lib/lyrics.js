// Synced lyrics from the free LRCLIB API (lrclib.net). No key is needed.
// Results are cached in localStorage so a song does not hit the network twice.

const LRCLIB_SEARCH = "https://lrclib.net/api/search";
const CACHE_KEY = "zupper_lyrics_v2";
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
    .replace(/\b(feat|ft|featuring)\b\.?/g, " ")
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
  const resultTitle = normalizeText(
    `${result.trackName || ""} ${result.name || ""}`
  );
  const resultArtist = normalizeText(result.artistName);
  if (title && (resultTitle === title || resultTitle.includes(title))) {
    score += 5;
  }
  if (artist && resultArtist && (resultArtist === artist || resultArtist.includes(artist))) {
    score += 4;
  }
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
    (item) => item && (item.syncedLyrics || item.plainLyrics || item.instrumental)
  );
  if (!usable.length) return null;
  return usable
    .slice()
    .sort((a, b) => scoreResult(b, track) - scoreResult(a, track))[0];
}

/** Clean titles and artist lists for better fallback searches. */
export function lyricSearchTitles(track) {
  const raw = String((track && track.title) || "").replace(/\s+/g, " ").trim();
  const out = [];
  const add = (value) => {
    const clean = String(value || "").replace(/\s+/g, " ").trim();
    if (clean.length < 2) return;
    if (out.some((item) => item.toLowerCase() === clean.toLowerCase())) return;
    out.push(clean);
  };
  add(raw);
  const withoutExtras = raw
    .replace(/\((?:feat|ft|featuring|with)[^)]*\)/gi, " ")
    .replace(/\[(?:feat|ft|featuring|with)[^\]]*\]/gi, " ")
    .replace(/\b(?:feat|ft|featuring)\.?\s+.+$/i, " ");
  add(withoutExtras);
  const core = withoutExtras
    .replace(/\s*[-–—]\s*(?:remix|mix|live|acoustic|radio edit|version|edit)\s*$/i, " ")
    .replace(/\((?:remix|mix|live|acoustic|radio edit|version|edit)[^)]*\)/gi, " ")
    .replace(/\[(?:remix|mix|live|acoustic|radio edit|version|edit)[^\]]*\]/gi, " ");
  add(core);
  // "Artist - Title" style uploads: also try just the title side.
  const dash = core.split(/\s+[-–—]\s+/);
  if (dash.length === 2) {
    if (dash[0].length <= dash[1].length) add(dash[1]);
    else add(dash[0]);
  }
  return out.slice(0, 3);
}

/** All artist names to try: full list first, then the main artist. */
export function lyricSearchArtists(track) {
  const raw = String((track && track.artist) || "").replace(/\s+/g, " ").trim();
  const out = [];
  const add = (value) => {
    const clean = String(value || "").replace(/\s+/g, " ").trim();
    if (clean.length < 2) return;
    if (out.some((item) => item.toLowerCase() === clean.toLowerCase())) return;
    out.push(clean);
  };
  add(raw);
  add(raw.split(/\s+(?:&|x|×)\s+|,\s*|\s+feat\.?\s+|\s+ft\.?\s+/i)[0]);
  return out.slice(0, 2);
}

function buildAttempts(track) {
  const titles = lyricSearchTitles(track);
  const artists = lyricSearchArtists(track);
  const attempts = [];
  const seen = new Set();
  const add = (params) => {
    const query = new URLSearchParams(params).toString();
    if (!query || seen.has(query)) return;
    seen.add(query);
    attempts.push(query);
  };
  titles.forEach((title) => {
    artists.forEach((artist) => {
      add({ track_name: title, artist_name: artist });
    });
  });
  if (titles[0] && artists[0]) add({ q: `${titles[0]} ${artists[0]}` });
  if (titles[0]) add({ q: titles[0] });
  titles.slice(1).forEach((title) => {
    if (artists[0]) add({ track_name: title, artist_name: artists[0] });
  });
  return attempts.slice(0, 6);
}

async function requestLyrics(query) {
  const controller =
    typeof AbortController === "function" ? new AbortController() : null;
  const timer = controller
    ? window.setTimeout(() => controller.abort(), 9000)
    : null;
  try {
    const response = await fetch(`${LRCLIB_SEARCH}?${query}`, {
      headers: { Accept: "application/json" },
      signal: controller ? controller.signal : undefined,
    });
    if (!response.ok) throw new Error("Lyrics request failed.");
    const body = await response.json();
    return Array.isArray(body) ? body : [];
  } finally {
    if (timer) window.clearTimeout(timer);
  }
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
    const attempts = buildAttempts({ title, artist });
    let best = null;
    let bestScore = -Infinity;
    let requestFailed = false;
    let anyResponse = false;
    for (let index = 0; index < attempts.length; index += 1) {
      let results;
      try {
        results = await requestLyrics(attempts[index]);
        anyResponse = true;
      } catch (error) {
        requestFailed = true;
        continue;
      }
      const candidate = pickResult(results, { title, artist, duration: track.duration });
      if (!candidate) continue;
      const score = scoreResult(candidate, { title, artist, duration: track.duration });
      if (score > bestScore) {
        best = candidate;
        bestScore = score;
      }
      // A synced hit with the right title and artist is good enough to stop.
      // Duration is ignored here because catalogue previews are 30 seconds.
      const wantedTitle = normalizeText(title);
      const wantedArtist = normalizeText(artist);
      const hitTitle = normalizeText(
        `${candidate.trackName || ""} ${candidate.name || ""}`
      );
      const hitArtist = normalizeText(candidate.artistName);
      const titleOk = wantedTitle && hitTitle.includes(wantedTitle);
      const artistOk =
        !wantedArtist || !hitArtist || hitArtist.includes(wantedArtist);
      if (candidate.syncedLyrics && titleOk && artistOk) break;
    }
    if (!best) {
      if (requestFailed && !anyResponse) return { error: true };
      return null;
    }
    const synced = best.syncedLyrics ? parseLrc(best.syncedLyrics) : [];
    const plain = synced.length ? [] : plainLines(best.plainLyrics);
    if (!synced.length && !plain.length) return null;
    return {
      synced,
      plain,
      instrumental: Boolean(best.instrumental),
    };
  })();

  inFlight.set(key, work);
  try {
    const value = await work;
    // Cache hits only. A miss is retried next time, so new lyrics can appear.
    if (value && !value.error) {
      memoryCache.set(key, value);
      const nextCache = readCache();
      nextCache[key] = { value, savedAt: Date.now() };
      writeCache(nextCache);
    }
    return value;
  } finally {
    inFlight.delete(key);
  }
}
