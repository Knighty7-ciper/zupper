import {
  clearLyricsCache,
  getLyrics,
  pickLyricsResult,
  sameLyricsArtist,
} from "./lyrics";

function mockLyricsApi({ lrclib = [], ovh = {}, lrclibError = false } = {}) {
  global.fetch = jest.fn((input) => {
    const url = String(input);
    if (url.includes("lrclib.net")) {
      if (lrclibError) return Promise.reject(new Error("offline"));
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve(lrclib),
      });
    }
    if (url.includes("api.lyrics.ovh")) {
      const key = decodeURIComponent(
        url.replace("https://api.lyrics.ovh/v1/", "")
      );
      if (Object.prototype.hasOwnProperty.call(ovh, key)) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ lyrics: ovh[key] }),
        });
      }
      return Promise.resolve({
        ok: false,
        status: 404,
        json: () => Promise.resolve({}),
      });
    }
    return Promise.resolve({
      ok: false,
      status: 404,
      json: () => Promise.resolve({}),
    });
  });
}

beforeEach(() => {
  window.localStorage.clear();
  clearLyricsCache();
});

test("artist matching accepts a real collab and rejects an unrelated artist", () => {
  expect(sameLyricsArtist("SLANDER, Crankdat", "SLANDER")).toBe(true);
  expect(sameLyricsArtist("Mikhail Milchakov", "The O'Jays")).toBe(false);
  expect(sameLyricsArtist("Mikhail Milchakov", "Mikhail Milchakov")).toBe(true);
  expect(sameLyricsArtist("", "Anyone")).toBe(false);
});

test("rejects a same-title result by another artist", () => {
  const picked = pickLyricsResult(
    [
      {
        trackName: "The Choice",
        artistName: "The O'Jays",
        plainLyrics: "Wrong words from another song",
      },
    ],
    { title: "The Choice", artist: "Mikhail Milchakov", duration: 214 }
  );
  expect(picked).toBeNull();
});

test("accepts a LRCLIB result with the same artist and title", () => {
  const picked = pickLyricsResult(
    [
      {
        trackName: "The Choice",
        artistName: "Mikhail Milchakov",
        plainLyrics: "Line one\nLine two",
      },
    ],
    { title: "The Choice", artist: "Mikhail Milchakov", duration: 214 }
  );
  expect(picked).not.toBeNull();
  expect(picked.artistName).toBe("Mikhail Milchakov");
});

test("an instrumental by the right artist is reported as instrumental", async () => {
  mockLyricsApi({
    lrclib: [
      {
        trackName: "The Choice",
        artistName: "Mikhail Milchakov",
        instrumental: true,
        plainLyrics: "",
        syncedLyrics: "",
      },
    ],
  });
  const result = await getLyrics({
    title: "The Choice",
    artist: "Mikhail Milchakov",
    duration: 214,
  });
  expect(result).toMatchObject({
    synced: [],
    plain: [],
    instrumental: true,
  });
});

test("never shows another artist's words when LRCLIB and the fallback miss", async () => {
  mockLyricsApi({
    lrclib: [
      {
        trackName: "The Choice",
        artistName: "The O'Jays",
        plainLyrics: "Wrong words",
      },
    ],
  });
  const result = await getLyrics({
    title: "The Choice",
    artist: "Mikhail Milchakov",
    duration: 214,
  });
  expect(result).toBeNull();
  const urls = global.fetch.mock.calls.map((call) => String(call[0]));
  expect(urls.some((url) => url.includes("lrclib.net"))).toBe(true);
  expect(urls.some((url) => url.includes("api.lyrics.ovh"))).toBe(true);
});

test("falls back to lyrics.ovh, cleans plain lines and caches the hit", async () => {
  mockLyricsApi({
    lrclib: [],
    ovh: {
      "Coldplay/Yellow":
        "Paroles de la chanson Yellow par Coldplay\r\nLook at the stars\r\nLook at the stars\r\n\r\nAnd everything you do",
    },
  });
  const track = { title: "Yellow", artist: "Coldplay", duration: 266 };
  const first = await getLyrics(track);
  expect(first).toMatchObject({
    synced: [],
    plain: ["Look at the stars", "And everything you do"],
    instrumental: false,
    source: "lyrics.ovh",
  });
  const calls = global.fetch.mock.calls.length;
  const second = await getLyrics(track);
  expect(second.plain).toEqual(first.plain);
  expect(global.fetch.mock.calls.length).toBe(calls);
});
