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
  artistOwnsTrack,
  filterArtistCards,
  filterSearchMatches,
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

describe("honest artist matches", () => {
  test("artist ownership accepts exact names and real collabs, not remixes or beat tags", () => {
    expect(
      artistOwnsTrack(
        { artist: "SLANDER", title: "All You Need To Know" },
        "slander"
      )
    ).toBe(true);
    expect(
      artistOwnsTrack(
        { artist: "SLANDER, Crankdat, Asking Alexandria", title: "Kneel Before Me" },
        "slander"
      )
    ).toBe(true);
    expect(
      artistOwnsTrack(
        { artist: "SLANDER", title: "All You Need To Know" },
        "slandar"
      )
    ).toBe(true);
    expect(
      artistOwnsTrack(
        {
          artist: "Red Comet · Future Bass",
          title: "Slander - All You Need To Know (Red Comet Mashup)",
        },
        "slander"
      )
    ).toBe(false);
    expect(
      artistOwnsTrack(
        { artist: "Drake x IDzeroNo", title: "God's Plan Type Beat" },
        "drake"
      )
    ).toBe(false);
    expect(
      artistOwnsTrack(
        { artist: "Drake x IDzeroNo", title: "God's Plan" },
        "drake"
      )
    ).toBe(false);
  });

  test("structured search prefers the artist's own song and falls back to related uploads", () => {
    const tracks = [
      {
        id: "mashup",
        artist: "Red Comet · Future Bass",
        title: "Slander - All You Need To Know (Mashup)",
        provider: "audius",
      },
      {
        id: "genuine",
        artist: "SLANDER",
        title: "All You Need To Know",
        provider: "audius",
      },
    ];
    const artists = [
      { id: "a1", name: "SLANDER", trackCount: 5 },
      { id: "a2", name: "SLAWDER", trackCount: 12 },
    ];
    const kept = filterSearchMatches(tracks, artists, "slander - all you need to know");
    expect(kept.tracks.map((track) => track.id)).toEqual(["genuine"]);
    expect(kept.artists.map((artist) => artist.name)).toEqual(["SLANDER"]);

    const fallback = filterSearchMatches(
      [tracks[0]],
      artists,
      "slander - all you need to know"
    );
    expect(fallback.tracks.map((track) => track.id)).toEqual(["mashup"]);
    expect(fallback.artists.map((artist) => artist.name)).toEqual(["SLANDER"]);
  });

  test("plain artist search keeps full songs when no owned songs exist, without lookalike profiles", () => {
    const tracks = [
      {
        id: "beat",
        artist: "Drake x IDzeroNo",
        title: "God's Plan Type Beat",
        provider: "audius",
      },
      {
        id: "remix-1",
        artist: "DJ Fan Uploads",
        title: "Drake - God's Plan (Remix)",
        provider: "audius",
      },
      {
        id: "remix-2",
        artist: "Fan Two",
        title: "Drake - One Dance Remix",
        provider: "audius",
      },
      {
        id: "remix-3",
        artist: "Fan Three",
        title: "Drake - Hotline Bling Cover",
        provider: "audius",
      },
      {
        id: "remix-4",
        artist: "Fan Four",
        title: "Drake - Rich Flex Slowed",
        provider: "audius",
      },
      {
        id: "junk-title",
        artist: "Some Uploader",
        title: "Drake",
        provider: "audius",
      },
    ];
    const artists = [
      { id: "a1", name: "Drake Campana", trackCount: 8 },
      { id: "a2", name: "Michael Drake", trackCount: 6 },
    ];
    const result = filterSearchMatches(tracks, artists, "drake");
    expect(result.tracks.map((track) => track.id)).toEqual([
      "beat",
      "remix-1",
      "remix-2",
      "remix-3",
      "remix-4",
      "junk-title",
    ]);
    expect(result.artists).toEqual([]);
  });

  test("a mood or genre search keeps every matching song", () => {
    const tracks = [
      { id: "c1", artist: "Chillhop Music", title: "Chill Pill" },
      { id: "c2", artist: "Other Artist", title: "Chill Night" },
    ];
    const result = filterSearchMatches(tracks, [], "chill");
    expect(result.tracks.map((track) => track.id)).toEqual(["c1", "c2"]);
  });

  test("a real artist keeps all of their own songs", () => {
    const tracks = [
      {
        id: "m1",
        artist: "Mikhail Milchakov",
        title: "The Choice",
        provider: "jamendo",
      },
      {
        id: "m2",
        artist: "Mikhail Milchakov",
        title: "Morning Light",
        provider: "jamendo",
      },
    ];
    const result = filterSearchMatches(tracks, [], "mikhail milchakov");
    expect(result.tracks.map((track) => track.id)).toEqual(["m1", "m2"]);
  });

  test("a title search keeps the exact-title song and a same-name artist's own track", () => {
    const tracks = [
      {
        id: "mikhail",
        artist: "Mikhail Milchakov",
        title: "The Choice",
        provider: "jamendo",
      },
      {
        id: "choice-band",
        artist: "The Choice",
        title: "Hold On",
        provider: "audius",
      },
    ];
    const result = filterSearchMatches(
      tracks,
      [{ id: "a1", name: "The Choice", trackCount: 1 }],
      "the choice"
    );
    expect(result.tracks.map((track) => track.id)).toEqual([
      "choice-band",
      "mikhail",
    ]);
  });

  test("artist cards keep the exact name and drop lookalikes and empty profiles", () => {
    const artists = [
      { id: "a1", name: "SLANDER", trackCount: 5 },
      { id: "a2", name: "SLAWDER", trackCount: 12 },
      { id: "a3", name: "Slanderfan", trackCount: 0 },
      { id: "a4", name: "Slade", trackCount: 12 },
    ];
    expect(
      filterArtistCards(artists, "slander", { strict: true }).map((a) => a.name)
    ).toEqual(["SLANDER"]);
    expect(
      filterArtistCards(artists, "slandar", { strict: true }).map((a) => a.name)
    ).toEqual(["SLANDER"]);
  });
});
