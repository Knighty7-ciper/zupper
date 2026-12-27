import {
  AUDIO_EXTENSIONS,
  cleanTitleFromFileName,
  formatBytes,
  getExtension,
  hashString,
  humanizeRepoName,
  mimeForFileName,
} from "./media";

export const DEMO_REPO = "Kylecamb/public-domain-free-music";
export const DEMO_REPO_NOTE =
  "9 public-domain tracks · CC0 1.0 · about 42 MB total";

const CACHE_PREFIX = "zupper_github_v1_";
const CACHE_MAX_AGE = 6 * 60 * 60 * 1000;

function readCache(key) {
  try {
    const raw = window.localStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.fetchedAt || !parsed.data) return null;
    if (Date.now() - parsed.fetchedAt > CACHE_MAX_AGE) return null;
    return parsed.data;
  } catch (error) {
    return null;
  }
}

function writeCache(key, data) {
  try {
    window.localStorage.setItem(
      CACHE_PREFIX + key,
      JSON.stringify({ fetchedAt: Date.now(), data })
    );
  } catch (error) {
    // A full or blocked localStorage must not stop GitHub imports.
  }
}

export function parseRepoInput(input) {
  let raw = String(input || "").trim();
  if (!raw) {
    throw new Error("Enter a GitHub repo, for example owner/repo.");
  }
  raw = raw
    .split(/[?#]/)[0]
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/^github\.com\//i, "")
    .replace(/\.git\/?$/i, "")
    .replace(/\/+$/, "");
  const parts = raw.split("/").filter(Boolean);
  if (parts.length < 2 || !parts[0] || !parts[1]) {
    throw new Error(
      "That does not look like a GitHub repo. Use owner/repo or a full GitHub URL."
    );
  }
  const owner = parts[0];
  const repo = parts[1];
  let branch = null;
  let subdir = "";
  if (parts[2] === "tree" && parts[3]) {
    try {
      branch = decodeURIComponent(parts[3]);
    } catch (error) {
      branch = parts[3];
    }
    subdir = parts.slice(4).join("/");
  }
  return {
    owner,
    repo,
    branch,
    subdir,
    fullName: `${owner}/${repo}`,
    key: `${owner}/${repo}/${branch || ""}/${subdir}`,
  };
}

async function githubGet(url) {
  let response;
  try {
    response = await fetch(url, {
      headers: {
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
    });
  } catch (error) {
    throw new Error(
      "Could not reach GitHub. Check your internet connection and try again."
    );
  }
  if (response.status === 404) {
    throw new Error(
      "Repository not found. Check the name, or make sure the repo is public."
    );
  }
  if (
    response.status === 403 ||
    response.status === 429 ||
    response.status === 401
  ) {
    let detail = "";
    try {
      const body = await response.json();
      detail = body && body.message ? body.message : "";
    } catch (error) {
      detail = "";
    }
    if (/rate limit/i.test(detail) || response.status === 429) {
      throw new Error(
        "GitHub's public request limit was reached. Wait a few minutes, or try a smaller repo."
      );
    }
    throw new Error(
      detail
        ? `GitHub refused the request: ${detail}`
        : "GitHub could not load this repository right now."
    );
  }
  if (!response.ok) {
    throw new Error(`GitHub returned an error (${response.status}).`);
  }
  return response.json();
}

function encodePath(path) {
  return String(path)
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
}

export function rawFileUrl(owner, repo, branch, path) {
  return `https://raw.githubusercontent.com/${encodeURIComponent(
    owner
  )}/${encodeURIComponent(repo)}/${encodePath(branch)}/${encodePath(path)}`;
}

function isAudioPath(path) {
  return AUDIO_EXTENSIONS.indexOf(getExtension(path)) !== -1;
}

function categoryForPath(path) {
  const parts = String(path).split("/");
  if (parts.length > 1) return parts[parts.length - 2].replace(/[_-]+/g, " ");
  return "";
}

export async function loadRepoCatalog(input, options = {}) {
  const parsed = parseRepoInput(input);
  const useCache = options.force !== true;
  if (useCache) {
    const cached = readCache(parsed.key);
    if (cached) return cached;
  }

  const info = await githubGet(
    `https://api.github.com/repos/${encodeURIComponent(
      parsed.owner
    )}/${encodeURIComponent(parsed.repo)}`
  );
  const branch = parsed.branch || info.default_branch || "main";
  const tree = await githubGet(
    `https://api.github.com/repos/${encodeURIComponent(
      parsed.owner
    )}/${encodeURIComponent(parsed.repo)}/git/trees/${encodeURIComponent(
      branch
    )}?recursive=1`
  );

  const prefix = parsed.subdir ? `${parsed.subdir.replace(/\/+$/, "")}/` : "";
  const blobs = (tree.tree || []).filter(
    (entry) =>
      entry.type === "blob" &&
      isAudioPath(entry.path) &&
      (!prefix || entry.path.indexOf(prefix) === 0)
  );

  const artist = humanizeRepoName(parsed.repo);
  const tracks = blobs.map((entry) => {
    const fileName = entry.path.split("/").pop() || entry.path;
    return {
      id: `gh-${hashString(
        `${parsed.fullName}/${branch}/${entry.path}`
      )}`,
      sourceKey: `github:${parsed.fullName}:${entry.path}`,
      title: cleanTitleFromFileName(fileName),
      artist,
      album: categoryForPath(entry.path) || artist,
      fileName,
      path: entry.path,
      extension: getExtension(fileName),
      mime: mimeForFileName(fileName),
      size: entry.size || 0,
      url: rawFileUrl(parsed.owner, parsed.repo, branch, entry.path),
      repo: parsed.fullName,
      branch,
    };
  });

  tracks.sort((a, b) => a.path.localeCompare(b.path));

  const totalSize = tracks.reduce((sum, track) => sum + (track.size || 0), 0);
  const license =
    info.license && info.license.spdx_id && info.license.spdx_id !== "NOASSERTION"
      ? info.license.spdx_id
      : "Check repo license";

  const catalog = {
    repo: {
      owner: parsed.owner,
      name: parsed.repo,
      fullName: info.full_name || parsed.fullName,
      branch,
      subdir: parsed.subdir || "",
      description: info.description || "A public GitHub repository.",
      license,
      htmlUrl: info.html_url || `https://github.com/${parsed.fullName}`,
      stars: info.stargazers_count || 0,
      defaultBranch: info.default_branch || branch,
    },
    tracks,
    totalSize,
    totalSizeLabel: formatBytes(totalSize),
    truncated: Boolean(tree.truncated),
    loadedAt: Date.now(),
  };
  writeCache(parsed.key, catalog);
  return catalog;
}

async function fetchAudioBlob(url, headers, fallbackMime) {
  let response;
  try {
    response = await fetch(url, headers ? { headers } : undefined);
  } catch (error) {
    const networkError = new Error(
      "Could not download this file. Check your internet connection."
    );
    networkError.network = true;
    throw networkError;
  }
  if (!response.ok) {
    const statusError = new Error(
      `GitHub returned an error while downloading (${response.status}).`
    );
    statusError.status = response.status;
    throw statusError;
  }
  const contentType = (response.headers.get("content-type") || "").toLowerCase();
  const isRawApi = contentType.indexOf("vnd.github.raw") !== -1;
  if (
    contentType.indexOf("text/") === 0 ||
    contentType.indexOf("application/xml") === 0 ||
    (contentType.indexOf("application/json") === 0 && !isRawApi)
  ) {
    throw new Error(
      "This file is not a direct audio file. It may use Git LFS or a download page."
    );
  }
  const blob = await response.blob();
  if (!blob || !blob.size) {
    throw new Error("GitHub returned an empty file.");
  }
  if (blob.type && blob.type.indexOf("audio/") === 0) return blob;
  // The API raw media type and some proxies do not return an audio MIME type.
  return new Blob([blob], { type: fallbackMime || "audio/mpeg" });
}

function apiRawFileUrl(track) {
  const parts = String(track.repo || "").split("/");
  if (parts.length !== 2 || !track.path) return null;
  const owner = encodeURIComponent(parts[0]);
  const repo = encodeURIComponent(parts[1]);
  const path = encodePath(track.path);
  const branch = encodeURIComponent(track.branch || "main");
  return `https://api.github.com/repos/${owner}/${repo}/contents/${path}?ref=${branch}`;
}

export async function downloadGithubFile(track) {
  let directError = null;
  try {
    return await fetchAudioBlob(track.url, null, track.mime);
  } catch (error) {
    directError = error;
  }

  // Some file names (for example names with a comma) make raw.githubusercontent.com
  // send duplicate Content-Disposition headers. Chromium rejects those responses.
  // The Contents API returns the same bytes as raw media with clean headers.
  const fallbackUrl = apiRawFileUrl(track);
  if (fallbackUrl) {
    try {
      return await fetchAudioBlob(
        fallbackUrl,
        { Accept: "application/vnd.github.raw" },
        track.mime
      );
    } catch (fallbackError) {
      if (fallbackError.status === 403 || fallbackError.status === 429) {
        throw new Error(
          "GitHub's download limit was reached. Wait a few minutes and try again."
        );
      }
      if (fallbackError.message && !fallbackError.network) {
        throw fallbackError;
      }
    }
  }

  throw (
    directError || new Error("Could not download this file. Try again in a moment.")
  );
}

export function buildGithubTrack(catalogTrack, blob) {
  return {
    id: catalogTrack.id,
    sourceKey: catalogTrack.sourceKey,
    title: catalogTrack.title,
    artist: catalogTrack.artist,
    album: catalogTrack.album,
    artwork: null,
    duration: null,
    fileName: catalogTrack.fileName,
    mime: blob.type || catalogTrack.mime || "audio/mpeg",
    extension: catalogTrack.extension || getExtension(catalogTrack.fileName),
    size: blob.size,
    source: "github",
    repo: catalogTrack.repo,
    path: catalogTrack.path,
    rawUrl: catalogTrack.url,
    addedAt: Date.now(),
  };
}
