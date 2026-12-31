import {
  normalizeText,
  queryWords,
  splitQueryParts,
  buildAudiusQueries,
  buildArtistQueries,
  buildLeaveOneOutQueries,
  artistHint,
  rankTracks,
  rankArtists,
} from "./search";

const redComet = {
  id: "catalog-red-comet",
  title:
    "Trivecta, Slander, Gryffin & Egzod - A Better Wyrd X All U Need To Know x Remedy (Red Comet Mashup)",
  artist: "Red Comet · Future Bass",
  album: "Future Bass",
  duration: 195,
  playCount: 4200,
};

const intro = {
  id: "audius-intro",
  title: "Slander - Intro",
  artist: "SLANDER",
  album: "Intro",
  duration: 180,
  playCount: 90000,
};

const slanderous = {
  id: "audius-slanderous",
  title: "Slanderous Ways",
  artist: "Random Band",
  album: "Noise",
  duration: 190,
  playCount: 100,
};

const loveSong = {
  id: "audius-love",
  title: "All You Need Is Love",
  artist: "The Beatles",
  album: "Love",
  duration: 210,
  playCount: 50000,
};

describe("query parsing", () => {
  test("normalizes accents, punctuation and the word u", () => {
    expect(normalizeText("  Beyoncé – All U Need To Know! ")).toBe(
      "beyonce all you need to know"
    );
    expect(normalizeText("AC/DC & Friends")).toBe("ac dc and friends");
    expect(normalizeText(null)).toBe("");
  });

  test("keeps the word you when building ranking words", () => {
    expect(queryWords("Slander - All U Need To Know")).toEqual([
      "slander",
      "all",
      "you",
      "need",
      "know",
    ]);
    expect(queryWords("the of to")).toEqual([]);
  });

  test("splits artist and title around a dash", () => {
    expect(splitQueryParts("slander - all you need to know")).toEqual([
      "slander",
      "all you need to know",
    ]);
    expect(splitQueryParts("slander – all you need to know")).toEqual([
      "slander",
      "all you need to know",
    ]);
    expect(splitQueryParts("slander — all you need to know")).toEqual([
      "slander",
      "all you need to know",
    ]);
  });

  test("splits title and artist around the word by", () => {
    expect(splitQueryParts("all you need to know by slander")).toEqual([
      "all you need to know",
      "slander",
    ]);
    expect(splitQueryParts("slander")).toBeNull();
    expect(splitQueryParts("")).toBeNull();
    // A plain space is not a separator, and a dash without spaces is kept.
    expect(splitQueryParts("all you need to know")).toBeNull();
    expect(splitQueryParts("jay-z")).toBeNull();
  });

  test("builds catalog queries that drop filler words and try both parts", () => {
    const queries = buildAudiusQueries("slander - all you need to know");
    expect(queries[0]).toBe("slander all need know");
    expect(queries).toContain("slander");
    expect(queries).toContain("all you need to know");
    expect(queries).toContain("slander all");
    expect(queries.length).toBeLessThanOrEqual(4);
  });

  test("relaxes a long phrase with leave-one-out queries", () => {
    const queries = buildLeaveOneOutQueries("slander all you need to know");
    expect(queries).toEqual([
      "all need know",
      "slander need know",
      "slander all know",
      "slander all need",
    ]);
    expect(buildLeaveOneOutQueries("slander")).toEqual([]);
  });

  test("finds the artist hint and artist queries", () => {
    expect(artistHint("slander - all you need to know")).toBe("slander");
    expect(artistHint("all you need to know by slander")).toBe("slander");
    expect(artistHint("notd")).toBe("notd");
    expect(buildArtistQueries("slander - all you need to know")).toEqual([
      "slander",
    ]);
    expect(buildArtistQueries("chris brown")).toEqual([
      "chris brown",
      "chris",
      "brown",
    ]);
    expect(buildAudiusQueries("")).toEqual([]);
    expect(buildArtistQueries("")).toEqual([]);
  });
});

describe("rankTracks", () => {
  const pool = [redComet, intro, slanderous, loveSong];

  test("'slander - all you need to know' finds the song and drops unrelated slander tracks", () => {
    const ids = rankTracks(pool, "slander - all you need to know").map(
      (track) => track.id
    );
    expect(ids).toEqual(["catalog-red-comet"]);
  });

  test("the same search without a dash still returns only real matches", () => {
    const ids = rankTracks(pool, "slander all you need to know").map(
      (track) => track.id
    );
    expect(ids).toEqual(["catalog-red-comet"]);
  });

  test("'title by artist' order also works", () => {
    const ids = rankTracks(pool, "all you need to know by slander").map(
      (track) => track.id
    );
    expect(ids).toEqual(["catalog-red-comet"]);
  });

  test("tolerates a missing letter in the artist name", () => {
    const ids = rankTracks(pool, "slandr - all you need to know").map(
      (track) => track.id
    );
    expect(ids).toEqual(["catalog-red-comet"]);
  });

  test("tolerates a wrong letter in the artist name", () => {
    const ids = rankTracks(pool, "slandar all you need to know").map(
      (track) => track.id
    );
    expect(ids).toEqual(["catalog-red-comet"]);
    const single = rankTracks(pool, "slandar").map((track) => track.id);
    expect(single).toContain("catalog-red-comet");
    expect(single).toContain("audius-intro");
    expect(single).not.toContain("audius-slanderous");
  });

  test("exact and complete titles win over partial ones", () => {
    const exact = {
      id: "exact",
      title: "Love Story",
      artist: "Taylor Swift",
      album: "Fearless",
      duration: 235,
      playCount: 10,
    };
    const partial = {
      id: "partial",
      title: "Love Story (Taylor's Version)",
      artist: "Taylor Swift",
      album: "Fearless",
      duration: 235,
      playCount: 10,
    };
    const ids = rankTracks([partial, exact], "love story").map(
      (track) => track.id
    );
    expect(ids[0]).toBe("exact");
  });

  test("an artist's own songs rank above songs that only name the artist in the title", () => {
    const own = {
      id: "own",
      title: "Under The Influence",
      artist: "Chris Brown",
      album: "Indigo",
      duration: 204,
      playCount: 900,
    };
    const ownCollab = {
      id: "own-collab",
      title: "Go Crazy",
      artist: "Chris Brown & Young Thug",
      album: "Slime & B",
      duration: 176,
      playCount: 800,
    };
    const remixTitle = {
      id: "remix-title",
      title: "Chris Brown - Under The Influence (DJ Remix)",
      artist: "DJ Mix",
      album: "Remixes",
      duration: 210,
      playCount: 90000,
    };
    const titledAfterHim = {
      id: "titled",
      title: "Chris Brown",
      artist: "Some Band",
      album: "Names",
      duration: 190,
      playCount: 90000,
    };
    const ids = rankTracks(
      [remixTitle, titledAfterHim, ownCollab, own],
      "chris brown"
    ).map((track) => track.id);
    expect(ids[0]).toBe("own");
    expect(ids.indexOf("own")).toBeLessThan(ids.indexOf("remix-title"));
    expect(ids.indexOf("own-collab")).toBeLessThan(ids.indexOf("remix-title"));
    expect(ids.indexOf("own")).toBeLessThan(ids.indexOf("titled"));
  });

  test("higher play count breaks a tie", () => {
    const quiet = {
      id: "quiet",
      title: "Night Drive",
      artist: "Neon",
      album: "Drive",
      duration: 200,
      playCount: 10,
    };
    const popular = {
      id: "popular",
      title: "Night Drive",
      artist: "Neon",
      album: "Drive",
      duration: 200,
      playCount: 50000,
    };
    expect(
      rankTracks([quiet, popular], "night drive").map((track) => track.id)
    ).toEqual(["popular", "quiet"]);
  });

  test("supports an optional limit and ignores empty input", () => {
    expect(
      rankTracks(pool, "slander - all you need to know", { limit: 1 })
    ).toHaveLength(1);
    expect(rankTracks(pool, "")).toEqual([]);
    expect(rankTracks([], "slander")).toEqual([]);
    expect(rankTracks(null, "slander")).toEqual([]);
  });
});

describe("rankArtists", () => {
  const artists = [
    {
      id: "audius-slander",
      name: "SLANDER",
      provider: "audius",
      handle: "SlanderOfficial",
      trackCount: 1,
      followers: 185,
    },
    {
      id: "audius-slawder",
      name: "SLAWDER",
      provider: "audius",
      handle: "slawder666",
      trackCount: 12,
      followers: 957,
    },
    {
      id: "audius-slanderfan",
      name: "Slanderfan",
      provider: "audius",
      handle: "Slanderfan",
      trackCount: 0,
      followers: 22,
    },
    {
      id: "audius-slander-empty",
      name: "SLANDER",
      provider: "audius",
      handle: "SLANDERMUSIC",
      trackCount: 0,
      followers: 3,
    },
    {
      id: "audius-slade",
      name: "Slade",
      provider: "audius",
      handle: "djyoungslade",
      trackCount: 12,
      followers: 23949,
    },
    {
      id: "audius-notd-empty",
      name: "NOTD",
      provider: "audius",
      handle: "NOTD",
      trackCount: 0,
      followers: 38,
    },
  ];

  test("exact artist names rank first and artists with no songs are hidden", () => {
    const ranked = rankArtists(artists, "slander - all you need to know");
    const ids = ranked.map((artist) => artist.id);
    expect(ids[0]).toBe("audius-slander");
    expect(ids[1]).toBe("audius-slawder");
    expect(ids).not.toContain("audius-slanderfan");
    expect(ids).not.toContain("audius-slander-empty");
    expect(ids).not.toContain("audius-slade");
  });

  test("an artist with no songs does not show an empty profile", () => {
    expect(rankArtists(artists, "notd")).toEqual([]);
  });

  test("a long search still shows an artist whose whole name is in the query", () => {
    const ranked = rankArtists(artists, "slander all you need to know");
    expect(ranked[0].id).toBe("audius-slander");
  });

  test("tolerates a typo in the artist name", () => {
    const ranked = rankArtists(artists, "slandr");
    expect(ranked[0].id).toBe("audius-slander");
    const ids = ranked.map((artist) => artist.id);
    expect(ids).not.toContain("audius-slade");
  });

  test("respects the limit option", () => {
    expect(rankArtists(artists, "slander", { limit: 1 })).toHaveLength(1);
    expect(rankArtists([], "slander")).toEqual([]);
    expect(rankArtists(artists, "")).toEqual([]);
  });
});
