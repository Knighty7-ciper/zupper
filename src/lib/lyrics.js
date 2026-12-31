// Lyrics come from the free LRCLIB API (lrclib.net). If LRCLIB has no match
// with the same artist and title, the free lyrics.ovh API is tried.
// A result is rejected when the artist does not match, so a song never shows
// another artist's words. Results are cached in localStorage.

const LRCLIB_SEARCH = "https://lrclib.net/api/search";
const LYRICS_OVH = "https://api.lyrics.ovh/v1";
const CACHE_KEY = "zupper_lyrics_v3";
const OLD_CACHE_KEYS = ["zupper_lyrics_v2"];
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
    OLD_CACHE_KEYS.forEach((key) => window.localStorage.removeItem(key));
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

function editDistance(a, b) {
  const left = String(a || "");
  const right = String(b || "");
  const rows = left.length + 1;
  const cols = right.length + 1;
  if (!left.length) return right.length;
  if (!right.length) return left.length;
  let previous = new Array(cols);
  let current = new Array(cols);
  for (let col = 0; col < cols; col += 1) previous[col] = col;
  for (let row = 1; row < rows; row += 1) {
    current[0] = row;
    for (let col = 1; col < cols; col += 1) {
      const cost = left[row - 1] === right[col - 1] ? 0 : 1;
      current[col] = Math.min(
        previous[col] + 1,
        current[col - 1] + 1,
        previous[col - 1] + cost
      );
    }
    const swap = previous;
    previous = current;
    current = swap;
  }
  return previous[cols - 1];
}

/** Main artist name without featured artists or a second artist. */
export function mainArtist(value) {
  const raw = String(value || "").replace(/\s+/g, " ").trim();
  return raw
    .split(/\s+(?:&|x|×|and)\s+|,\s*|\s+feat\.?\s+|\s+ft\.?\s+|\s+featuring\s+/i)[0]
    .trim();
}

/** True when a lyrics result belongs to the same artist as the track. */
export function sameLyricsArtist(trackArtist, resultArtist) {
  const wanted = normalizeText(mainArtist(trackArtist));
  const got = normalizeText(mainArtist(resultArtist));
  if (!wanted || !got) return false;
  if (wanted === got) return true;
  if (
    wanted.length >= 4 &&
    got.length >= 4 &&
    (got.includes(wanted) || wanted.includes(got))
  ) {
    return true;
  }
  const left = wanted.replace(/ /g, "");
  const right = got.replace(/ /g, "");
  const wantedWords = wanted.split(" ").length;
  const gotWords = got.split(" ").length;
  if (wantedWords !== gotWords) return false;
  const longest = Math.max(left.length, right.length);
  if (longest < 5) return false;
  const allowed = longest >= 9 ? 2 : 1;
  return editDistance(left, right) <= allowed;
}

/** True when a lyrics result matches the track title. */
export function lyricsTitlesMatch(trackTitle, result) {
  const wanted = normalizeText(trackTitle);
  const got = normalizeText(
    `${(result && result.trackName) || ""} ${(result && result.name) || ""}`
  );
  if (!wanted || !got) return false;
  if (got === wanted || got.includes(wanted) || wanted.includes(got)) return true;
  const wantedWords = wanted.split(" ").filter(Boolean);
  const gotWords = got.split(" ").filter(Boolean);
  if (!wantedWords.length || !gotWords.length) return false;
  let hits = 0;
  wantedWords.forEach((word) => {
    if (
      gotWords.some(
        (other) =>
          other === word || (word.length >= 4 && other.startsWith(word))
      )
    ) {
      hits += 1;
    }
  });
  return hits / wantedWords.length >= 0.75;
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

const LYRICS_JUNK =
  /^(paroles de la chanson|lyrics?( by| powered)?\b|embed\b|submit corrections|read more|send lyrics|translations?\b|\d+ contributors?\b)/i;

function cleanLine(line) {
  return String(line || "")
    .replace(/\s+/g, " ")
    .replace(/[ \t]+$/g, "")
    .trim();
}

function plainLines(text) {
  const out = [];
  String(text || "")
    .split(/\r?\n/)
    .forEach((rawLine) => {
      const line = cleanLine(rawLine);
      if (!line) return;
      if (LYRICS_JUNK.test(line)) return;
      out.push(line);
    });
  return out.filter((line, index) => {
    // Drop a line only when it repeats at once.
    return index === 0 || out[index - 1] !== line;
  });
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
  if (
    artist &&
    resultArtist &&
    (resultArtist === artist || resultArtist.includes(artist))
  ) {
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

/** Picks only a result with the same artist and title. */
export function pickLyricsResult(results, track) {
  if (!Array.isArray(results) || !results.length) return null;
  const usable = results.filter(
    (item) =>
      item &&
      (item.syncedLyrics || item.plainLyrics || item.instrumental) &&
      sameLyricsArtist(track && track.artist, item.artistName) &&
      lyricsTitlesMatch(track && track.title, item)
  );
  if (!usable.length) return null;
  return usable
    .slice()
    .sort((a, b) => scoreResult(b, track) - scoreResult(a, track))[0];
}

/** Clean titles and artist lists for better fallback searches. */
export function lyricSearchTitles(track) {
  const raw = String((track && track.title) || "")
    .replace(/\s+/g, " ")
    .trim();
  const out = [];
  const add = (value) => {
    const clean = String(value || "")
      .replace(/\s+/g, " ")
      .trim();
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
    .replace(
      /\s*[-–—]\s*(?:remix|mix|live|acoustic|radio edit|version|edit)\s*$/i,
      " "
    )
    .replace(/\((?:remix|mix|live|acoustic|radio edit|version|edit)[^)]*\)/gi, " ")
    .replace(
      /\[(?:remix|mix|live|acoustic|radio edit|version|edit)[^\]]*\]/gi,
      " "
    );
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
  const raw = String((track && track.artist) || "")
    .replace(/\s+/g, " ")
    .trim();
  const out = [];
  const add = (value) => {
    const clean = String(value || "")
      .replace(/\s+/g, " ")
      .trim();
    if (clean.length < 2) return;
    if (out.some((item) => item.toLowerCase() === clean.toLowerCase())) return;
    out.push(clean);
  };
  add(raw);
  add(mainArtist(raw));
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

async function requestOvhLyrics(artist, title) {
  const controller =
    typeof AbortController === "function" ? new AbortController() : null;
  const timer = controller
    ? window.setTimeout(() => controller.abort(), 9000)
    : null;
  try {
    const url = `${LYRICS_OVH}/${encodeURIComponent(artist)}/${encodeURIComponent(
      title
    )}`;
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: controller ? controller.signal : undefined,
    });
    if (response.status === 404) return { missing: true };
    if (!response.ok) throw new Error("Lyrics request failed.");
    const body = await response.json();
    const plain = plainLines(body && body.lyrics);
    if (!plain.length) return { missing: true };
    return { plain };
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
  if (!title || !artist) return null;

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
    let lrclibFailed = false;
    let lrclibAnswered = false;
    for (let index = 0; index < attempts.length; index += 1) {
      let results;
      try {
        results = await requestLyrics(attempts[index]);
        lrclibAnswered = true;
      } catch (error) {
        lrclibFailed = true;
        continue;
      }
      const candidate = pickLyricsResult(results, {
        title,
        artist,
        duration: track.duration,
      });
      if (!candidate) continue;
      const score = scoreResult(candidate, {
        title,
        artist,
        duration: track.duration,
      });
      if (score > bestScore) {
        best = candidate;
        bestScore = score;
      }
      // Artist and title are checked before this point. A synced hit is the
      // best result, so stop here.
      if (candidate.syncedLyrics) break;
    }

    if (best) {
      const synced = best.syncedLyrics ? parseLrc(best.syncedLyrics) : [];
      const plain = synced.length ? [] : plainLines(best.plainLyrics);
      const instrumental = Boolean(best.instrumental);
      if (!synced.length && !plain.length && !instrumental) return null;
      return {
        synced,
        plain,
        instrumental,
        source: "lrclib",
      };
    }

    // LRCLIB has no safe match. Try lyrics.ovh with the same artist.
    const titles = lyricSearchTitles({ title });
    const artists = lyricSearchArtists({ artist });
    let ovhFailed = false;
    let ovhAnswered = false;
    for (let a = 0; a < artists.length; a += 1) {
      for (let t = 0; t < Math.min(titles.length, 2); t += 1) {
        try {
          const result = await requestOvhLyrics(artists[a], titles[t]);
          ovhAnswered = true;
          if (result && result.plain && result.plain.length) {
            return {
              synced: [],
              plain: result.plain,
              instrumental: false,
              source: "lyrics.ovh",
            };
          }
        } catch (error) {
          ovhFailed = true;
        }
      }
    }
    if (
      (lrclibFailed && !lrclibAnswered && !ovhAnswered) ||
      (ovhFailed && !ovhAnswered && !lrclibAnswered)
    ) {
      return { error: true };
    }
    return null;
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
