import { Capacitor, registerPlugin } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";

const ZupperStorage = registerPlugin("ZupperStorage");
const DOWNLOADS_FOLDER = "Downloads/Zupper Music";

const DB_NAME = "zupper-music";
const DB_VERSION = 1;
const STORE_NAME = "tracks";
let dbPromise = null;

export function isNativePlatform() {
  try {
    return Capacitor.isNativePlatform();
  } catch (error) {
    return false;
  }
}

export function isAndroidNative() {
  try {
    return (
      Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android"
    );
  } catch (error) {
    return false;
  }
}

export function downloadsFolderLabel() {
  return isAndroidNative() ? DOWNLOADS_FOLDER : "Offline storage";
}

export function storageAdapterLabel() {
  return isNativePlatform() ? "Device file storage" : "Browser storage";
}

function openDb() {
  if (typeof window === "undefined" || !window.indexedDB) {
    return Promise.reject(
      new Error("This browser does not support offline storage.")
    );
  }
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    let request;
    try {
      request = window.indexedDB.open(DB_NAME, DB_VERSION);
    } catch (error) {
      reject(error);
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error || new Error("Could not open offline storage."));
    request.onblocked = () =>
      reject(
        new Error(
          "Offline storage is open in another tab. Close other Zupper tabs and try again."
        )
      );
  });
  return dbPromise;
}

function stripRecord(record) {
  if (!record) return null;
  const meta = Object.assign({}, record);
  delete meta.blob;
  return meta;
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () =>
      reject(reader.error || new Error("Could not read the audio data."));
    reader.readAsDataURL(blob);
  });
}

function base64ToBlob(base64, mime) {
  const clean = String(base64 || "").replace(/^data:[^,]+,/, "");
  const binary = window.atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime || "audio/mpeg" });
}

function idbRequest(mode, action) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        let tx;
        try {
          tx = db.transaction(STORE_NAME, mode);
        } catch (error) {
          reject(error);
          return;
        }
        let result;
        let actionError = null;
        try {
          action(tx.objectStore(STORE_NAME), (value) => {
            result = value;
          });
        } catch (error) {
          actionError = error;
          try {
            tx.abort();
          } catch (abortError) {
            // Ignore abort errors.
          }
        }
        tx.oncomplete = () => resolve(result);
        tx.onerror = () =>
          reject(actionError || tx.error || new Error("Offline storage failed."));
        tx.onabort = () =>
          reject(
            actionError ||
              tx.error ||
              new Error("Offline storage was interrupted.")
          );
      })
  );
}

export function describeStorageError(error) {
  if (!error) return "Something went wrong while saving this track.";
  const name = error.name || "";
  const message = error.message || "";
  if (
    name === "QuotaExceededError" ||
    /quota/i.test(name) ||
    /quota|storage space/i.test(message)
  ) {
    return "There is not enough storage space on this device. Remove some songs and try again.";
  }
  return message || "Something went wrong while saving this track.";
}

export function requestPersistentStorage() {
  try {
    if (
      typeof navigator !== "undefined" &&
      navigator.storage &&
      typeof navigator.storage.persist === "function"
    ) {
      navigator.storage.persist().catch(() => {});
    }
  } catch (error) {
    // Persistence is a best-effort request.
  }
}

export async function requestStoragePermission() {
  requestPersistentStorage();
  if (!isAndroidNative()) return { granted: true };
  try {
    const state = await ZupperStorage.checkPermission();
    if (state && state.granted) return { granted: true };
    const result = await ZupperStorage.requestPermission();
    return { granted: Boolean(result && result.granted) };
  } catch (error) {
    return { granted: false };
  }
}

export async function downloadCatalogToDownloads({
  id,
  url,
  fileName,
  mime,
  onProgress,
}) {
  if (!isAndroidNative()) {
    throw new Error(
      "Saving to the Downloads folder is only available in the Zupper app."
    );
  }
  let handle = null;
  if (onProgress) {
    try {
      handle = await ZupperStorage.addListener("downloadProgress", (data) => {
        if (data && data.id === id) {
          onProgress(Math.max(0, Math.min(100, Number(data.percent) || 0)));
        }
      });
    } catch (error) {
      handle = null;
    }
  }
  try {
    const result = await ZupperStorage.downloadAudio({ id, url, fileName, mime });
    return {
      uri: (result && result.uri) || "",
      path: (result && result.path) || `${DOWNLOADS_FOLDER}/${fileName}`,
      size: (result && result.size) || 0,
      fileName: (result && result.fileName) || fileName,
    };
  } catch (error) {
    const message = String(
      (error && (error.message || error.errorMessage)) || ""
    );
    if (
      (error && error.code === "PERMISSION_REQUIRED") ||
      /storage access/i.test(message)
    ) {
      throw new Error(
        "Allow storage access so Zupper can save songs to Downloads/Zupper Music."
      );
    }
    throw new Error(message || "Could not download this song right now.");
  } finally {
    if (handle && handle.remove) {
      try {
        handle.remove();
      } catch (error) {
        // Listener may already be gone.
      }
    }
  }
}

export async function saveDownloadRecord(track, fileInfo) {
  const record = Object.assign({}, track, {
    storage: "downloads",
    nativeUri: fileInfo.uri,
    nativePath: fileInfo.path,
    folder: DOWNLOADS_FOLDER,
    size: fileInfo.size || (track && track.size) || 0,
  });
  delete record.blob;
  await idbRequest("readwrite", (store) => {
    store.put(record);
  });
  return record;
}

function normalizeStoredRecord(record) {
  if (!record || !record.id) return null;
  const next = Object.assign({}, record);
  delete next.blob;
  // Older releases could save a download without the catalog keys. Rebuild
  // them so search, the library and the player agree it is already saved.
  if (!next.source) next.source = next.storage ? "download" : "local";
  if (!next.catalogId && /^catalog-/.test(String(next.id))) {
    next.catalogId = String(next.id).replace(/^catalog-/, "");
  }
  if (!next.sourceKey && next.catalogId) {
    next.sourceKey = `catalog:${next.catalogId}`;
  }
  if (!next.fileName && next.title) {
    next.fileName = `${next.artist ? `${next.artist} - ` : ""}${next.title}.mp3`;
  }
  if (
    next.storage === "downloads" &&
    !next.nativeUri &&
    !next.nativePath &&
    next.fileName
  ) {
    next.nativePath = `${DOWNLOADS_FOLDER}/${next.fileName}`;
  }
  return next;
}

export async function listStoredTracks() {
  const records = await idbRequest("readonly", (store, setResult) => {
    const request = store.getAll();
    request.onsuccess = () => setResult(request.result || []);
  });
  return (records || [])
    .map(normalizeStoredRecord)
    .filter(Boolean)
    .sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
}

function nativePathFor(track) {
  const safeId = String(track.id || "track").replace(/[^a-zA-Z0-9_-]/g, "-");
  const rawExt = String(track.extension || "mp3").toLowerCase();
  const safeExt = /^[a-z0-9]+$/.test(rawExt) ? rawExt : "mp3";
  return `zupper-tracks/${safeId}.${safeExt}`;
}

async function deleteNativeFile(path) {
  if (!path || !isNativePlatform()) return;
  try {
    await Filesystem.deleteFile({ path, directory: Directory.Data });
  } catch (error) {
    // The file may already be gone.
  }
}

export async function saveTrack(track, blob) {
  if (!blob || !blob.size) throw new Error("The audio file is empty.");
  const cleanTrack = Object.assign({}, track);
  delete cleanTrack.blob;

  if (isNativePlatform()) {
    const nativePath = nativePathFor(cleanTrack);
    const base64 = await blobToBase64(blob);
    await Filesystem.writeFile({
      path: nativePath,
      data: base64,
      directory: Directory.Data,
      recursive: true,
    });
    const record = Object.assign({}, cleanTrack, {
      storage: "native",
      nativePath,
    });
    try {
      await idbRequest("readwrite", (store) => {
        store.put(record);
      });
    } catch (error) {
      await deleteNativeFile(nativePath);
      throw error;
    }
    return record;
  }

  const record = Object.assign({}, cleanTrack, {
    storage: "idb",
    blob,
  });
  await idbRequest("readwrite", (store) => {
    store.put(record);
  });
  return stripRecord(record);
}

export async function loadTrackBlob(track) {
  if (!track) throw new Error("This track is missing from your library.");
  if (track.storage === "downloads" && isAndroidNative()) {
    const file = await ZupperStorage.readAudio({
      uri: track.nativeUri,
      path: track.nativePath,
      mime: track.mime || "audio/mpeg",
    });
    if (file && typeof file.data === "string") {
      return base64ToBlob(file.data, file.mime || track.mime || "audio/mpeg");
    }
    throw new Error(
      "The downloaded song file could not be read from Downloads/Zupper Music."
    );
  }
  if (track.storage === "native" && track.nativePath && isNativePlatform()) {
    const file = await Filesystem.readFile({
      path: track.nativePath,
      directory: Directory.Data,
    });
    if (typeof file.data === "string") {
      return base64ToBlob(file.data, track.mime || "audio/mpeg");
    }
    if (file.data instanceof Blob) return file.data;
    throw new Error("The saved audio file could not be read.");
  }
  const record = await idbRequest("readonly", (store, setResult) => {
    const request = store.get(track.id);
    request.onsuccess = () => setResult(request.result || null);
  });
  if (!record) {
    throw new Error(
      "The audio file is missing from storage. Remove the track and add it again."
    );
  }
  if (record.blob instanceof Blob) return record.blob;
  if (record.nativePath && isNativePlatform()) {
    const file = await Filesystem.readFile({
      path: record.nativePath,
      directory: Directory.Data,
    });
    if (typeof file.data === "string") {
      return base64ToBlob(file.data, track.mime || "audio/mpeg");
    }
  }
  throw new Error(
    "The audio file is missing from storage. Remove the track and add it again."
  );
}

export async function removeTrack(track) {
  if (!track || !track.id) return;
  if (track.storage === "downloads" && isAndroidNative()) {
    try {
      await ZupperStorage.deleteAudio({
        uri: track.nativeUri,
        path: track.nativePath,
      });
    } catch (error) {
      // The file may already be gone from Downloads.
    }
  } else if (track.nativePath) {
    await deleteNativeFile(track.nativePath);
  }
  await idbRequest("readwrite", (store) => {
    store.delete(track.id);
  });
}
