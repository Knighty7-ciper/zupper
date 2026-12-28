const TOKEN_KEY = "zupper_spotify_token";
const OFFLINE_KEY = "zupper_offline_session";

function readStored(key) {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    return window.localStorage.getItem(key);
  } catch (error) {
    return null;
  }
}

function readLikedTracks() {
  try {
    const parsed = JSON.parse(readStored("zupper_liked_tracks") || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((track) => track && track.id);
  } catch (error) {
    return [];
  }
}

const savedToken = readStored(TOKEN_KEY);

export const initialState = {
  user: null,
  playlists: [],
  spotify: null,
  discover_weekly: null,
  top_artists: null,
  playing: false,
  item: null,
  token: savedToken || null,
  offlineSession: readStored(OFFLINE_KEY) === "1" || Boolean(savedToken),
  authError: null,

  view: "home",
  searchQuery: "",
  libraryFilter: "all",

  localTracks: [],
  likedTracks: readLikedTracks(),
  localCurrentId: null,
  localCurrentTrack: null,
  playbackSource: "local",
  localProgress: 0,
  localDuration: 0,
  queueIds: [],
  queueTracks: [],
  queueIndex: -1,
  shuffle: false,
  repeat: "off",
  volume: 0.8,

  toasts: [],
};

const reducer = (state, action) => {
  switch (action.type) {
    case "SET_USER":
      return { ...state, user: action.user };

    case "SET_PLAYING":
      return { ...state, playing: action.playing };

    case "SET_ITEM":
      return { ...state, item: action.item };

    case "SET_DISCOVER_WEEKLY":
      return { ...state, discover_weekly: action.discover_weekly };

    case "SET_TOP_ARTISTS":
      return { ...state, top_artists: action.top_artists };

    case "SET_TOKEN":
      return { ...state, token: action.token };

    case "SET_SPOTIFY":
      return { ...state, spotify: action.spotify };

    case "SET_PLAYLISTS":
      return { ...state, playlists: action.playlists };

    case "SET_OFFLINE_SESSION":
      return {
        ...state,
        offlineSession: action.value,
        authError: action.value ? null : state.authError,
      };

    case "SET_AUTH_ERROR":
      return { ...state, authError: action.error };

    case "LOGOUT_SPOTIFY": {
      const wasSpotify = state.playbackSource === "spotify";
      return {
        ...state,
        user: null,
        playlists: [],
        spotify: null,
        discover_weekly: null,
        top_artists: null,
        token: null,
        item: null,
        offlineSession: true,
        authError: null,
        playing: wasSpotify ? false : state.playing,
        playbackSource: wasSpotify ? "local" : state.playbackSource,
      };
    }

    case "SET_VIEW":
      return {
        ...state,
        view: action.view,
        libraryFilter: action.filter || state.libraryFilter,
      };

    case "SET_SEARCH_QUERY":
      return { ...state, searchQuery: action.query };

    case "SET_LIBRARY_FILTER":
      return { ...state, libraryFilter: action.filter };

    case "REMOVE_LIKED":
      return {
        ...state,
        likedTracks: state.likedTracks.filter(
          (item) => item.id !== action.id
        ),
      };

    case "SET_LOCAL_TRACKS":
      return { ...state, localTracks: action.tracks };

    case "TOGGLE_LIKED": {
      const track = action.track;
      if (!track || !track.id) return state;
      const exists = state.likedTracks.some((item) => item.id === track.id);
      return {
        ...state,
        likedTracks: exists
          ? state.likedTracks.filter((item) => item.id !== track.id)
          : [track, ...state.likedTracks],
      };
    }

    case "ADD_LOCAL_TRACK": {
      const exists = state.localTracks.some(
        (track) => track.id === action.track.id
      );
      const localTracks = exists
        ? state.localTracks.map((track) =>
            track.id === action.track.id ? action.track : track
          )
        : [action.track, ...state.localTracks];
      return { ...state, localTracks };
    }

    case "REMOVE_LOCAL_TRACK": {
      const removingCurrent = state.localCurrentId === action.id;
      const currentQueueId = state.queueIds[state.queueIndex];
      const queueIds = state.queueIds.filter((id) => id !== action.id);
      let queueIndex = queueIds.indexOf(currentQueueId);
      if (queueIndex === -1 && queueIds.length) {
        queueIndex = Math.min(
          Math.max(state.queueIndex, 0),
          queueIds.length - 1
        );
      }
      if (!queueIds.length) queueIndex = -1;
      return {
        ...state,
        localTracks: state.localTracks.filter(
          (track) => track.id !== action.id
        ),
        queueIds,
        queueTracks: (state.queueTracks || []).filter((track) => track.id !== action.id),
        queueIndex,
        localCurrentId: removingCurrent ? null : state.localCurrentId,
        localCurrentTrack: removingCurrent ? null : state.localCurrentTrack,
        localProgress: removingCurrent ? 0 : state.localProgress,
        localDuration: removingCurrent ? 0 : state.localDuration,
        playing: removingCurrent ? false : state.playing,
        playbackSource: removingCurrent ? "local" : state.playbackSource,
      };
    }

    case "SET_LOCAL_CURRENT": {
      const nextTrack =
        action.track !== undefined
          ? action.track
          : action.id === null
          ? null
          : state.localCurrentTrack;
      return { ...state, localCurrentId: action.id, localCurrentTrack: nextTrack };
    }

    case "SET_PLAYBACK_SOURCE":
      return { ...state, playbackSource: action.source };

    case "SET_LOCAL_PROGRESS":
      return { ...state, localProgress: action.value };

    case "SET_LOCAL_DURATION":
      return { ...state, localDuration: action.value };

    case "SET_QUEUE":
      return {
        ...state,
        queueIds: action.ids,
        queueTracks: Array.isArray(action.tracks)
          ? action.tracks
          : state.queueTracks || [],
        queueIndex: action.index,
      };

    case "TOGGLE_SHUFFLE":
      return { ...state, shuffle: !state.shuffle };

    case "SET_REPEAT":
      return { ...state, repeat: action.repeat };

    case "SET_VOLUME":
      return {
        ...state,
        volume: Math.max(0, Math.min(1, Number(action.value) || 0)),
      };

    case "ADD_TOAST": {
      const toasts = [...state.toasts, action.toast];
      return { ...state, toasts: toasts.slice(-4) };
    }

    case "REMOVE_TOAST":
      return {
        ...state,
        toasts: state.toasts.filter((toast) => toast.id !== action.id),
      };

    default:
      return state;
  }
};

export default reducer;
