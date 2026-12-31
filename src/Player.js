import React, { useCallback, useEffect, useRef, useState } from "react";
import { useStateValue } from "./StateProvider";
import Sidebar from "./Sidebar";
import Header from "./Header";
import Body from "./Body";
import Footer from "./Footer";
import SearchView from "./views/SearchView";
import LibraryView from "./views/LibraryView";
import NowPlaying from "./components/NowPlaying";
import PlaylistPicker from "./components/PlaylistPicker";
import SettingsSheet from "./components/SettingsSheet";
import PlaylistView from "./views/PlaylistView";
import HomeIcon from "@material-ui/icons/Home";
import SearchIcon from "@material-ui/icons/Search";
import LibraryMusicIcon from "@material-ui/icons/LibraryMusic";
import FavoriteIcon from "@material-ui/icons/Favorite";
import { snapshotForPlaylist } from "./lib/playlists";
import UpdatePrompt from "./components/UpdatePrompt";
import { showToast } from "./components/Toast";
import {
  AUDIO_ACCEPT,
  buildLocalTrack,
  isAudioFile,
} from "./lib/media";
import {
  describeStorageError,
  downloadCatalogToDownloads,
  isAndroidNative,
  listStoredTracks,
  loadTrackBlob,
  removeTrack,
  requestPersistentStorage,
  requestStoragePermission,
  saveDownloadRecord,
  saveTrack,
} from "./lib/localDb";
import {
  buildCatalogLocalTrack,
  catalogFileName,
  downloadCatalogTrack,
  isDownloadAllowed,
} from "./lib/catalog";
import {
  canonicalTrackId,
  normalizeTrackForLike,
  spotifyFromLiked,
} from "./lib/tracks";
import { useAppUpdate } from "./lib/appUpdate";
import {
  isNativeMediaAvailable,
  mediaGetState,
  mediaNext,
  mediaPause,
  mediaPrevious,
  mediaResume,
  mediaSeek,
  mediaSetFavourite,
  mediaSetOptions,
  mediaSetQueue,
  mediaSetVolume,
  mediaStop,
  onMediaEvent,
} from "./lib/nativeMedia";
import "./Player.css";

const NATIVE_QUEUE_KEY = "zupper_native_queue_v1";

function tracksForQueue(queueIds, localTracks) {
  return (queueIds || [])
    .map((id) => (localTracks || []).find((track) => track.id === id))
    .filter(Boolean);
}

function readNativeQueue() {
  try {
    const parsed = JSON.parse(
      window.localStorage.getItem(NATIVE_QUEUE_KEY) || "[]"
    );
    return Array.isArray(parsed) ? parsed.filter(Boolean).slice(0, 200) : [];
  } catch (error) {
    return [];
  }
}

function writeNativeQueue(tracks) {
  try {
    window.localStorage.setItem(
      NATIVE_QUEUE_KEY,
      JSON.stringify((tracks || []).filter(Boolean).slice(0, 200))
    );
  } catch (error) {
    // The live queue still works when storage is full.
  }
}

function Player({ spotify }) {
  const [state, dispatch] = useStateValue();
  const { view, volume, likedTracks } = state;

  const [hydrated, setHydrated] = useState(false);
  const [importing, setImporting] = useState(false);
  const [savingIds, setSavingIds] = useState({});
  const [nowPlayingOpen, setNowPlayingOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [playlistPickerTrack, setPlaylistPickerTrack] = useState(null);
  const [sleepEndsAt, setSleepEndsAt] = useState(0);
  const [sleepRemaining, setSleepRemaining] = useState(0);

  const stateRef = useRef(state);
  stateRef.current = state;

  const audioRef = useRef(null);
  if (
    !audioRef.current &&
    typeof window !== "undefined" &&
    typeof window.Audio === "function"
  ) {
    const audio = new window.Audio();
    audio.preload = "metadata";
    audioRef.current = audio;
  }

  const objectUrlRef = useRef(null);
  const playTokenRef = useRef(0);
  const endedRef = useRef(() => {});
  const fileInputRef = useRef(null);
  const mountedRef = useRef(true);
  const downloadingCatalogRef = useRef(new Set());
  const streamQueueRef = useRef([]);
  const nativeMediaRef = useRef(isNativeMediaAvailable());
  const nativeTracksRef = useRef(
    typeof window !== "undefined" ? readNativeQueue() : []
  );
  const nativeActiveRef = useRef(false);

  const notify = useCallback(
    (message, tone = "info") => showToast(dispatch, message, tone),
    [dispatch]
  );

  const update = useAppUpdate(notify);

  const recordRecent = useCallback(
    (track) => {
      const snapshot = snapshotForPlaylist(track);
      if (snapshot) dispatch({ type: "ADD_RECENT", track: snapshot });
    },
    [dispatch]
  );

  const pauseForSleep = useCallback(async () => {
    const current = stateRef.current;
    if (current.playbackSource === "spotify" && current.token) {
      const api = current.spotify || spotify;
      if (api) {
        try {
          await api.pause();
        } catch (error) {
          // Spotify may not have an active device.
        }
      }
    } else if (nativeMediaRef.current && nativeActiveRef.current) {
      try {
        await mediaPause();
      } catch (error) {
        // The service may already be paused.
      }
    } else if (audioRef.current) {
      audioRef.current.pause();
    }
    dispatch({ type: "SET_PLAYING", playing: false });
    notify("Sleep timer ended. Playback paused.", "info");
  }, [dispatch, notify, spotify]);

  useEffect(() => {
    if (!sleepEndsAt) {
      setSleepRemaining(0);
      return undefined;
    }
    const tick = () => {
      const remaining = Math.max(
        0,
        Math.round((sleepEndsAt - Date.now()) / 1000)
      );
      setSleepRemaining(remaining);
      if (remaining <= 0) {
        setSleepEndsAt(0);
        pauseForSleep();
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [sleepEndsAt, pauseForSleep]);

  const handleSetSleepTimer = useCallback(
    (minutes) => {
      const value = Number(minutes) || 0;
      if (value <= 0) {
        setSleepEndsAt(0);
        notify("Sleep timer off.", "info");
        return;
      }
      setSleepEndsAt(Date.now() + value * 60000);
      notify(`Sleep timer set for ${value} minutes.`, "success");
    },
    [notify]
  );

  useEffect(() => {
    const onAddToPlaylist = (event) => {
      if (event && event.detail) setPlaylistPickerTrack(event.detail);
    };
    window.addEventListener("zupper:add-to-playlist", onAddToPlaylist);
    return () =>
      window.removeEventListener("zupper:add-to-playlist", onAddToPlaylist);
  }, []);

  // Android background playback sends state here. The notification, lock screen
  // and headset buttons drive the same queue.
  useEffect(() => {
    if (!nativeMediaRef.current) return undefined;
    let cancelled = false;
    const handles = [];

    const sync = (data) => {
      if (cancelled || !data) return;
      const tracks =
        nativeTracksRef.current && nativeTracksRef.current.length
          ? nativeTracksRef.current
          : readNativeQueue();
      if (tracks.length) nativeTracksRef.current = tracks;
      let track = null;
      if (
        typeof data.index === "number" &&
        data.index >= 0 &&
        data.index < tracks.length
      ) {
        track = tracks[data.index];
      }
      if (!track && data.id) {
        track =
          tracks.find((item) => item.id === data.id) ||
          stateRef.current.localTracks.find((item) => item.id === data.id) ||
          null;
      }
      // The song may still be playing in the native service after the app
      // reopened. Rebuild it from the service snapshot so the footer and the
      // full player never say "Nothing playing".
      if (!track && data.id) {
        const streamUrl =
          typeof data.url === "string" && /^https?:\/\//i.test(data.url)
            ? data.url
            : null;
        track = {
          id: data.id,
          title: data.title || "Untitled",
          artist: data.artist || "Unknown artist",
          artwork: data.artwork || null,
          duration: Number(data.duration) || 0,
          source: streamUrl ? "catalog" : "local",
          streamUrl,
          preview: Boolean(data.preview),
        };
      }
      if (track) {
        nativeActiveRef.current = true;
        const current = stateRef.current;
        if (
          current.localCurrentId !== track.id ||
          current.localCurrentTrack !== track
        ) {
          dispatch({ type: "SET_LOCAL_CURRENT", id: track.id, track });
        }
        const idx = tracks.findIndex((item) => item.id === track.id);
        if (idx >= 0) {
          const ids = tracks.map((item) => item.id);
          if (
            current.queueIndex !== idx ||
            current.queueIds.length !== ids.length
          ) {
            dispatch({ type: "SET_QUEUE", ids, index: idx, tracks });
          }
        } else if (!current.queueTracks || current.queueTracks.length === 0) {
          dispatch({
            type: "SET_QUEUE",
            ids: [track.id],
            index: 0,
            tracks: [track],
          });
        }
      } else if (data.id) {
        dispatch({ type: "SET_LOCAL_CURRENT", id: data.id });
      }
      dispatch({ type: "SET_PLAYBACK_SOURCE", source: "local" });
      dispatch({ type: "SET_PLAYING", playing: Boolean(data.playing) });
      if (typeof data.duration === "number" && data.duration > 0) {
        dispatch({ type: "SET_LOCAL_DURATION", value: data.duration });
      }
      if (typeof data.position === "number" && data.playing) {
        dispatch({ type: "SET_LOCAL_PROGRESS", value: data.position });
      }
    };

    const add = (event, handler) => {
      onMediaEvent(event, handler)
        .then((handle) => {
          if (cancelled) {
            if (handle && handle.remove) {
              try {
                handle.remove();
              } catch (error) {
                // Listener is already gone.
              }
            }
          } else {
            handles.push(handle);
          }
        })
        .catch(() => {});
    };

    add("state", sync);
    add("progress", (data) => {
      if (cancelled || !data) return;
      if (typeof data.position === "number") {
        dispatch({ type: "SET_LOCAL_PROGRESS", value: data.position });
      }
      if (typeof data.duration === "number" && data.duration > 0) {
        dispatch({ type: "SET_LOCAL_DURATION", value: data.duration });
      }
    });
    add("favourite", (data) => {
      if (cancelled || !data || !data.id) return;
      const track =
        (nativeTracksRef.current || []).find((item) => item.id === data.id) ||
        stateRef.current.localTracks.find((item) => item.id === data.id);
      const like = track ? normalizeTrackForLike(track) : null;
      if (!like) return;
      const isLikedNow = stateRef.current.likedTracks.some(
        (item) => item.id === like.id
      );
      if (Boolean(data.favourite) !== isLikedNow) {
        dispatch({ type: "TOGGLE_LIKED", track: like });
        notify(
          data.favourite
            ? `Added "${like.title}" to Favourite songs.`
            : `Removed "${like.title}" from Favourite songs.`,
          data.favourite ? "success" : "info"
        );
      }
    });
    add("error", (data) => {
      if (cancelled) return;
      dispatch({ type: "SET_PLAYING", playing: false });
      notify(
        (data && data.message) || "This song could not be played.",
        "error"
      );
    });
    add("stopped", () => {
      if (cancelled) return;
      nativeActiveRef.current = false;
      dispatch({ type: "SET_PLAYING", playing: false });
    });

    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      mediaGetState()
        .then((data) => {
          if (data && data.id) sync(data);
        })
        .catch(() => {});
    };
    document.addEventListener("visibilitychange", refresh);
    mediaGetState()
      .then((data) => {
        if (!cancelled && data && data.id) sync(data);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", refresh);
      handles.forEach((handle) => {
        if (handle && handle.remove) {
          try {
            handle.remove();
          } catch (error) {
            // Listener is already gone.
          }
        }
      });
    };
  }, [dispatch, notify]);

  const setSaving = useCallback((id, active) => {
    if (!id) return;
    setSavingIds((previous) => {
      const next = Object.assign({}, previous);
      if (active) next[id] = true;
      else delete next[id];
      return next;
    });
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        "zupper_liked_tracks",
        JSON.stringify(likedTracks || [])
      );
    } catch (error) {
      // Likes still work in memory when storage is blocked.
    }
  }, [likedTracks]);

  const navigate = useCallback(
    (viewName, filter) => {
      dispatch({ type: "SET_VIEW", view: viewName, filter });
      const scroller = document.querySelector(".player__view");
      if (scroller) scroller.scrollTop = 0;
    },
    [dispatch]
  );

  useEffect(
    () => () => {
      mountedRef.current = false;
    },
    []
  );

  // Load the offline library from IndexedDB (and native files on Capacitor).
  useEffect(() => {
    mountedRef.current = true;
    let cancelled = false;
    requestPersistentStorage();
    requestStoragePermission()
      .then((result) => {
        if (cancelled) return;
        if (result && result.granted === false) {
          notify(
            "Storage access is off. Allow it to save songs.",
            "info"
          );
        }
      })
      .catch(() => {});
    listStoredTracks()
      .then((tracks) => {
        if (cancelled) return;
        dispatch({ type: "SET_LOCAL_TRACKS", tracks });
        setHydrated(true);
      })
      .catch((error) => {
        if (cancelled) return;
        setHydrated(true);
        notify(
          `Could not read your library: ${describeStorageError(error)}`,
          "error"
        );
      });
    return () => {
      cancelled = true;
    };
  }, [dispatch, notify]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  const nativeDescriptorFor = useCallback((track) => {
    const current = stateRef.current;
    const saved = current.localTracks.find(
      (item) =>
        item.id === track.id ||
        (track.sourceKey && item.sourceKey === track.sourceKey) ||
        (track.catalogId && item.catalogId === track.catalogId)
    );
    const playable = saved || track;
    let url = "";
    let path = "";
    let appData = false;
    if (playable.storage === "downloads" && playable.nativeUri) {
      url = playable.nativeUri;
    } else if (playable.storage === "native" && playable.nativePath) {
      path = playable.nativePath;
      appData = true;
    } else if (playable.streamUrl) {
      url = playable.streamUrl;
    } else if (playable.catalogId) {
      url = `https://api.audius.co/v1/tracks/${encodeURIComponent(
        playable.catalogId
      )}/stream?app_name=Zupper`;
    } else if (playable.nativeUri) {
      url = playable.nativeUri;
    }
    const like = normalizeTrackForLike(playable);
    const favourite = Boolean(
      like && current.likedTracks.some((item) => item.id === like.id)
    );
    return {
      id: playable.id,
      url,
      path,
      appData,
      title: playable.title || "Untitled",
      artist: playable.artist || "Unknown artist",
      artwork: playable.artwork || "",
      duration: Number(playable.duration) || 0,
      favourite,
      preview: Boolean(playable.preview),
    };
  }, []);

  const playNativeQueue = useCallback(
    (queueTracks, indexInQueue) => {
      if (!nativeMediaRef.current) return;
      const current = stateRef.current;
      const input = queueTracks && queueTracks.length ? queueTracks.slice() : [];
      if (!input.length) return;
      const resolved = input
        .map((track) => {
          if (!track) return null;
          const saved = current.localTracks.find(
            (item) =>
              item.id === track.id ||
              (track.sourceKey && item.sourceKey === track.sourceKey) ||
              (track.catalogId && item.catalogId === track.catalogId)
          );
          return saved || track;
        })
        .filter(Boolean);
      if (!resolved.length) return;
      let index =
        typeof indexInQueue === "number" ? indexInQueue : 0;
      if (index < 0 || index >= resolved.length) index = 0;
      nativeTracksRef.current = resolved;
      streamQueueRef.current = resolved;
      nativeActiveRef.current = true;
      writeNativeQueue(resolved);
      const currentTrack = resolved[index];
      const api = current.spotify || spotify;
      const wasSpotify = current.playbackSource === "spotify";

      dispatch({
        type: "SET_PLAYBACK_SOURCE",
        source: "local",
      });
      dispatch({
        type: "SET_LOCAL_CURRENT",
        id: currentTrack.id,
        track: currentTrack,
      });
      dispatch({
        type: "SET_QUEUE",
        ids: resolved.map((item) => item.id),
        tracks: resolved,
        index,
      });
      recordRecent(currentTrack);
      dispatch({ type: "SET_LOCAL_PROGRESS", value: 0 });
      dispatch({
        type: "SET_LOCAL_DURATION",
        value: currentTrack.duration || 0,
      });
      dispatch({ type: "SET_PLAYING", playing: true });

      if (wasSpotify && current.token && api) {
        Promise.resolve()
          .then(() => api.pause())
          .catch(() => {});
      }

      const items = resolved.map((track) => nativeDescriptorFor(track));
      mediaSetQueue(items, index, {
        repeat: current.repeat,
        shuffle: current.shuffle,
        autoplay: true,
      })
        .then(() => mediaSetVolume(current.volume || 0.8))
        .catch(() => {
          nativeActiveRef.current = false;
          dispatch({ type: "SET_PLAYING", playing: false });
          notify("Could not start playback. Tap the song again.", "error");
        });
    },
    [dispatch, nativeDescriptorFor, notify, recordRecent, spotify]
  );

  const startLocalPlayback = useCallback(
    async (track, queueTracks, indexInQueue) => {
      const audio = audioRef.current;
      if (!audio || !track) return;
      const requestId = playTokenRef.current + 1;
      playTokenRef.current = requestId;

      const queue =
        queueTracks && queueTracks.length ? queueTracks.slice() : [track];
      let index =
        typeof indexInQueue === "number"
          ? indexInQueue
          : queue.findIndex((item) => item.id === track.id);
      if (index < 0 || !queue[index] || queue[index].id !== track.id) {
        index = queue.findIndex((item) => item.id === track.id);
      }
      if (index < 0) {
        queue.unshift(track);
        index = 0;
      }

      if (nativeMediaRef.current) {
        playNativeQueue(queue, index);
        return;
      }

      try {
        const blob = await loadTrackBlob(track);
        if (requestId !== playTokenRef.current) return;
        const url = URL.createObjectURL(blob);
        if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = url;
        audio.src = url;
        audio.volume = stateRef.current.volume;
        try {
          audio.currentTime = 0;
        } catch (error) {
          // Some streams are not seekable until metadata loads.
        }

        const before = stateRef.current;
        const api = before.spotify || spotify;
        const wasSpotify = before.playbackSource === "spotify";

        dispatch({ type: "SET_PLAYBACK_SOURCE", source: "local" });
        dispatch({ type: "SET_LOCAL_CURRENT", id: track.id, track });
        dispatch({
          type: "SET_QUEUE",
          ids: queue.map((item) => item.id),
          tracks: queue,
          index,
        });
        recordRecent(track);
        dispatch({ type: "SET_LOCAL_PROGRESS", value: 0 });
        dispatch({
          type: "SET_LOCAL_DURATION",
          value: track.duration || 0,
        });

        if (wasSpotify && before.token && api) {
          Promise.resolve()
            .then(() => api.pause())
            .catch(() => {});
        }

        await audio.play();
        if (requestId === playTokenRef.current) {
          dispatch({ type: "SET_PLAYING", playing: true });
        }
      } catch (error) {
        if (requestId !== playTokenRef.current) return;
        if (error && error.name === "AbortError") return;
        dispatch({ type: "SET_PLAYING", playing: false });
        notify(
          error && error.message
            ? error.message
            : "Could not play this song. Remove it and add it again.",
          "error"
        );
      }
    },
    [dispatch, notify, playNativeQueue, recordRecent, spotify]
  );

  const startCatalogStream = useCallback(
    async (catalogTrack, queueTracks, indexInQueue) => {
      const audio = audioRef.current;
      if (!audio || !catalogTrack) return;
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        notify(
          "You are offline.",
          "info"
        );
        return;
      }
      const requestId = playTokenRef.current + 1;
      playTokenRef.current = requestId;

      const queue =
        queueTracks && queueTracks.length ? queueTracks.slice() : [catalogTrack];
      let index =
        typeof indexInQueue === "number"
          ? indexInQueue
          : queue.findIndex((item) => item.id === catalogTrack.id);
      if (index < 0 || !queue[index] || queue[index].id !== catalogTrack.id) {
        index = queue.findIndex((item) => item.id === catalogTrack.id);
      }
      if (index < 0) {
        queue.unshift(catalogTrack);
        index = 0;
      }
      streamQueueRef.current = queue;

      if (nativeMediaRef.current) {
        playNativeQueue(queue, index);
        return;
      }

      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
      audio.src = catalogTrack.streamUrl;
      audio.volume = stateRef.current.volume;

      const before = stateRef.current;
      const api = before.spotify || spotify;
      const wasSpotify = before.playbackSource === "spotify";

      dispatch({ type: "SET_PLAYBACK_SOURCE", source: "local" });
      dispatch({ type: "SET_LOCAL_CURRENT", id: catalogTrack.id, track: catalogTrack });
      dispatch({
        type: "SET_QUEUE",
        ids: queue.map((item) => item.id),
        tracks: queue,
        index,
      });
      recordRecent(catalogTrack);
      dispatch({ type: "SET_LOCAL_PROGRESS", value: 0 });
      dispatch({
        type: "SET_LOCAL_DURATION",
        value: catalogTrack.duration || 0,
      });

      if (wasSpotify && before.token && api) {
        Promise.resolve()
          .then(() => api.pause())
          .catch(() => {});
      }

      try {
        await audio.play();
        if (requestId === playTokenRef.current) {
          dispatch({ type: "SET_PLAYING", playing: true });
        }
      } catch (error) {
        if (requestId !== playTokenRef.current) return;
        if (error && error.name === "AbortError") return;
        dispatch({ type: "SET_PLAYING", playing: false });
        notify(
          "Could not play this song. Check your connection.",
          "error"
        );
      }
    },
    [dispatch, notify, playNativeQueue, recordRecent, spotify]
  );

  const playFromQueue = useCallback(
    (track, queue, index) => {
      if (!track) return;
      const saved = stateRef.current.localTracks.find(
        (item) => item.id === track.id
      );
      if (saved) {
        startLocalPlayback(saved, queue, index);
        return;
      }
      if (track.source === "catalog" || track.catalogId || track.streamUrl) {
        startCatalogStream(track, queue, index);
        return;
      }
      startLocalPlayback(track, queue, index);
    },
    [startCatalogStream, startLocalPlayback]
  );

  const handlePlayLocal = useCallback(
    (track, queueTracks) => {
      if (!track) return;
      let queue =
        queueTracks && queueTracks.length
          ? queueTracks
          : stateRef.current.localTracks;
      let index = queue.findIndex((item) => item.id === track.id);
      if (index === -1) {
        queue = [track];
        index = 0;
      }
      startLocalPlayback(track, queue, index);
    },
    [startLocalPlayback]
  );

  const findSavedCatalogTrack = useCallback((catalogTrack, tracks) => {
    if (!catalogTrack) return null;
    return (tracks || []).find(
      (track) =>
        (track.sourceKey && track.sourceKey === catalogTrack.sourceKey) ||
        (track.catalogId && track.catalogId === catalogTrack.catalogId) ||
        track.id === catalogTrack.id
    );
  }, []);

  const ensureCatalogSaved = useCallback(
    async (catalogTrack, options = {}) => {
      if (!catalogTrack || catalogTrack.source !== "catalog") return null;
      if (catalogTrack.preview || catalogTrack.downloadable === false) return null;
      if (!catalogTrack.catalogId) return null;
      const current = stateRef.current;
      const existing = findSavedCatalogTrack(
        catalogTrack,
        current.localTracks
      );
      if (existing) return existing;

      if (downloadingCatalogRef.current.has(catalogTrack.catalogId)) {
        if (!options.quiet) {
          notify(`"${catalogTrack.title}" is already downloading.`, "info");
        }
        return null;
      }

      downloadingCatalogRef.current.add(catalogTrack.catalogId);
      setSaving(catalogTrack.id, true);
      const native = isAndroidNative();
      try {
        if (!options.quiet) {
          notify(
            native
              ? `Downloading "${catalogTrack.title}"…`
              : `Downloading "${catalogTrack.title}"…`,
            "info"
          );
        }
        let saved;
        if (native) {
          const fileInfo = await downloadCatalogToDownloads({
            id: catalogTrack.catalogId,
            url: catalogTrack.downloadUrl || catalogTrack.streamUrl,
            fileName: catalogFileName(catalogTrack),
            mime: "audio/mpeg",
            onProgress: options.onProgress,
          });
          const meta = buildCatalogLocalTrack(catalogTrack, {
            size: fileInfo.size,
            type: "audio/mpeg",
          });
          meta.fileName = fileInfo.fileName || meta.fileName;
          saved = await saveDownloadRecord(meta, fileInfo);
        } else {
          const blob = await downloadCatalogTrack(catalogTrack);
          const meta = buildCatalogLocalTrack(catalogTrack, blob);
          saved = await saveTrack(meta, blob);
        }
        dispatch({ type: "ADD_LOCAL_TRACK", track: saved });
        if (!options.quiet) {
          notify(
            native
              ? `Saved "${catalogTrack.title}".`
              : `Saved "${catalogTrack.title}".`,
            "success"
          );
        }
        return saved;
      } catch (error) {
        notify(
          error && error.message
            ? error.message
            : `Could not download "${catalogTrack.title}".`,
          "error"
        );
        return null;
      } finally {
        downloadingCatalogRef.current.delete(catalogTrack.catalogId);
        if (mountedRef.current) setSaving(catalogTrack.id, false);
      }
    },
    [dispatch, findSavedCatalogTrack, notify, setSaving]
  );

  const handleDownloadCatalog = useCallback(
    (catalogTrack) => {
      if (!catalogTrack) return null;
      if (catalogTrack.preview || !isDownloadAllowed(catalogTrack)) {
        notify(
          "This track cannot be downloaded.",
          "info"
        );
        return null;
      }
      const existing = findSavedCatalogTrack(
        catalogTrack,
        stateRef.current.localTracks
      );
      if (existing) {
        notify(
          `"${catalogTrack.title}" is already in your Downloads.`,
          "info"
        );
        return existing;
      }
      return ensureCatalogSaved(catalogTrack, { quiet: false });
    },
    [ensureCatalogSaved, findSavedCatalogTrack, notify]
  );

  const handlePlayCatalog = useCallback(
    (catalogTrack, queueTracks) => {
      if (!catalogTrack) return;
      const current = stateRef.current;
      const existing = findSavedCatalogTrack(
        catalogTrack,
        current.localTracks
      );
      if (existing) {
        const queue = (queueTracks || [])
          .map((item) => findSavedCatalogTrack(item, current.localTracks))
          .filter(Boolean);
        if (!queue.some((item) => item.id === existing.id)) {
          queue.unshift(existing);
        }
        handlePlayLocal(existing, queue.length ? queue : current.localTracks);
        return;
      }
      const queue =
        queueTracks && queueTracks.length
          ? queueTracks.slice()
          : [catalogTrack];
      let index = queue.findIndex((item) => item.id === catalogTrack.id);
      if (index < 0) {
        queue.unshift(catalogTrack);
        index = 0;
      }
      startCatalogStream(catalogTrack, queue, index);
    },
    [findSavedCatalogTrack, handlePlayLocal, startCatalogStream]
  );

  const advanceLocal = useCallback(
    (direction, auto) => {
      const current = stateRef.current;
      const tracks = current.localTracks || [];
      const combined = [];
      const seen = new Set();
      tracks.concat(streamQueueRef.current || []).forEach((item) => {
        if (!item || seen.has(item.id)) return;
        seen.add(item.id);
        combined.push(item);
      });
      let queue = tracksForQueue(current.queueIds, combined);
      if (!queue.length) queue = tracks.slice();
      if (!queue.length) return;

      let currentIndex = queue.findIndex(
        (track) => track.id === current.localCurrentId
      );
      if (currentIndex === -1) {
        const queuedId = current.queueIds[current.queueIndex];
        currentIndex = queue.findIndex((track) => track.id === queuedId);
      }

      const audio = audioRef.current;
      if (auto && current.repeat === "one" && currentIndex >= 0) {
        if (audio) {
          audio.currentTime = 0;
          audio.play().catch(() => {});
        }
        return;
      }

      if (currentIndex === -1) currentIndex = direction > 0 ? -1 : 0;

      let nextIndex;
      if (current.shuffle && queue.length > 1) {
        do {
          nextIndex = Math.floor(Math.random() * queue.length);
        } while (nextIndex === currentIndex);
      } else {
        nextIndex = currentIndex + direction;
        if (nextIndex >= queue.length) {
          if (current.repeat === "all" || !auto) nextIndex = 0;
          else {
            if (audio) {
              audio.pause();
              try {
                audio.currentTime = 0;
              } catch (error) {
                // Ignore seek errors.
              }
            }
            dispatch({ type: "SET_PLAYING", playing: false });
            dispatch({ type: "SET_LOCAL_PROGRESS", value: 0 });
            return;
          }
        } else if (nextIndex < 0) {
          nextIndex = queue.length - 1;
        }
      }

      playFromQueue(queue[nextIndex], queue, nextIndex);
    },
    [dispatch, playFromQueue]
  );

  endedRef.current = () => advanceLocal(1, true);

  // Audio element events keep the shared footer state in sync.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return undefined;

    const onDuration = () => {
      dispatch({
        type: "SET_LOCAL_DURATION",
        value: Number.isFinite(audio.duration) ? audio.duration : 0,
      });
    };
    const onTime = () => {
      dispatch({ type: "SET_LOCAL_PROGRESS", value: audio.currentTime || 0 });
    };
    const onPlay = () => {
      if (stateRef.current.playbackSource === "local") {
        dispatch({ type: "SET_PLAYING", playing: true });
      }
    };
    const onPause = () => {
      if (stateRef.current.playbackSource === "local") {
        dispatch({ type: "SET_PLAYING", playing: false });
      }
    };
    const onEnded = () => endedRef.current();
    const onError = () => {
      if (
        stateRef.current.playbackSource !== "local" ||
        !audio.error ||
        !audio.getAttribute("src")
      ) {
        return;
      }
      dispatch({ type: "SET_PLAYING", playing: false });
      const streaming = !stateRef.current.localTracks.some(
        (item) => item.id === stateRef.current.localCurrentId
      );
      notify(
        streaming
          ? "Could not play this song. Check your connection."
          : "This audio file could not be played.",
        "error"
      );
    };

    audio.addEventListener("loadedmetadata", onDuration);
    audio.addEventListener("durationchange", onDuration);
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);

    return () => {
      audio.removeEventListener("loadedmetadata", onDuration);
      audio.removeEventListener("durationchange", onDuration);
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
    };
  }, [dispatch, notify]);

  useEffect(
    () => () => {
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
        audio.removeAttribute("src");
      }
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    },
    []
  );

  const handleTogglePlay = useCallback(() => {
    const current = stateRef.current;
    const api = current.spotify || spotify;

    if (current.playbackSource === "spotify") {
      if (!current.token || !api) {
        notify("Connect Spotify to use Spotify playback.", "info");
        return;
      }
      if (current.playing) {
        Promise.resolve()
          .then(() => api.pause())
          .then(() => dispatch({ type: "SET_PLAYING", playing: false }))
          .catch(() =>
            notify(
              "Spotify could not pause. Check that a Spotify device is active.",
              "error"
            )
          );
      } else {
        Promise.resolve()
          .then(() => api.play())
          .then(() => dispatch({ type: "SET_PLAYING", playing: true }))
          .catch(() =>
            notify(
              "Spotify playback needs Premium and an active Spotify device.",
              "error"
            )
          );
      }
      return;
    }

    if (nativeMediaRef.current) {
      if (nativeActiveRef.current && current.localCurrentId) {
        if (current.playing) {
          mediaPause().catch(() => {});
        } else {
          mediaResume().catch(() => {
            const track =
              current.localCurrentTrack ||
              current.localTracks.find(
                (item) => item.id === current.localCurrentId
              );
            if (track) playNativeQueue([track], 0);
          });
        }
        return;
      }
      const nativeTracks = current.localTracks || [];
      if (current.localCurrentTrack) {
        playNativeQueue([current.localCurrentTrack], 0);
        return;
      }
      if (nativeTracks.length) {
        handlePlayLocal(nativeTracks[0], nativeTracks);
        return;
      }
      notify(
        "Find a song in Search or add music from this device first.",
        "info"
      );
      return;
    }

    const audio = audioRef.current;
    if (!audio) return;
    if (audio.src && current.localCurrentId) {
      if (audio.paused) {
        audio.play().catch((error) => {
          if (error && error.name === "AbortError") return;
          notify("Could not play this song. Tap the track again.", "error");
        });
      } else {
        audio.pause();
      }
      return;
    }

    const tracks = current.localTracks || [];
    if (current.localCurrentId) {
      const track = tracks.find((item) => item.id === current.localCurrentId);
      if (track) {
        let queue = tracksForQueue(current.queueIds, tracks);
        if (!queue.some((item) => item.id === track.id)) queue = tracks;
        handlePlayLocal(track, queue.length ? queue : tracks);
        return;
      }
    }
    if (tracks.length) {
      handlePlayLocal(tracks[0], tracks);
      return;
    }
    notify(
      "Find a song in Search or add music from this device first.",
      "info"
    );
  }, [dispatch, handlePlayLocal, notify, playNativeQueue, spotify]);

  const handlePlaySpotifyTrack = useCallback(
    (track) => {
      const current = stateRef.current;
      const api = current.spotify || spotify;
      if (!current.token || !api || !track) {
        notify("Connect Spotify to play this track.", "info");
        return;
      }
      playTokenRef.current += 1;
      const audio = audioRef.current;
      if (nativeMediaRef.current && nativeActiveRef.current) {
        mediaPause().catch(() => {});
      }
      dispatch({ type: "SET_PLAYBACK_SOURCE", source: "spotify" });
      dispatch({ type: "SET_ITEM", item: track });
      if (audio) audio.pause();
      Promise.resolve()
        .then(() => api.play({ uris: [`spotify:track:${track.id}`] }))
        .then(() => dispatch({ type: "SET_PLAYING", playing: true }))
        .catch(() => {
          dispatch({ type: "SET_PLAYING", playing: false });
          notify(
            "Spotify playback needs Premium and an active Spotify device.",
            "error"
          );
        });
    },
    [dispatch, notify, spotify]
  );

  const handlePlayTrack = useCallback(
    (track) => {
      if (!track) return;
      const current = stateRef.current;
      if (track.source === "spotify" || track.spotifyId) {
        handlePlaySpotifyTrack(spotifyFromLiked(track));
        return;
      }
      const local = current.localTracks.find((item) => item.id === track.id);
      if (track.source === "catalog") {
        handlePlayCatalog(track);
        return;
      }
      if (!local && track.catalogId) {
        handlePlayCatalog(Object.assign({}, track, { source: "catalog" }));
        return;
      }
      handlePlayLocal(local || track, current.localTracks);
    },
    [handlePlayCatalog, handlePlayLocal, handlePlaySpotifyTrack]
  );

  const handleToggleLike = useCallback(
    (track) => {
      if (!track) return;
      const normalized = normalizeTrackForLike(track);
      if (!normalized || !normalized.id) return;
      const current = stateRef.current;
      const isLikedNow = current.likedTracks.some(
        (item) => item.id === normalized.id
      );
      dispatch({ type: "TOGGLE_LIKED", track: normalized });
      if (
        nativeMediaRef.current &&
        nativeActiveRef.current &&
        current.localCurrentTrack &&
        canonicalTrackId(current.localCurrentTrack) === normalized.id
      ) {
        mediaSetFavourite(current.localCurrentTrack.id, !isLikedNow).catch(
          () => {}
        );
      }
      if (isLikedNow) {
        notify(`Removed "${normalized.title}" from Favourite songs.`, "info");
        return;
      }
      notify(`Added "${normalized.title}" to Favourite songs.`, "success");
    },
    [dispatch, notify]
  );

  const handlePlayDiscover = useCallback(
    (playlist) => {
      const current = stateRef.current;
      const api = current.spotify || spotify;
      if (!current.token || !api) {
        notify("Connect Spotify to play Discover Weekly.", "info");
        return;
      }
      const contextUri = playlist && playlist.uri;
      if (!contextUri) {
        notify("Discover Weekly is not ready yet. Try again in a moment.", "info");
        return;
      }
      playTokenRef.current += 1;
      const audio = audioRef.current;
      if (nativeMediaRef.current && nativeActiveRef.current) {
        mediaPause().catch(() => {});
      }
      if (audio) audio.pause();
      dispatch({ type: "SET_PLAYBACK_SOURCE", source: "spotify" });
      const firstTrack =
        playlist.tracks && playlist.tracks.items
          ? playlist.tracks.items.map((item) => item && item.track).find(Boolean)
          : null;
      if (firstTrack) dispatch({ type: "SET_ITEM", item: firstTrack });
      Promise.resolve()
        .then(() => api.play({ context_uri: contextUri }))
        .then(() => dispatch({ type: "SET_PLAYING", playing: true }))
        .catch(() => {
          dispatch({ type: "SET_PLAYING", playing: false });
          notify(
            "Spotify playback needs Premium and an active Spotify device.",
            "error"
          );
        });
    },
    [dispatch, notify, spotify]
  );

  const handleSpotifySkip = useCallback(
    (direction) => {
      const current = stateRef.current;
      const api = current.spotify || spotify;
      if (!current.token || !api) return;
      Promise.resolve()
        .then(() => (direction > 0 ? api.skipToNext() : api.skipToPrevious()))
        .then(() => {
          dispatch({ type: "SET_PLAYING", playing: true });
          Promise.resolve()
            .then(() => api.getMyCurrentPlayingTrack())
            .then((result) => {
              if (result && result.item) {
                dispatch({ type: "SET_ITEM", item: result.item });
              }
            })
            .catch(() => {});
        })
        .catch(() =>
          notify(
            "Spotify could not skip tracks. Check that a Spotify device is active.",
            "error"
          )
        );
    },
    [dispatch, notify, spotify]
  );

  const handleNext = useCallback(() => {
    const current = stateRef.current;
    if (current.playbackSource === "spotify" && current.token) {
      handleSpotifySkip(1);
    } else if (nativeMediaRef.current && nativeActiveRef.current) {
      mediaNext().catch(() => {});
    } else {
      advanceLocal(1, false);
    }
  }, [advanceLocal, handleSpotifySkip]);

  const handlePrevious = useCallback(() => {
    const current = stateRef.current;
    if (current.playbackSource === "spotify" && current.token) {
      handleSpotifySkip(-1);
      return;
    }
    if (nativeMediaRef.current && nativeActiveRef.current) {
      mediaPrevious().catch(() => {});
      return;
    }
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      dispatch({ type: "SET_LOCAL_PROGRESS", value: 0 });
      return;
    }
    advanceLocal(-1, false);
  }, [advanceLocal, dispatch, handleSpotifySkip]);

  const handleToggleShuffle = useCallback(() => {
    const current = stateRef.current;
    const next = !current.shuffle;
    const api = current.spotify || spotify;
    dispatch({ type: "TOGGLE_SHUFFLE" });
    if (nativeMediaRef.current && nativeActiveRef.current) {
      mediaSetOptions({ shuffle: next }).catch(() => {});
    }
    if (current.token && api && current.playbackSource === "spotify") {
      Promise.resolve()
        .then(() => api.setShuffle(next))
        .catch(() => {});
    }
  }, [dispatch, spotify]);

  const handleCycleRepeat = useCallback(() => {
    const current = stateRef.current;
    const order = ["off", "all", "one"];
    const next = order[(order.indexOf(current.repeat) + 1) % order.length];
    const api = current.spotify || spotify;
    dispatch({ type: "SET_REPEAT", repeat: next });
    if (nativeMediaRef.current && nativeActiveRef.current) {
      mediaSetOptions({ repeat: next }).catch(() => {});
    }
    if (current.token && api && current.playbackSource === "spotify") {
      const mapped = next === "all" ? "context" : next === "one" ? "track" : "off";
      Promise.resolve()
        .then(() => api.setRepeat(mapped))
        .catch(() => {});
    }
  }, [dispatch, spotify]);

  const handleSeek = useCallback(
    (value) => {
      const audio = audioRef.current;
      if (!audio) return;
      const rawDuration =
        stateRef.current.localDuration ||
        (Number.isFinite(audio.duration) ? audio.duration : 0);
      const next = Math.max(
        0,
        Math.min(Number(value) || 0, rawDuration || 0)
      );
      if (nativeMediaRef.current && nativeActiveRef.current) {
        mediaSeek(next).catch(() => {});
      }
      try {
        audio.currentTime = next;
      } catch (error) {
        // Ignore seek errors on unloaded audio.
      }
      dispatch({ type: "SET_LOCAL_PROGRESS", value: next });
    },
    [dispatch]
  );

  const handleVolumeChange = useCallback(
    (value) => {
      const next = Math.max(0, Math.min(1, Number(value) || 0));
      if (audioRef.current) audioRef.current.volume = next;
      if (nativeMediaRef.current && nativeActiveRef.current) {
        mediaSetVolume(next).catch(() => {});
      }
      dispatch({ type: "SET_VOLUME", value: next });
    },
    [dispatch]
  );

  const handleVolumeCommit = useCallback(
    (value) => {
      const current = stateRef.current;
      const api = current.spotify || spotify;
      if (current.token && api && current.playbackSource === "spotify") {
        Promise.resolve()
          .then(() => api.setVolume(Math.round(value * 100)))
          .catch(() => {});
      }
    },
    [spotify]
  );

  const handleLogoutSpotify = useCallback(() => {
    const current = stateRef.current;
    const api = current.spotify || spotify;
    if (current.playbackSource === "spotify" && current.token && api) {
      Promise.resolve()
        .then(() => api.pause())
        .catch(() => {});
    }
    dispatch({ type: "LOGOUT_SPOTIFY" });
    notify("Spotify disconnected.", "info");
  }, [dispatch, notify, spotify]);

  const openFilePicker = useCallback(() => {
    if (fileInputRef.current) fileInputRef.current.click();
  }, []);

  const handleFilesSelected = useCallback(
    async (event) => {
      const files = Array.from(event.target.files || []);
      event.target.value = "";
      if (!files.length) return;
      setImporting(true);
      let added = 0;
      let firstError = "";

      for (let i = 0; i < files.length; i += 1) {
        const file = files[i];
        if (!isAudioFile(file)) {
          if (!firstError) {
            firstError = `${file.name} is not a supported audio file.`;
          }
          continue;
        }
        try {
          const meta = await buildLocalTrack(file);
          const saved = await saveTrack(meta, file);
          dispatch({ type: "ADD_LOCAL_TRACK", track: saved });
          added += 1;
        } catch (error) {
          if (!firstError) {
            firstError = `${file.name}: ${describeStorageError(error)}`;
          }
        }
      }

      if (mountedRef.current) setImporting(false);
      if (added) {
        notify(
          `Added ${added} ${added === 1 ? "song" : "songs"}.`,
          "success"
        );
      }
      if (firstError) notify(firstError, "error");
    },
    [dispatch, notify]
  );

  const handleRemoveTrack = useCallback(
    async (track) => {
      const current = stateRef.current;
      if (current.localCurrentId === track.id) {
        playTokenRef.current += 1;
        if (nativeMediaRef.current && nativeActiveRef.current) {
          nativeActiveRef.current = false;
          nativeTracksRef.current = [];
          mediaStop().catch(() => {});
        }
        const audio = audioRef.current;
        if (audio) {
          audio.pause();
          audio.removeAttribute("src");
          try {
            audio.load();
          } catch (error) {
            // Ignore cleanup errors on old WebViews.
          }
        }
        if (objectUrlRef.current) {
          URL.revokeObjectURL(objectUrlRef.current);
          objectUrlRef.current = null;
        }
        dispatch({ type: "SET_LOCAL_CURRENT", id: null, track: null });
        dispatch({ type: "SET_LOCAL_PROGRESS", value: 0 });
        dispatch({ type: "SET_LOCAL_DURATION", value: 0 });
        dispatch({ type: "SET_PLAYING", playing: false });
        dispatch({ type: "SET_PLAYBACK_SOURCE", source: "local" });
      }

      try {
        await removeTrack(track);
        dispatch({ type: "REMOVE_LOCAL_TRACK", id: track.id });
        if (
          track.source === "local" &&
          current.likedTracks.some((item) => item.id === track.id)
        ) {
          dispatch({ type: "REMOVE_LIKED", id: track.id });
        }
        notify(
          `Removed "${track.title}".`,
          "info"
        );
        return true;
      } catch (error) {
        notify(
          `Could not remove this track: ${describeStorageError(error)}`,
          "error"
        );
        return false;
      }
    },
    [dispatch, notify]
  );

  return (
    <div className="player">
      <div className="player__body">
        <Sidebar
          onLogout={handleLogoutSpotify}
          onCheckUpdates={update.canCheckUpdates ? update.checkNow : null}
          onOpenSettings={() => setSettingsOpen(true)}
        />
        <div className="player__main">
          <Header onOpenSettings={() => setSettingsOpen(true)} />
          <div className="player__view">
            {!hydrated ? (
              <div className="viewLoading">
                <span className="spinner" />
                Loading library…
              </div>
            ) : (
              <>
                {view === "home" && (
                  <Body
                    onPlayDiscover={handlePlayDiscover}
                    onPlaySpotifyTrack={handlePlaySpotifyTrack}
                    onPlayLocal={handlePlayLocal}
                    onPlayCatalog={handlePlayCatalog}
                    onPlayTrack={handlePlayTrack}
                    onDownloadCatalog={handleDownloadCatalog}
                    onToggleLike={handleToggleLike}
                    likedTracks={likedTracks}
                    busyIds={savingIds}
                    onImportLocal={openFilePicker}
                    onNavigate={navigate}
                    importing={importing}
                  />
                )}
                {view === "search" && (
                  <SearchView
                    onPlayLocal={handlePlayLocal}
                    onPlaySpotifyTrack={handlePlaySpotifyTrack}
                    onPlayCatalog={handlePlayCatalog}
                    onDownloadCatalog={handleDownloadCatalog}
                    onToggleLike={handleToggleLike}
                    likedTracks={likedTracks}
                    busyIds={savingIds}
                    onImportLocal={openFilePicker}
                    onNavigate={navigate}
                    importing={importing}
                  />
                )}
                {view === "library" && (
                  <LibraryView
                    onPlayLocal={handlePlayLocal}
                    onPlayTrack={handlePlayTrack}
                    onToggleLike={handleToggleLike}
                    likedTracks={likedTracks}
                    busyIds={savingIds}
                    onImportLocal={openFilePicker}
                    onRemoveTrack={handleRemoveTrack}
                    onNavigate={navigate}
                    importing={importing}
                  />
                )}
                {view === "playlist" && (
                  <PlaylistView
                    onPlayQueued={playFromQueue}
                    onToggleLike={handleToggleLike}
                    onNavigate={navigate}
                    onDownloadCatalog={handleDownloadCatalog}
                    busyIds={savingIds}
                    likedTracks={likedTracks}
                  />
                )}
              </>
            )}
          </div>
        </div>
      </div>

      <Footer
        onTogglePlay={handleTogglePlay}
        onNext={handleNext}
        onPrevious={handlePrevious}
        onSeek={handleSeek}
        onVolumeChange={handleVolumeChange}
        onVolumeCommit={handleVolumeCommit}
        onToggleShuffle={handleToggleShuffle}
        onCycleRepeat={handleCycleRepeat}
        onToggleLike={handleToggleLike}
        onDownload={handleDownloadCatalog}
        likedTracks={likedTracks}
        busyIds={savingIds}
        onOpenNowPlaying={() => setNowPlayingOpen(true)}
        onFindMusic={() => {
          dispatch({ type: "SET_VIEW", view: "search" });
          const scroller = document.querySelector(".player__view");
          if (scroller) scroller.scrollTop = 0;
        }}
      />

      <NowPlaying
        open={nowPlayingOpen}
        onClose={() => setNowPlayingOpen(false)}
        onTogglePlay={handleTogglePlay}
        onNext={handleNext}
        onPrevious={handlePrevious}
        onSeek={handleSeek}
        onVolumeChange={handleVolumeChange}
        onVolumeCommit={handleVolumeCommit}
        onToggleShuffle={handleToggleShuffle}
        onCycleRepeat={handleCycleRepeat}
        onToggleLike={handleToggleLike}
        onDownload={handleDownloadCatalog}
        onPlayQueued={playFromQueue}
        onAddToPlaylist={(track) => setPlaylistPickerTrack(track)}
        sleepRemaining={sleepRemaining}
        onSetSleepTimer={handleSetSleepTimer}
        likedTracks={likedTracks}
        busyIds={savingIds}
      />

      <PlaylistPicker
        track={playlistPickerTrack}
        onClose={() => setPlaylistPickerTrack(null)}
      />

      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        update={update}
        onLogout={handleLogoutSpotify}
        onNavigate={(viewName, filter) => {
          setSettingsOpen(false);
          navigate(viewName, filter);
        }}
      />

      <nav className="mobileTabs" aria-label="Main navigation">
        <button
          type="button"
          className={`mobileTab${view === "home" ? " is-active" : ""}`}
          onClick={() => navigate("home")}
          aria-current={view === "home" ? "page" : undefined}
        >
          <HomeIcon />
          <span>Home</span>
        </button>
        <button
          type="button"
          className={`mobileTab${view === "search" ? " is-active" : ""}`}
          onClick={() => navigate("search")}
          aria-current={view === "search" ? "page" : undefined}
        >
          <SearchIcon />
          <span>Search</span>
        </button>
        <button
          type="button"
          className={`mobileTab${
            view === "library" || view === "playlist" ? " is-active" : ""
          }`}
          onClick={() => navigate("library", "all")}
          aria-current={
            view === "library" || view === "playlist" ? "page" : undefined
          }
        >
          <LibraryMusicIcon />
          <span>Library</span>
        </button>
        <button
          type="button"
          className={`mobileTab${
            view === "library" && state.libraryFilter === "liked"
              ? " is-active"
              : ""
          }`}
          onClick={() => navigate("library", "liked")}
          aria-current={
            view === "library" && state.libraryFilter === "liked"
              ? "page"
              : undefined
          }
        >
          <FavoriteIcon />
          <span>Favourites</span>
        </button>
      </nav>

      <UpdatePrompt update={update} />

      <input
        ref={fileInputRef}
        type="file"
        className="visuallyHidden"
        accept={AUDIO_ACCEPT}
        multiple
        tabIndex={-1}
        onChange={handleFilesSelected}
      />
    </div>
  );
}

export default Player;
