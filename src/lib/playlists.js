export function newPlaylistId() {
  return `pl-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

export function loadStoredList(key) {
  try {
    if (typeof window === "undefined" || !window.localStorage) return [];
    const parsed = JSON.parse(window.localStorage.getItem(key) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
}

/** Small, serializable copy of a track that is safe to keep in a playlist. */
export function snapshotForPlaylist(track) {
  if (!track || !track.id) return null;
  const copy = {
    id: track.id,
    source: track.source,
    sourceKey: track.sourceKey || null,
    catalogId: track.catalogId || null,
    provider: track.provider || null,
    providerLabel: track.providerLabel || null,
    providerTag: track.providerTag || null,
    title: track.title || "Untitled",
    artist: track.artist || "Unknown artist",
    album: track.album || "",
    genre: track.genre || "",
    artwork: track.artwork || null,
    duration: track.duration || null,
    streamUrl: track.streamUrl || null,
    permalink: track.permalink || null,
    license: track.license || "",
    licenseUrl: track.licenseUrl || "",
    fileName: track.fileName || null,
    size: track.size || 0,
  };
  return copy;
}

export function sameTrack(a, b) {
  if (!a || !b) return false;
  if (a.id && b.id && a.id === b.id) return true;
  if (a.sourceKey && b.sourceKey && a.sourceKey === b.sourceKey) return true;
  return Boolean(a.catalogId && b.catalogId && a.catalogId === b.catalogId);
}
