export const AUDIO_EXTENSIONS = [
  "mp3",
  "wav",
  "ogg",
  "m4a",
  "aac",
  "flac",
  "opus",
  "weba",
  "webm",
];

export const AUDIO_ACCEPT = `audio/*,${AUDIO_EXTENSIONS.map((ext) => `.${ext}`).join(
  ","
)}`;

const MIME_BY_EXTENSION = {
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  m4a: "audio/mp4",
  aac: "audio/aac",
  flac: "audio/flac",
  opus: "audio/opus",
  weba: "audio/webm",
  webm: "audio/webm",
};

export function getExtension(fileName) {
  const clean = String(fileName || "")
    .split(/[?#]/)[0]
    .split("/")
    .pop();
  const dot = clean.lastIndexOf(".");
  return dot >= 0 ? clean.slice(dot + 1).toLowerCase() : "";
}

export function stripExtension(fileName) {
  const name = String(fileName || "").split("/").pop() || "";
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(0, dot) : name;
}

export function mimeForFileName(fileName, fallback = "audio/mpeg") {
  return MIME_BY_EXTENSION[getExtension(fileName)] || fallback || "audio/mpeg";
}

export function isAudioFileName(fileName) {
  return AUDIO_EXTENSIONS.indexOf(getExtension(fileName)) !== -1;
}

export function isAudioFile(file) {
  if (!file || !file.size) return false;
  if (isAudioFileName(file.name)) return true;
  return Boolean(file.type && file.type.indexOf("audio/") === 0);
}

export function formatTime(value) {
  const total = Math.floor(Number(value));
  if (!Number.isFinite(total) || total <= 0) return "0:00";
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(
      seconds
    ).padStart(2, "0")}`;
  }
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function formatBytes(bytes) {
  const value = Number(bytes);
  if (!Number.isFinite(value) || value <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let size = value;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  const digits = unit === 0 ? 0 : size >= 10 ? 1 : 2;
  return `${size.toFixed(digits)} ${units[unit]}`;
}

export function makeId(prefix = "track") {
  const random = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${random}`;
}

export function cleanTitleFromFileName(fileName) {
  let name = stripExtension(String(fileName || "").split("/").pop() || "");
  try {
    name = decodeURIComponent(name);
  } catch (error) {
    // Keep the raw name if it is not URL encoded.
  }
  name = name
    .replace(/^_+/, "")
    .replace(/_+/g, " ")
    .replace(/\s*-\s*/g, " ")
    .replace(/^\d{1,3}\s*[-._]\s*/, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!name) return "Untitled";
  return name
    .split(" ")
    .map((word) =>
      word ? word.charAt(0).toUpperCase() + word.slice(1) : word
    )
    .join(" ");
}

export function humanizeRepoName(repoName) {
  return cleanTitleFromFileName(repoName || "GitHub");
}

export function hashString(value) {
  let hash = 2166136261;
  const text = String(value || "");
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function readBytes(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result));
    reader.onerror = () =>
      reject(reader.error || new Error("Could not read this file."));
    reader.readAsArrayBuffer(blob);
  });
}

function readAscii(bytes, start, length) {
  let text = "";
  const end = Math.min(bytes.length, start + length);
  for (let i = start; i < end; i += 1) {
    text += String.fromCharCode(bytes[i]);
  }
  return text;
}

function decodeLatin(bytes) {
  try {
    return new TextDecoder("iso-8859-1").decode(bytes);
  } catch (error) {
    return readAscii(bytes, 0, bytes.length);
  }
}

function readSynchsafe(bytes, offset) {
  return (
    ((bytes[offset] & 0x7f) << 21) |
    ((bytes[offset + 1] & 0x7f) << 14) |
    ((bytes[offset + 2] & 0x7f) << 7) |
    (bytes[offset + 3] & 0x7f)
  );
}

function readUint32(bytes, offset) {
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  );
}

function bytesToDataUrl(bytes, mime) {
  const chunkSize = 0x8000;
  const chunks = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    chunks.push(String.fromCharCode.apply(null, chunk));
  }
  return `data:${mime};base64,${window.btoa(chunks.join(""))}`;
}

function decodeId3Text(data) {
  if (!data || !data.length) return "";
  const encoding = data[0];
  const body = data.subarray(1);
  let label = "iso-8859-1";
  if (encoding === 1) label = "utf-16";
  else if (encoding === 2) label = "utf-16be";
  else if (encoding === 3) label = "utf-8";

  let text = "";
  try {
    text = new TextDecoder(label).decode(body);
  } catch (error) {
    text = decodeLatin(body);
  }
  return text
    .split("\u0000")
    .join(" / ")
    .replace(/^\s*\/\s*/, "")
    .replace(/\s+\/\s*$/, "")
    .trim();
}

function parseApic(frame) {
  if (frame.length < 5) return null;
  const encoding = frame[0];
  let pos = 1;
  let mimeEnd = pos;
  while (mimeEnd < frame.length && frame[mimeEnd] !== 0) mimeEnd += 1;
  let mime = readAscii(frame, pos, mimeEnd - pos).trim();
  pos = mimeEnd + 1;
  if (pos >= frame.length) return null;

  // Skip the picture type byte.
  pos += 1;

  if (encoding === 1 || encoding === 2) {
    while (
      pos + 1 < frame.length &&
      !(frame[pos] === 0 && frame[pos + 1] === 0)
    ) {
      pos += 2;
    }
    pos += 2;
  } else {
    while (pos < frame.length && frame[pos] !== 0) pos += 1;
    pos += 1;
  }

  const image = frame.subarray(pos);
  if (!image.length) return null;
  if (image.length > 3 * 1024 * 1024) return null;

  mime = mime.toLowerCase();
  if (mime.indexOf("image/") !== 0) {
    if (image[0] === 0xff && image[1] === 0xd8) mime = "image/jpeg";
    else if (image[0] === 0x89 && image[1] === 0x50) mime = "image/png";
    else mime = "image/jpeg";
  }
  try {
    return bytesToDataUrl(image, mime);
  } catch (error) {
    return null;
  }
}

function parseId3v2(bytes) {
  const result = {};
  if (
    bytes.length < 10 ||
    bytes[0] !== 0x49 ||
    bytes[1] !== 0x44 ||
    bytes[2] !== 0x33
  ) {
    return result;
  }
  const version = bytes[3];
  if (version !== 3 && version !== 4) return result;

  const flags = bytes[5];
  const tagSize = readSynchsafe(bytes, 6);
  const end = Math.min(bytes.length, 10 + tagSize);
  let pos = 10;

  if (flags & 0x40) {
    if (version === 3 && pos + 4 <= end) {
      const extSize = readUint32(bytes, pos);
      pos += 4 + extSize;
    } else if (version === 4 && pos + 4 <= end) {
      pos += Math.max(readSynchsafe(bytes, pos), 6);
    }
  }

  while (pos + 10 <= end) {
    if (bytes[pos] === 0) break;
    const id = readAscii(bytes, pos, 4);
    if (!/^[A-Z0-9]{4}$/.test(id)) break;
    const size =
      version === 4
        ? readSynchsafe(bytes, pos + 4)
        : readUint32(bytes, pos + 4);
    const frameStart = pos + 10;
    const frameEnd = frameStart + size;
    if (size <= 0 || frameEnd > end) break;
    const frame = bytes.subarray(frameStart, frameEnd);

    if (id === "TIT2" && !result.title) {
      const value = decodeId3Text(frame);
      if (value) result.title = value;
    } else if (id === "TPE1" && !result.artist) {
      const value = decodeId3Text(frame);
      if (value) result.artist = value;
    } else if (id === "TALB" && !result.album) {
      const value = decodeId3Text(frame);
      if (value) result.album = value;
    } else if (id === "APIC" && !result.artwork) {
      const artwork = parseApic(frame);
      if (artwork) result.artwork = artwork;
    }
    pos = frameEnd;
  }
  return result;
}

async function readId3v1(file) {
  if (file.size < 128) return {};
  const bytes = await readBytes(file.slice(file.size - 128));
  if (readAscii(bytes, 0, 3) !== "TAG") return {};
  const readField = (start, length) =>
    decodeLatin(bytes.subarray(start, start + length))
      .split("\u0000")[0]
      .replace(/\s+/g, " ")
      .trim();
  return {
    title: readField(3, 30),
    artist: readField(33, 30),
    album: readField(63, 30),
  };
}

export async function readId3Tags(file) {
  let tags = {};
  try {
    const header = await readBytes(file.slice(0, 10));
    if (
      header.length >= 10 &&
      header[0] === 0x49 &&
      header[1] === 0x44 &&
      header[2] === 0x33
    ) {
      const tagSize = readSynchsafe(header, 6);
      if (tagSize > 0) {
        const limit = Math.min(
          file.size,
          10 + tagSize + 16,
          8 * 1024 * 1024
        );
        const tagBytes = await readBytes(file.slice(0, limit));
        tags = parseId3v2(tagBytes);
      }
    }
  } catch (error) {
    tags = {};
  }

  if (!tags.title || !tags.artist || !tags.album) {
    try {
      const v1 = await readId3v1(file);
      tags = Object.assign({}, v1, tags);
    } catch (error) {
      // Keep whatever tags were already found.
    }
  }
  return tags;
}

export function readAudioDuration(src) {
  return new Promise((resolve) => {
    let settled = false;
    const probe = new window.Audio();
    const finish = (value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      probe.onloadedmetadata = null;
      probe.onerror = null;
      probe.removeAttribute("src");
      try {
        probe.load();
      } catch (error) {
        // Ignore cleanup errors on old WebViews.
      }
      resolve(value);
    };
    const timer = setTimeout(() => finish(null), 7000);
    probe.preload = "metadata";
    probe.onloadedmetadata = () =>
      finish(Number.isFinite(probe.duration) ? probe.duration : null);
    probe.onerror = () => finish(null);
    probe.src = src;
  });
}

export async function buildLocalTrack(file) {
  const tags = await readId3Tags(file);
  const objectUrl = URL.createObjectURL(file);
  const duration = await readAudioDuration(objectUrl);
  URL.revokeObjectURL(objectUrl);
  const fallbackTitle = cleanTitleFromFileName(file.name);
  const extension = getExtension(file.name);
  return {
    id: makeId("local"),
    title: tags.title || fallbackTitle || "Untitled",
    artist: tags.artist || "Unknown artist",
    album: tags.album || "Local files",
    artwork: tags.artwork || null,
    duration: duration || null,
    fileName: file.name,
    mime: file.type || mimeForFileName(file.name),
    extension: extension || "mp3",
    size: file.size,
    source: "local",
    addedAt: Date.now(),
  };
}
