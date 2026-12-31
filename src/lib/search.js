import Fuse from "fuse.js";

/*
 * Zupper search ranking.
 * Fuse.js (https://github.com/krisk/Fuse, Apache-2.0) does the fuzzy
 * matching. The helpers below add music-specific checks: every useful word in
 * the query should match the title, artist or album; exact titles and artists
 * win; typo tolerance comes from Fuse and the edit-distance check.
 */

const STOP_WORDS = new Set([
  "a",
  "an",
  "the",
  "of",
  "to",
  "in",
  "on",
  "and",
  "or",
  "with",
  "by",
  "ft",
  "feat",
  "featuring",
  "x",
  "vs",
  "prod",
]);

// Words that make upstream keyword search too narrow, but still help matching
// when we rank the results locally.
const RELAX_WORDS = new Set(["you", "your", "me", "my", "i"]);

export function normalizeText(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/\bu\b/g, "you")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenList(value) {
  const text = normalizeText(value);
  return text ? text.split(" ") : [];
}

function editDistance(a, b) {
  const left = String(a || "");
  const right = String(b || "");
  if (left === right) return 0;
  if (!left.length) return right.length;
  if (!right.length) return left.length;
  let previous = new Array(right.length + 1);
  let current = new Array(right.length + 1);
  for (let j = 0; j <= right.length; j += 1) previous[j] = j;
  for (let i = 1; i <= left.length; i += 1) {
    current[0] = i;
    for (let j = 1; j <= right.length; j += 1) {
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      current[j] = Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + cost
      );
    }
    const swap = previous;
    previous = current;
    current = swap;
  }
  return previous[right.length];
}

// One query word matches a candidate word with a small spelling difference.
function wordMatches(queryWord, candidateWord) {
  if (!queryWord || !candidateWord) return false;
  if (queryWord === candidateWord) return true;
  if (queryWord.length >= 3 && candidateWord.startsWith(queryWord)) return true;
  if (
    candidateWord.length >= 3 &&
    queryWord.startsWith(candidateWord) &&
    queryWord.length - candidateWord.length <= 2
  ) {
    return true;
  }
  const longest = Math.max(queryWord.length, candidateWord.length);
  if (longest < 4) return false;
  // Short words allow one typo; long words allow two.
  const allowed =
    longest >= 8 ? 2 : longest >= 5 ? 1 : queryWord.length >= 4 ? 1 : 0;
  if (!allowed) return false;
  return editDistance(queryWord, candidateWord) <= allowed;
}

function wordsMatch(queryWord, candidateWords) {
  if (!queryWord) return false;
  for (let index = 0; index < candidateWords.length; index += 1) {
    if (wordMatches(queryWord, candidateWords[index])) return true;
  }
  return false;
}

/** Words that must match in ranking. Keeps "you" so "all you need to know" works. */
export function queryWords(value) {
  return tokenList(value).filter(
    (word) => word.length >= 2 && !STOP_WORDS.has(word)
  );
}

/** Keywords sent to catalog search. Drops short filler words that break it. */
function keywordWords(value) {
  return tokenList(value).filter(
    (word) =>
      word.length >= 2 && !STOP_WORDS.has(word) && !RELAX_WORDS.has(word)
  );
}

function uniqueWords(words) {
  const seen = new Set();
  return words.filter((word) => {
    if (!word || seen.has(word)) return false;
    seen.add(word);
    return true;
  });
}

/**
 * Turn "slander - all you need to know" or "all you need to know by slander"
 * into a probable artist and title.
 */
export function splitQueryParts(value) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (!text) return null;
  const dash = text.split(/\s+[-–—]\s+/);
  if (dash.length === 2 && dash[0].trim() && dash[1].trim()) {
    return [dash[0].trim(), dash[1].trim()];
  }
  const by = text.split(/\s+\bby\b\s+/i);
  if (by.length === 2 && by[0].trim() && by[1].trim()) {
    return [by[0].trim(), by[1].trim()];
  }
  return null;
}

/** Short queries to send upstream. Long phrases are relaxed step by step. */
export function buildAudiusQueries(value) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (!text) return [];
  const out = [];
  const add = (next) => {
    const clean = String(next || "").replace(/\s+/g, " ").trim();
    if (clean.length < 2) return;
    if (out.some((item) => item.toLowerCase() === clean.toLowerCase())) return;
    out.push(clean);
  };
  const parts = splitQueryParts(text);
  const keywords = uniqueWords(keywordWords(text));

  if (parts) {
    add(keywords.join(" "));
    add(parts[0]);
    add(parts[1]);
    if (keywords.length > 2) add(keywords.slice(0, 2).join(" "));
  } else {
    add(text);
    const relaxed = keywords.join(" ");
    if (relaxed && relaxed.toLowerCase() !== normalizeText(text)) add(relaxed);
    if (keywords.length > 2) add(keywords.slice(0, 2).join(" "));
  }
  return out.slice(0, 4);
}

/** The part of a query most likely to be the artist name. */
export function artistHint(value) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (!text) return "";
  const by = text.split(/\s+\bby\b\s+/i);
  if (by.length === 2 && by[1].trim()) return by[1].trim();
  const dash = text.split(/\s+[-–—]\s+/);
  if (dash.length === 2 && dash[0].trim()) return dash[0].trim();
  return text;
}

/** Queries for the artist lookup. Also tries single keywords for long input. */
export function buildArtistQueries(value) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (!text) return [];
  const out = [];
  const add = (next) => {
    const clean = String(next || "").replace(/\s+/g, " ").trim();
    if (clean.length < 2) return;
    if (out.some((item) => item.toLowerCase() === clean.toLowerCase())) return;
    out.push(clean);
  };
  const hint = artistHint(text);
  add(hint);
  uniqueWords(keywordWords(hint)).forEach((word) => add(word));
  if (hint === text) {
    uniqueWords(keywordWords(text))
      .slice(0, 5)
      .forEach((word) => add(word));
  }
  return out.slice(0, 5);
}

/** Broader fallback queries when the first pass finds too few songs. */
export function buildLeaveOneOutQueries(value) {
  const keywords = uniqueWords(keywordWords(value));
  if (keywords.length < 2) return [];
  const existing = new Set(
    buildAudiusQueries(value).map((item) => normalizeText(item))
  );
  const out = [];
  keywords.forEach((_, index) => {
    if (out.length >= 4) return;
    const kept = keywords.filter((__, position) => position !== index);
    const query = kept.join(" ").trim();
    if (query.length < 3) return;
    const key = normalizeText(query);
    if (existing.has(key)) return;
    existing.add(key);
    out.push(query);
  });
  return out;
}

function fieldWords(track) {
  const title = tokenList(track.title);
  const artist = tokenList(track.artist);
  const album = tokenList(track.album);
  return {
    title,
    artist,
    all: title.concat(artist, album),
  };
}

function coverage(queryTokens, words) {
  if (!queryTokens.length) return 1;
  let hits = 0;
  queryTokens.forEach((word) => {
    if (wordsMatch(word, words)) hits += 1;
  });
  return hits / queryTokens.length;
}

function fuseFor(tracks) {
  return new Fuse(tracks, {
    includeScore: true,
    ignoreLocation: true,
    threshold: 0.42,
    minMatchCharLength: 2,
    keys: [
      { name: "title", weight: 0.62 },
      { name: "artist", weight: 0.28 },
      { name: "album", weight: 0.07 },
      { name: "fileName", weight: 0.03 },
    ],
  });
}

function fuseVariants(query) {
  const text = String(query || "").replace(/\s+/g, " ").trim();
  const variants = [text];
  const parts = splitQueryParts(text);
  if (parts) {
    variants.push(parts[0], parts[1]);
  }
  variants.push(keywordWords(text).join(" "));
  const unique = [];
  variants.forEach((item) => {
    const clean = String(item || "").trim();
    if (clean.length >= 2 && !unique.some((v) => v.toLowerCase() === clean.toLowerCase())) {
      unique.push(clean);
    }
  });
  return unique.slice(0, 5);
}

function fuzzyScores(tracks, query) {
  const scores = new Map();
  if (!tracks.length) return scores;
  let fuse;
  try {
    fuse = fuseFor(tracks);
  } catch (error) {
    return scores;
  }
  fuseVariants(query).forEach((variant) => {
    let hits = [];
    try {
      hits = fuse.search(variant) || [];
    } catch (error) {
      hits = [];
    }
    hits.forEach((hit) => {
      if (!hit || !hit.item) return;
      const id = hit.item.id;
      const value = Number.isFinite(hit.score) ? hit.score : 1;
      const previous = scores.get(id);
      if (previous === undefined || value < previous) scores.set(id, value);
    });
  });
  return scores;
}

function popularityBoost(playCount) {
  const count = Number(playCount) || 0;
  if (count <= 0) return 0;
  return Math.min(22, Math.log10(count + 1) * 4.5);
}

function partsBonus(queryParts, titleWords, artistWords) {
  if (!queryParts) return 0;
  const [left, right] = queryParts;
  const leftWords = queryWords(left);
  const rightWords = queryWords(right);
  let bonus = 0;
  const pair = (artistPart, titlePart, artistTarget, titleTarget) => {
    if (!artistPart.length || !titlePart.length) return 0;
    const artistHit = coverage(artistPart, artistTarget);
    const titleHit = coverage(titlePart, titleTarget);
    // "slander - all you need to know": artist first, title second.
    if (artistHit === 1 && titleHit === 1) return 120;
    if (titleHit === 1) return 65;
    if (artistHit === 1) return 45;
    return 0;
  };
  bonus = Math.max(
    pair(leftWords, rightWords, artistWords, titleWords),
    pair(rightWords, leftWords, artistWords, titleWords)
  );
  return bonus;
}

/**
 * Rank tracks for a query. Returns the most relevant songs first.
 * A song only stays when every useful query word matches it, or when the
 * whole phrase appears in its title or artist name.
 */
export function rankTracks(tracks, query, options = {}) {
  const list = Array.isArray(tracks) ? tracks.filter(Boolean) : [];
  const raw = String(query || "").replace(/\s+/g, " ").trim();
  const queryTokens = uniqueWords(queryWords(raw));
  if (!list.length || !raw) return [];
  const normalizedQuery = normalizeText(raw);
  const parts = splitQueryParts(raw);
  const fuzzy = fuzzyScores(list, raw);
  const limit =
    Number.isFinite(options.limit) && options.limit > 0
      ? Math.floor(options.limit)
      : 0;

  const ranked = [];
  list.forEach((track) => {
    const fields = fieldWords(track);
    const titleText = normalizeText(track.title);
    const artistText = normalizeText(track.artist);
    const allCoverage = coverage(queryTokens, fields.all);
    const titleCoverage = coverage(queryTokens, fields.title);
    const artistCoverage = coverage(queryTokens, fields.artist);
    const phraseInTitle =
      normalizedQuery.length >= 2 && titleText.includes(normalizedQuery);
    const phraseInArtist =
      normalizedQuery.length >= 2 && artistText.includes(normalizedQuery);

    if (allCoverage < 1 && !phraseInTitle && !phraseInArtist) return;

    let score = 0;
    score += allCoverage * 150;
    score += titleCoverage * 80;
    score += artistCoverage * 45;

    if (titleText === normalizedQuery) score += 260;
    else if (titleText.startsWith(normalizedQuery)) score += 150;
    else if (phraseInTitle) score += 110;

    // A song by the artist the user typed must sit above a song that only
    // has the artist name in its title (a remix, mashup or cover upload).
    if (artistText === normalizedQuery) score += 300;
    else if (artistText.startsWith(normalizedQuery)) score += 180;
    else if (phraseInArtist) score += 60;

    if (queryTokens.length <= 4 && coverage(queryTokens, fields.artist) === 1) {
      score += 55;
    }
    if (queryTokens.length <= 4 && coverage(queryTokens, fields.title) === 1) {
      score += 35;
    }

    score += partsBonus(parts, fields.title, fields.artist);

    const fuseScore = fuzzy.get(track.id);
    if (fuseScore !== undefined) score += (1 - fuseScore) * 85;

    score += popularityBoost(track.playCount);

    // A full song wins a close call against a short preview.
    if (track.preview) score -= 12;

    ranked.push({ track, score });
  });

  ranked.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const plays =
      (Number(b.track.playCount) || 0) - (Number(a.track.playCount) || 0);
    if (plays !== 0) return plays;
    return String(a.track.title || "").localeCompare(String(b.track.title || ""));
  });

  const ordered = ranked.map((entry) => entry.track);
  return limit ? ordered.slice(0, limit) : ordered;
}

/** Rank artist profiles by name and handle. */
export function rankArtists(artists, query, options = {}) {
  const list = Array.isArray(artists) ? artists.filter(Boolean) : [];
  const raw = String(query || "").replace(/\s+/g, " ").trim();
  const hint = artistHint(raw);
  const queryTokens = uniqueWords(queryWords(hint));
  if (!list.length || !raw || !hint) return [];
  const structured = splitQueryParts(raw) !== null;
  const normalizedQuery = normalizeText(hint);
  const limit =
    Number.isFinite(options.limit) && options.limit > 0
      ? Math.floor(options.limit)
      : 8;

  let fuse;
  try {
    fuse = new Fuse(list, {
      includeScore: true,
      ignoreLocation: true,
      threshold: 0.38,
      minMatchCharLength: 2,
      keys: [
        { name: "name", weight: 0.78 },
        { name: "handle", weight: 0.22 },
      ],
    });
  } catch (error) {
    fuse = null;
  }
  const fuzzy = new Map();
  if (fuse) {
    try {
      [hint, raw].forEach((variant) => {
        (fuse.search(variant) || []).forEach((hit) => {
          if (!hit || !hit.item) return;
          const value = Number.isFinite(hit.score) ? hit.score : 1;
          const previous = fuzzy.get(hit.item.id);
          if (previous === undefined || value < previous) {
            fuzzy.set(hit.item.id, value);
          }
        });
      });
    } catch (error) {
      // Keep exact-name matches even if Fuse cannot index this list.
    }
  }

  const ranked = [];
  list.forEach((artist) => {
    const nameWords = tokenList(artist.name);
    const handleWords = tokenList(artist.handle);
    const words = nameWords.concat(handleWords);
    const nameCoverage = coverage(queryTokens, nameWords);
    const allCoverage = coverage(queryTokens, words);
    const nameText = normalizeText(artist.name);
    const phrase =
      normalizedQuery.length >= 2 && nameText.includes(normalizedQuery);
    if (allCoverage < 1 && !phrase) {
      // A long query like "slander all you need to know" can still surface
      // the artist named Slander when the whole name is in the query.
      if (structured) return;
      const matchedName = nameWords.filter((word) =>
        wordsMatch(word, queryTokens)
      ).length;
      const compactName = nameText.replace(/ /g, "");
      const compactQuery = normalizeText(hint).replace(/ /g, "");
      const compactMatch =
        compactName.length >= 3 && compactQuery.includes(compactName);
      const nameInQuery =
        nameWords.length > 0 && matchedName === nameWords.length;
      if (!nameInQuery && !compactMatch) return;
    }
    if (Number(artist.trackCount) <= 0) return;

    let score = allCoverage * 150 + nameCoverage * 110;
    if (nameText === normalizedQuery) score += 260;
    else if (nameText.startsWith(normalizedQuery)) score += 120;
    else if (phrase) score += 80;
    // A long plain search such as "slander all you need to know" should put
    // the artist whose name is in the query before a near-spelling match.
    if (nameText.length >= 2 && normalizeText(raw).includes(nameText)) {
      score += 140;
    }
    const fuseScore = fuzzy.get(artist.id);
    if (fuseScore !== undefined) score += (1 - fuseScore) * 80;
    score += Math.min(
      20,
      Math.log10((Number(artist.followers) || 0) + 1) * 4.5
    );
    ranked.push({ artist, score });
  });

  ranked.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return (
      (Number(b.artist.trackCount) || 0) - (Number(a.artist.trackCount) || 0)
    );
  });
  return ranked.map((entry) => entry.artist).slice(0, limit);
}

// ---------------------------------------------------------------------------
// Honest artist search.
// Open catalogs hold many fan uploads, type beats and remixes that put a
// famous name in the title. These helpers keep songs only when the artist
// itself matches the query, and keep artist cards only for a real name match.
// ---------------------------------------------------------------------------

const REMIX_UPLOAD =
  /\b(remix|remixed|mashup|mash up|type beat|typebeat|beat|flip|bootleg|sped up|speed up|slowed|reverb|nightcore|cover|instrumental|karaoke|rework|refix|vip|dub mix|club mix|radio edit|extended mix|drill beat|looped|screwed|chopped|edit)\b/i;

const MOOD_WORDS = new Set([
  "chill",
  "relax",
  "lofi",
  "lo fi",
  "jazz",
  "rock",
  "pop",
  "hip hop",
  "rap",
  "house",
  "techno",
  "electronic",
  "edm",
  "dance",
  "sad",
  "happy",
  "love",
  "party",
  "workout",
  "focus",
  "sleep",
  "piano",
  "guitar",
  "acoustic",
  "songs",
  "music",
  "hits",
  "summer",
  "winter",
  "christmas",
  "trending",
  "best",
  "afrobeats",
  "amapiano",
  "latin",
  "reggaeton",
  "kpop",
  "gospel",
  "rnb",
  "bollywood",
  "arabic",
  "french",
  "remix",
  "remixes",
  "mashup",
  "cover",
  "covers",
  "instrumental",
  "beat",
  "beats",
  "type beat",
  "mix",
]);

function compactText(value) {
  return normalizeText(value).replace(/ /g, "");
}

/** Main artist from a raw name. "x" and "prod" stay out to drop beat tags. */
function artistHead(value) {
  return String(value || "")
    .split(/\s+(?:feat\.?|ft\.?|featuring|with|vs\.?|and|&)\s+|,\s*/i)[0]
    .trim();
}

function nearWholeName(name, query) {
  const left = normalizeText(name);
  const right = normalizeText(query);
  if (!left || !right) return false;
  if (left === right) return true;
  const leftWords = left.split(" ");
  const rightWords = right.split(" ");
  if (leftWords.length !== rightWords.length) return false;
  const a = left.replace(/ /g, "");
  const b = right.replace(/ /g, "");
  const longest = Math.max(a.length, b.length);
  if (longest < 4) return false;
  const allowed = longest >= 8 ? 2 : longest >= 5 ? 1 : 0;
  if (!allowed) return false;
  return editDistance(a, b) <= allowed;
}

/** True when the track artist is the queried artist, not a remix upload. */
export function artistOwnsTrack(track, queryArtist, allowTypo = true) {
  if (!track || !queryArtist) return false;
  const wanted = normalizeText(queryArtist);
  if (!wanted) return false;
  const rawArtist = String(track.artist || "");
  const artist = normalizeText(rawArtist);
  if (!artist) return false;
  const title = String(track.title || "");
  if (artist === wanted) return true;
  const head = normalizeText(artistHead(rawArtist));
  if (head === wanted) {
    if (artist === head) return true;
    // A featured artist or a second artist is fine unless the upload is a
    // remix, cover or beat.
    return !REMIX_UPLOAD.test(title);
  }
  if (!allowTypo) return false;
  const headWords = head.split(" ").filter(Boolean);
  const wantedWords = wanted.split(" ").filter(Boolean);
  if (!headWords.length || headWords.length !== wantedWords.length) return false;
  const a = compactText(head);
  const b = compactText(wanted);
  const longest = Math.max(a.length, b.length);
  if (longest < 5) return false;
  const allowed = longest >= 9 ? 2 : 1;
  return editDistance(a, b) <= allowed;
}

/** Artist and title parts of a typed query, when the user gave both. */
export function queryParts(value) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (!text) return null;
  const by = text.split(/\s+\bby\b\s+/i);
  if (by.length === 2 && by[0].trim() && by[1].trim()) {
    return { title: by[0].trim(), artist: by[1].trim() };
  }
  const dash = text.split(/\s+[-–—]\s+/);
  if (dash.length === 2 && dash[0].trim() && dash[1].trim()) {
    return { artist: dash[0].trim(), title: dash[1].trim() };
  }
  return null;
}

/** Keep artist cards only for a real or near-exact name match. */
export function filterArtistCards(artists, query, options = {}) {
  const list = Array.isArray(artists) ? artists.filter(Boolean) : [];
  const wanted = normalizeText(query);
  if (!list.length || !wanted) return [];
  const strict = options.strict === true;
  const exact = list.filter(
    (artist) => normalizeText(artist.name) === wanted
  );
  if (exact.length) return exact.slice(0, 8);
  if (strict) {
    return list
      .filter((artist) => nearWholeName(artist.name, query))
      .slice(0, 8);
  }
  return list
    .filter((artist) => {
      const name = normalizeText(artist.name);
      return (
        name.startsWith(wanted + " ") || nearWholeName(artist.name, query)
      );
    })
    .slice(0, 8);
}

/**
 * Filters a ranked search page so a famous artist name never pulls in
 * unrelated remixes, beats or covers. Returns songs, artist cards and the
 * artist name when the open catalogs have no full songs for that artist.
 */
export function filterSearchMatches(tracks, artists, query) {
  const list = Array.isArray(tracks) ? tracks.filter(Boolean) : [];
  const artistList = Array.isArray(artists) ? artists.filter(Boolean) : [];
  const raw = String(query || "").replace(/\s+/g, " ").trim();
  if (!raw) return { tracks: [], artists: artistList, missingArtist: null };

  const parts = queryParts(raw);
  const norm = normalizeText(raw);
  const artistRaw = parts ? parts.artist : artistHint(raw);
  const artistNorm = normalizeText(artistRaw);
  const strict = Boolean(parts);
  let kept = list;
  let missingArtist = null;
  let artistIntent = false;

  if (parts) {
    const exactOwned = list.some(
      (track) => normalizeText(track.artist) === artistNorm
    );
    kept = list.filter((track) =>
      artistOwnsTrack(track, parts.artist, !exactOwned)
    );
    artistIntent = true;
    if (!kept.length) missingArtist = parts.artist;
  } else {
    const exactArtistInTracks = list.some(
      (track) => normalizeText(track.artist) === norm
    );
    const own = list.filter((track) =>
      artistOwnsTrack(track, raw, !exactArtistInTracks)
    );
    const exactTitles = list.filter(
      (track) => normalizeText(track.title) === norm
    );
    const titlePrefixCount = list.filter((track) => {
      const title = normalizeText(track.title);
      return title.startsWith(norm + " ");
    }).length;
    const artistPrefixCount = list.filter((track) => {
      const artist = normalizeText(track.artist);
      return artist.startsWith(norm + " ") && !REMIX_UPLOAD.test(track.title || "");
    }).length;
    const exactArtistCard = artistList.some(
      (artist) => normalizeText(artist.name) === norm
    );
    const nearArtistCard = artistList.some((artist) =>
      nearWholeName(artist.name, raw)
    );
    const wordCount = tokenList(raw).length;
    const mood = MOOD_WORDS.has(norm);
    const artistSignal =
      artistPrefixCount >= 1 ||
      (!mood && (exactArtistCard || nearArtistCard));

    const referencedByMention =
      exactTitles.length > 0 &&
      exactTitles.some((track) => {
        const name = normalizeText(artistHead(track.artist));
        const nameWords = name.split(" ").filter((word) => word.length >= 4);
        if (!nameWords.length) return false;
        return list.some((other) => {
          if (exactTitles.includes(other)) return false;
          const title = normalizeText(other.title);
          return title.includes(name) || compactText(title).includes(compactText(name));
        });
      });

    if (own.length >= 1) {
      kept = own.slice();
      if (own.length === 1) {
        exactTitles.forEach((track) => {
          if (!kept.includes(track)) kept.push(track);
        });
      }
      artistIntent = true;
    } else if (exactTitles.length > 0) {
      const smallExact =
        exactTitles.length <= 3 || (wordCount <= 2 && exactTitles.length <= 4);
      const titleQuery =
        !mood &&
        smallExact &&
        titlePrefixCount >= 3 &&
        !referencedByMention;
      if (titleQuery) {
        kept = [];
        missingArtist = raw;
        artistIntent = true;
      } else if (mood) {
        // A mood or genre word should keep all its songs.
        kept = list;
      } else {
        // Show the real title matches, not uploads that only mention the name.
        kept = exactTitles;
      }
    } else if (!mood && wordCount >= 2 && wordCount <= 4 && titlePrefixCount >= 2) {
      kept = [];
      missingArtist = raw;
      artistIntent = true;
    } else if (wordCount === 1 && artistSignal && titlePrefixCount === 0) {
      kept = [];
      missingArtist = raw;
      artistIntent = true;
    }
  }

  const cards = filterArtistCards(artistList, artistRaw, {
    strict: strict || artistIntent || Boolean(missingArtist),
  });
  return { tracks: kept, artists: cards, missingArtist };
}

