export function isSpotifyRaw(track) {
  return Boolean(
    track &&
      track.name &&
      track.id &&
      (Array.isArray(track.artists) || track.album)
  );
}

export function canonicalTrackId(track) {
  if (!track) return "";
  if (track.spotifyId) return `spotify-${track.spotifyId}`;
  if (isSpotifyRaw(track)) return `spotify-${track.id}`;
  return track.id || track.sourceKey || "";
}

export function normalizeTrackForLike(track) {
  if (!track) return null;
  if (track.spotifyId) return Object.assign({}, track);
  if (isSpotifyRaw(track)) {
    const album = track.album || {};
    const image =
      album.images && album.images[0] ? album.images[0].url : null;
    return {
      id: `spotify-${track.id}`,
      spotifyId: track.id,
      source: "spotify",
      title: track.name || "Untitled",
      artist:
        (track.artists || [])
          .map((artist) => artist && artist.name)
          .filter(Boolean)
          .join(", ") || "Unknown artist",
      album: album.name || "",
      artwork: image,
      duration: track.duration_ms ? track.duration_ms / 1000 : 0,
    };
  }
  return {
    id: track.id,
    source: track.source || "local",
    sourceKey: track.sourceKey || null,
    catalogId: track.catalogId || null,
    streamUrl: track.streamUrl || null,
    downloadable: Boolean(track.downloadable),
    title: track.title || "Untitled",
    artist: track.artist || "Unknown artist",
    album: track.album || "",
    artwork: track.artwork || null,
    duration: track.duration || 0,
  };
}

export function isTrackLiked(likedTracks, track) {
  const id = canonicalTrackId(track);
  if (!id) return false;
  return (likedTracks || []).some((liked) => liked.id === id);
}

export function spotifyFromLiked(track) {
  return {
    id: track.spotifyId || String(track.id || "").replace(/^spotify-/, ""),
    name: track.title || "Untitled",
    artists: [{ name: track.artist || "Unknown artist" }],
    album: {
      name: track.album || "",
      images: track.artwork ? [{ url: track.artwork }] : [],
    },
    duration_ms: track.duration ? track.duration * 1000 : 0,
  };
}
