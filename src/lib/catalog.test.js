function jsonResponse(body) {
  return Promise.resolve({
    ok: true,
    status: 200,
    json: () => Promise.resolve(body),
    headers: { get: () => "application/json" },
  });
}

function audiusTrack(index, overrides = {}) {
  return Object.assign(
    {
      id: `audius-track-${index}`,
      title: `Love Song ${index}`,
      duration: 200,
      play_count: 5000 - index,
      genre: "Pop",
      artwork: {},
      user: { name: `Artist ${index % 5}`, handle: `artist${index % 5}` },
      permalink: `/artist/track-${index}`,
    },
    overrides
  );
}

function audiusUser(name, handle, trackCount) {
  return {
    id: `user-${handle}`,
    name,
    handle,
    track_count: trackCount,
    follower_count: 10,
    profile_picture: {},
  };
}

let mockState;

function defaultState() {
  return {
    audiusTracks: () => [],
    audiusUsers: () => [],
    artistTracks: [],
    jamendoTracks: () => [],
  };
}

function installFetch() {
  global.fetch = jest.fn((input) => {
    const url = String(input);
    const parsed = new URL(url);
    if (url.includes("api.audius.co/v1/tracks/search")) {
      const query = parsed.searchParams.get("query") || "";
      return jsonResponse({ data: mockState.audiusTracks(query) });
    }
    if (url.includes("api.audius.co/v1/users/search")) {
      const query = parsed.searchParams.get("query") || "";
      return jsonResponse({ data: mockState.audiusUsers(query) });
    }
    if (/\/v1\/users\/[^/]+\/tracks/.test(url)) {
      return jsonResponse({ data: mockState.artistTracks });
    }
    if (url.includes("api.jamendo.com/v3.0/tracks")) {
      const query = parsed.searchParams.get("search") || "";
      return jsonResponse({ results: mockState.jamendoTracks(query) });
    }
    if (url.includes("archive.org/advancedsearch.php")) {
      return jsonResponse({ response: { docs: [] } });
    }
    return jsonResponse({});
  });
}

function loadCatalog() {
  return require("./catalog");
}

beforeEach(() => {
  jest.resetModules();
  delete process.env.REACT_APP_JAMENDO_CLIENT_ID;
  window.localStorage.clear();
  mockState = defaultState();
  installFetch();
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("searchCatalogPage pagination", () => {
  test("keeps up to 160 ranked songs, 20 per page, with numbered pages and a cache", async () => {
    mockState.audiusTracks = () =>
      Array.from({ length: 190 }, (_, index) => audiusTrack(index));
    const catalog = loadCatalog();

    const page1 = await catalog.searchCatalogPage("love");
    expect(page1.total).toBe(160);
    expect(page1.totalPages).toBe(8);
    expect(page1.page).toBe(1);
    expect(page1.pageSize).toBe(20);
    expect(page1.items).toHaveLength(20);
    expect(page1.artists).toEqual([]);

    const callsAfterFirst = global.fetch.mock.calls.length;
    expect(callsAfterFirst).toBeGreaterThan(0);

    const page2 = await catalog.searchCatalogPage("love", { page: 2 });
    expect(page2.page).toBe(2);
    expect(page2.items).toHaveLength(20);
    expect(page2.items.map((track) => track.id)).not.toEqual(
      page1.items.map((track) => track.id)
    );
    expect(page2.total).toBe(160);

    const page4 = await catalog.searchCatalogPage("love", { page: 4 });
    expect(page4.items).toHaveLength(20);
    expect(
      new Set(
        page1.items
          .concat(page2.items, page4.items)
          .map((track) => track.id)
      ).size
    ).toBe(60);

    const page8 = await catalog.searchCatalogPage("love", { page: 8 });
    expect(page8.items).toHaveLength(20);

    // A page past the end clamps to the last page.
    const page99 = await catalog.searchCatalogPage("love", { page: 99 });
    expect(page99.page).toBe(8);
    expect(page99.items.map((track) => track.id)).toEqual(
      page8.items.map((track) => track.id)
    );

    // Later pages come from the cached ranked pool, not from new requests.
    expect(global.fetch.mock.calls.length).toBe(callsAfterFirst);
    const keys = Object.keys(window.localStorage);
    expect(
      keys.some((key) => key.startsWith("zupper_music_v7_search:love"))
    ).toBe(true);
  });

  test("returns an empty page for a query that is too short", async () => {
    const catalog = loadCatalog();
    const result = await catalog.searchCatalogPage("a");
    expect(result).toEqual({
      items: [],
      artists: [],
      missingArtist: null,
      page: 1,
      pageSize: 20,
      total: 0,
      totalPages: 0,
    });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test("clearCatalogCache removes saved searches", async () => {
    mockState.audiusTracks = () => [audiusTrack(1)];
    const catalog = loadCatalog();
    await catalog.searchCatalogPage("love");
    expect(
      Object.keys(window.localStorage).some((key) =>
        key.startsWith("zupper_music_v7_")
      )
    ).toBe(true);
    catalog.clearCatalogCache();
    expect(
      Object.keys(window.localStorage).some((key) =>
        key.startsWith("zupper_music_v7_")
      )
    ).toBe(false);
  });
});

describe("'slander - all you need to know' search", () => {
  const redCometRaw = {
    id: "red-comet",
    title:
      "Trivecta, Slander, Gryffin & Egzod - A Better Wyrd X All U Need To Know x Remedy (Red Comet Mashup)",
    duration: 195,
    play_count: 4200,
    genre: "Future Bass",
    artwork: {},
    user: { name: "Red Comet · Future Bass", handle: "redcomet" },
  };
  const genuineRaw = {
    id: "genuine",
    title: "All You Need To Know",
    duration: 200,
    play_count: 52000,
    genre: "Electronic",
    artwork: {},
    user: { name: "SLANDER", handle: "slanderofficial" },
  };
  const introRaw = {
    id: "intro",
    title: "Slander - Intro",
    duration: 180,
    play_count: 90000,
    genre: "Electronic",
    artwork: {},
    user: { name: "SLANDER", handle: "slanderofficial" },
  };
  const slanderousRaw = {
    id: "slanderous",
    title: "Slanderous Ways",
    duration: 180,
    play_count: 50,
    genre: "Rock",
    artwork: {},
    user: { name: "Random Band", handle: "random" },
  };
  const clipRaw = {
    id: "short-clip",
    title: "Slander - All You Need To Know (teaser)",
    duration: 20,
    play_count: 10,
    genre: "Electronic",
    artwork: {},
    user: { name: "SLANDER", handle: "slanderofficial" },
  };

  beforeEach(() => {
    mockState.audiusTracks = (query) =>
      /(slander|slandr|slandar|all you need|all need know)/i.test(query)
        ? [genuineRaw, introRaw, slanderousRaw, clipRaw, redCometRaw]
        : [];
    mockState.audiusUsers = (query) =>
      /^sland/i.test(query)
        ? [
            audiusUser("SLANDER", "SlanderOfficial", 1),
            audiusUser("SLAWDER", "slawder666", 12),
            audiusUser("Slanderfan", "Slanderfan", 0),
            audiusUser("Slade", "djyoungslade", 12),
          ]
        : [];
  });

  test("finds the artist's own song and drops the mashup, clips and fan tracks", async () => {
    const catalog = loadCatalog();
    const result = await catalog.searchCatalogPage(
      "slander - all you need to know"
    );
    expect(result.items.map((track) => track.id)).toEqual([
      "catalog-genuine",
    ]);
    expect(result.total).toBe(1);
    expect(result.missingArtist).toBeNull();
    const track = result.items[0];
    expect(track.preview).toBe(false);
    expect(track.duration).toBe(200);
    expect(track.provider).toBe("audius");
    expect(catalog.isDownloadAllowed(track)).toBe(true);
  });

  test("lists only the exact artist name, not lookalike fan profiles", async () => {
    const catalog = loadCatalog();
    const result = await catalog.searchCatalogPage(
      "slander - all you need to know"
    );
    expect(result.artists.map((artist) => artist.name)).toEqual(["SLANDER"]);
    expect(result.artists[0].provider).toBe("audius");
    expect(result.artists[0].trackCount).toBe(1);
  });

  test("a misspelled artist still finds the real song and the artist", async () => {
    const catalog = loadCatalog();
    const result = await catalog.searchCatalogPage(
      "slandar - all you need to know"
    );
    expect(result.items.map((track) => track.id)).toEqual([
      "catalog-genuine",
    ]);
    expect(result.artists.map((artist) => artist.name)).toEqual(["SLANDER"]);
  });

  test("an artist with no open songs returns a clear missing notice, not remixes", async () => {
    mockState.audiusTracks = () => [
      {
        id: "drake-beat",
        title: "God's Plan (Drake Type Beat)",
        duration: 190,
        play_count: 4000,
        genre: "Hip-Hop",
        artwork: {},
        user: { name: "Drake x IDzeroNo", handle: "idzerono" },
      },
      {
        id: "drake-remix",
        title: "Drake - God's Plan (Remix)",
        duration: 210,
        play_count: 3500,
        genre: "Hip-Hop",
        artwork: {},
        user: { name: "DJ Fan Uploads", handle: "fanuploads" },
      },
      {
        id: "drake-remix-2",
        title: "Drake - One Dance Remix",
        duration: 200,
        play_count: 2500,
        genre: "Hip-Hop",
        artwork: {},
        user: { name: "Fan Two", handle: "fantwo" },
      },
      {
        id: "drake-remix-3",
        title: "Drake - Hotline Bling Cover",
        duration: 205,
        play_count: 2000,
        genre: "Hip-Hop",
        artwork: {},
        user: { name: "Fan Three", handle: "fanthree" },
      },
      {
        id: "drake-junk-title",
        title: "Drake",
        duration: 180,
        play_count: 20,
        genre: "Hip-Hop",
        artwork: {},
        user: { name: "Some Uploader", handle: "someuploader" },
      },
    ];
    mockState.audiusUsers = () => [
      audiusUser("Drake Campana", "drakecampana", 8),
      audiusUser("Michael Drake", "michaeldrake", 6),
      audiusUser("SLAWDER", "slawder666", 12),
    ];
    const catalog = loadCatalog();
    const result = await catalog.searchCatalogPage("drake");
    expect(result.items).toEqual([]);
    expect(result.artists).toEqual([]);
    expect(result.missingArtist).toBe("drake");
  });
});

describe("getArtistTracks for the open catalog", () => {
  test("sorts by play count, drops clips and pages the songs", async () => {
    mockState.artistTracks = Array.from({ length: 26 }, (_, index) => ({
      id: `at-${index}`,
      title: `Artist Track ${index}`,
      duration: index === 25 ? 20 : 180,
      play_count: index * 10,
      genre: "Pop",
      artwork: {},
      user: { name: "DJ Test", handle: "djtest" },
    }));
    const catalog = loadCatalog();
    const artist = {
      id: "audius-dj",
      name: "DJ Test",
      handle: "djtest",
      provider: "audius",
      trackCount: 25,
    };

    const page1 = await catalog.getArtistTracks(artist, { page: 1 });
    expect(page1.total).toBe(25);
    expect(page1.totalPages).toBe(2);
    expect(page1.items).toHaveLength(20);
    expect(page1.items[0].id).toBe("catalog-at-24");
    expect(page1.items.every((track) => track.duration === 180)).toBe(true);

    const callsAfterFirst = global.fetch.mock.calls.length;
    const page2 = await catalog.getArtistTracks(artist, { page: 2 });
    expect(page2.items).toHaveLength(5);
    expect(page2.items[4].id).toBe("catalog-at-0");
    const late = await catalog.getArtistTracks(artist, { page: 9 });
    expect(late.page).toBe(2);
    expect(global.fetch.mock.calls.length).toBe(callsAfterFirst);
  });
});

describe("isDownloadAllowed", () => {
  test("allows full open songs and blocks previews and clips", () => {
    const catalog = loadCatalog();
    expect(catalog.isDownloadAllowed(null)).toBe(false);
    expect(catalog.isDownloadAllowed({ provider: "audius" })).toBe(true);
    expect(catalog.isDownloadAllowed({ provider: "archive" })).toBe(true);
    expect(catalog.isDownloadAllowed({ preview: true, provider: "audius" })).toBe(
      false
    );
    expect(catalog.isDownloadAllowed({ provider: "jamendo" })).toBe(false);
    expect(
      catalog.isDownloadAllowed({
        provider: "jamendo",
        downloadUrl: "https://example.com/file.mp3",
      })
    ).toBe(true);
  });
});

describe("Jamendo catalog when a client ID is set", () => {
  test("adds full Jamendo songs, keeps the client ID in the request and allows only permitted downloads", async () => {
    process.env.REACT_APP_JAMENDO_CLIENT_ID = "test-client-id";
    mockState.jamendoTracks = () => [
      {
        id: 101,
        name: "Sunrise",
        artist_name: "Indie Band",
        album_name: "Dawn",
        duration: 214,
        audio: "https://prod-1.storage.jamendo.com/?trackid=101&format=mp32",
        audiodownload:
          "https://prod-1.storage.jamendo.com/?trackid=101&format=mp32&from=app",
        audiodownload_allowed: true,
        album_image: "https://img.jamendo.com/album.jpg",
        license_ccurl: "https://creativecommons.org/licenses/by/4.0/",
        shareurl: "https://www.jamendo.com/track/101",
        musicinfo: { tags: { genres: ["Pop"] } },
      },
      {
        id: 102,
        name: "Sunrise",
        artist_name: "Other Band",
        album_name: "Dawn",
        duration: 200,
        audio: "https://prod-1.storage.jamendo.com/?trackid=102&format=mp32",
        audiodownload: "",
        audiodownload_allowed: false,
        musicinfo: { tags: { genres: ["Dance"] } },
      },
      {
        id: 103,
        name: "Sunrise clip",
        artist_name: "Clip Band",
        duration: 20,
        audio: "https://prod-1.storage.jamendo.com/?trackid=103&format=mp32",
      },
    ];
    const catalog = loadCatalog();
    expect(catalog.jamendoEnabled()).toBe(true);

    const page = await catalog.searchCatalogPage("sunrise");
    const jamendo = page.items.filter((track) => track.provider === "jamendo");
    expect(jamendo).toHaveLength(2);
    expect(jamendo.every((track) => track.preview === false)).toBe(true);
    expect(jamendo.find((track) => track.id === "jamendo-101")).toMatchObject({
      title: "Sunrise",
      artist: "Indie Band",
      duration: 214,
      genre: "Pop",
    });
    expect(jamendo.find((track) => track.id === "jamendo-103")).toBeUndefined();

    expect(
      catalog.isDownloadAllowed(jamendo.find((track) => track.id === "jamendo-101"))
    ).toBe(true);
    expect(
      catalog.isDownloadAllowed(jamendo.find((track) => track.id === "jamendo-102"))
    ).toBe(false);

    const jamendoCall = global.fetch.mock.calls
      .map((call) => String(call[0]))
      .find((url) => url.includes("api.jamendo.com"));
    expect(jamendoCall).toContain("client_id=test-client-id");
    expect(jamendoCall).toContain("include=musicinfo+licenses");
    expect(jamendoCall).toContain("audioformat=mp32");
  });

  test("stays off without a client ID", () => {
    const catalog = loadCatalog();
    expect(catalog.jamendoEnabled()).toBe(false);
  });
});
