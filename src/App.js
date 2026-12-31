import React, { useCallback, useEffect } from "react";
import SpotifyWebApi from "spotify-web-api-js";
import { useStateValue } from "./StateProvider";
import Player from "./Player";
import { getTokenFromResponse, listenForSpotifyRedirect } from "./spotify";
import Login from "./Login";
import ToastStack from "./components/Toast";
import "./App.css";

const s = new SpotifyWebApi();
const TOKEN_KEY = "zupper_spotify_token";
const OFFLINE_KEY = "zupper_offline_session";
const DISCOVER_WEEKLY_ID = "37i9dQZEVXcJZyENOWUFo7";

function App() {
  const [
    {
      token,
      offlineSession,
      authError,
      toasts,
      userPlaylists,
      recentTracks,
      settings,
    },
    dispatch,
  ] = useStateValue();

  // Accent and motion settings apply everywhere, including the login screen.
  useEffect(() => {
    const root = document.documentElement;
    const active = settings || {};
    root.setAttribute("data-accent", active.accent || "lime");
    root.setAttribute(
      "data-motion",
      active.reduceMotion ? "reduced" : "full"
    );
  }, [settings]);

  useEffect(() => {
    const applyAuth = (hash) => {
      if (!hash) return;
      if (hash.error) {
        const message =
          hash.error === "access_denied"
            ? "Spotify login was cancelled. You can still use Zupper offline."
            : hash.error_description || "Spotify login failed. Try again.";
        dispatch({ type: "SET_AUTH_ERROR", error: message });
        return;
      }
      if (hash.access_token) {
        dispatch({ type: "SET_AUTH_ERROR", error: null });
        dispatch({ type: "SET_TOKEN", token: hash.access_token });
        dispatch({ type: "SET_OFFLINE_SESSION", value: true });
      }
    };

    let hash = {};
    try {
      hash = getTokenFromResponse();
    } catch (error) {
      hash = {};
    }

    const hasHash = window.location.hash && window.location.hash.length > 1;
    if (hasHash) {
      try {
        window.history.replaceState(
          null,
          "",
          window.location.pathname + window.location.search
        );
      } catch (error) {
        window.location.hash = "";
      }
    }
    applyAuth(hash);

    // Android receives the Spotify redirect through com.zupper.music://callback.
    return listenForSpotifyRedirect((data) => {
      applyAuth(data);
      try {
        if (window.location.hash) {
          window.history.replaceState(
            null,
            "",
            window.location.pathname + window.location.search
          );
        }
      } catch (error) {
        // The token is already handled.
      }
    });
  }, [dispatch]);

  useEffect(() => {
    try {
      if (token) window.localStorage.setItem(TOKEN_KEY, token);
      else window.localStorage.removeItem(TOKEN_KEY);
    } catch (error) {
      // Private mode can block localStorage. The in-memory session still works.
    }
  }, [token]);

  useEffect(() => {
    try {
      if (offlineSession) window.localStorage.setItem(OFFLINE_KEY, "1");
      else window.localStorage.removeItem(OFFLINE_KEY);
    } catch (error) {
      // Ignore localStorage errors.
    }
  }, [offlineSession]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        "zupper_user_playlists",
        JSON.stringify(userPlaylists || [])
      );
    } catch (error) {
      // Playlists still work in memory when storage is blocked.
    }
  }, [userPlaylists]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        "zupper_recent_tracks",
        JSON.stringify(recentTracks || [])
      );
    } catch (error) {
      // Recent history still works in memory when storage is blocked.
    }
  }, [recentTracks]);

  useEffect(() => {
    if (!token) return undefined;
    let cancelled = false;
    let authFailed = false;

    const checkUnauthorized = (error) => {
      if (cancelled || authFailed) return;
      if (error && error.status === 401) {
        authFailed = true;
        dispatch({ type: "SET_TOKEN", token: null });
        dispatch({ type: "SET_OFFLINE_SESSION", value: false });
        dispatch({
          type: "SET_AUTH_ERROR",
          error: "Your Spotify session expired. Connect again.",
        });
      }
    };

    s.setAccessToken(token);
    dispatch({ type: "SET_SPOTIFY", spotify: s });

    s.getMe()
      .then((user) => {
        if (!cancelled) dispatch({ type: "SET_USER", user });
      })
      .catch(checkUnauthorized);

    s.getUserPlaylists()
      .then((playlists) => {
        if (!cancelled) dispatch({ type: "SET_PLAYLISTS", playlists });
      })
      .catch(checkUnauthorized);

    s.getMyTopArtists()
      .then((response) => {
        if (!cancelled) dispatch({ type: "SET_TOP_ARTISTS", top_artists: response });
      })
      .catch(checkUnauthorized);

    s.getMyCurrentPlaybackState()
      .then((result) => {
        if (cancelled || !result || !result.item) return;
        dispatch({ type: "SET_ITEM", item: result.item });
        dispatch({ type: "SET_PLAYING", playing: Boolean(result.is_playing) });
        dispatch({ type: "SET_PLAYBACK_SOURCE", source: "spotify" });
      })
      .catch(checkUnauthorized);

    s.getPlaylist(DISCOVER_WEEKLY_ID)
      .then((response) => {
        if (!cancelled) {
          dispatch({ type: "SET_DISCOVER_WEEKLY", discover_weekly: response });
        }
      })
      .catch((error) => {
        checkUnauthorized(error);
        if (cancelled || authFailed) return;
        // Fall back to the signed-in user's own Discover Weekly playlist.
        s.getUserPlaylists()
          .then((playlists) => {
            const items = (playlists && playlists.items) || [];
            const own = items.find(
              (playlist) => playlist && playlist.name === "Discover Weekly"
            );
            if (!own) return null;
            return s.getPlaylist(own.id);
          })
          .then((response) => {
            if (!cancelled && response) {
              dispatch({
                type: "SET_DISCOVER_WEEKLY",
                discover_weekly: response,
              });
            }
          })
          .catch(checkUnauthorized);
      });

    return () => {
      cancelled = true;
    };
  }, [token, dispatch]);

  const openOffline = useCallback(() => {
    dispatch({ type: "SET_AUTH_ERROR", error: null });
    dispatch({ type: "SET_OFFLINE_SESSION", value: true });
  }, [dispatch]);

  return (
    <div className="app">
      {!token && !offlineSession ? (
        <Login onOffline={openOffline} authError={authError} />
      ) : (
        <Player spotify={s} />
      )}
      <ToastStack toasts={toasts} dispatch={dispatch} />
    </div>
  );
}

export default App;
