import React from "react";
import Brand from "./components/Brand";
import SidebarOption from "./SidebarOption";
import HomeIcon from "@material-ui/icons/Home";
import SearchIcon from "@material-ui/icons/Search";
import LibraryMusicIcon from "@material-ui/icons/LibraryMusic";
import FolderOpenIcon from "@material-ui/icons/FolderOpen";
import CloudDownloadIcon from "@material-ui/icons/CloudDownload";
import FavoriteIcon from "@material-ui/icons/Favorite";
import SettingsIcon from "@material-ui/icons/Settings";
import AddIcon from "@material-ui/icons/Add";
import QueueMusicIcon from "@material-ui/icons/QueueMusic";
import { useStateValue } from "./StateProvider";
import { accessUrl, isSpotifyConfigured, openSpotifyAuth } from "./spotify";
import { newPlaylistId } from "./lib/playlists";
import { formatBytes } from "./lib/media";
import "./Sidebar.css";

function Sidebar({ onLogout, onOpenSettings }) {
  const [
    {
      view,
      libraryFilter,
      playlists,
      token,
      localTracks,
      likedTracks,
      userPlaylists,
      activePlaylistId,
    },
    dispatch,
  ] = useStateValue();

  const go = (viewName, filter) =>
    dispatch({ type: "SET_VIEW", view: viewName, filter });

  const goToPlaylist = (playlistId) =>
    dispatch({ type: "SET_VIEW", view: "playlist", playlistId });

  const createPlaylist = () => {
    const answer = window.prompt("Name your playlist", "");
    const name = String(answer || "").trim();
    if (!name) return;
    const id = newPlaylistId();
    dispatch({ type: "CREATE_USER_PLAYLIST", id, name });
    dispatch({ type: "SET_VIEW", view: "playlist", playlistId: id });
  };

  const playlistItems = (playlists && playlists.items) || [];
  const localCount = localTracks.filter(
    (track) => track.source === "local"
  ).length;
  const downloadCount = localTracks.length - localCount;
  const likedCount = (likedTracks || []).length;
  const offlineSize = localTracks.reduce(
    (sum, track) => sum + (track.size || 0),
    0
  );

  return (
    <aside className="sidebar">
      <div className="sidebar__brand">
        <Brand size="md" tagline />
      </div>

      <nav className="sidebar__nav" aria-label="Main navigation">
        <SidebarOption
          Icon={HomeIcon}
          option="Home"
          active={view === "home"}
          onClick={() => go("home")}
        />
        <SidebarOption
          Icon={SearchIcon}
          option="Search"
          active={view === "search"}
          onClick={() => go("search")}
        />
        <SidebarOption
          Icon={LibraryMusicIcon}
          option="Your Library"
          active={view === "library" && libraryFilter === "all"}
          badge={localTracks.length || null}
          onClick={() => go("library", "all")}
        />
      </nav>

      <div className="sidebar__section">
        <strong className="sidebar__title">COLLECTION</strong>
        <div className="sidebar__group">
          <SidebarOption
            Icon={FavoriteIcon}
            option="Favourite songs"
            active={view === "library" && libraryFilter === "liked"}
            badge={likedCount || null}
            onClick={() => go("library", "liked")}
          />
          <SidebarOption
            Icon={CloudDownloadIcon}
            option="Downloads"
            active={view === "library" && libraryFilter === "downloads"}
            badge={downloadCount || null}
            onClick={() => go("library", "downloads")}
          />
          <SidebarOption
            Icon={FolderOpenIcon}
            option="Local Files"
            active={view === "library" && libraryFilter === "local"}
            badge={localCount || null}
            onClick={() => go("library", "local")}
          />
        </div>
      </div>

      <div className="sidebar__section sidebar__playlistsSection">
        <div className="sidebar__playlistsHead">
          <strong className="sidebar__title">YOUR PLAYLISTS</strong>
          <button
            type="button"
            className="sidebar__newBtn"
            onClick={createPlaylist}
            aria-label="New playlist"
            title="New playlist"
          >
            <AddIcon />
          </button>
        </div>
        <div className="sidebar__playlistsScroll">
          <div className="sidebar__playlists">
            {(userPlaylists || []).map((playlist) => (
              <SidebarOption
                key={playlist.id}
                Icon={QueueMusicIcon}
                option={playlist.name}
                title={playlist.name}
                active={view === "playlist" && activePlaylistId === playlist.id}
                badge={(playlist.tracks || []).length || null}
                onClick={() => goToPlaylist(playlist.id)}
              />
            ))}
            {!(userPlaylists || []).length && (
              <button
                type="button"
                className="sidebar__newPlaylistCta"
                onClick={createPlaylist}
              >
                <AddIcon />
                New playlist
              </button>
            )}
          </div>

          {isSpotifyConfigured() && (
            <strong className="sidebar__subsectionTitle">SPOTIFY PLAYLISTS</strong>
          )}
          {token ? (
            playlistItems.length ? (
              <div className="sidebar__playlists">
                {playlistItems.slice(0, 30).map((playlist, index) => (
                  <SidebarOption
                    key={
                      playlist.id || `${playlist.name || "playlist"}-${index}`
                    }
                    option={playlist.name || "Untitled playlist"}
                    title={playlist.name}
                    badge={
                      playlist.tracks && playlist.tracks.total
                        ? playlist.tracks.total
                        : null
                    }
                  />
                ))}
              </div>
            ) : (
              <p className="sidebar__hint">
                No Spotify playlists yet. Make one in Spotify and it will appear
                here.
              </p>
            )
          ) : isSpotifyConfigured() ? (
            <div className="sidebar__connect">
              <p>
                Connect Spotify to see your playlists, Discover Weekly and remote
                playback.
              </p>
              <a
                className="btn btn--soft btn--small btn--block"
                href={accessUrl || "#"}
                onClick={(event) => {
                  event.preventDefault();
                  openSpotifyAuth();
                }}
              >
                Connect Spotify
              </a>
            </div>
          ) : null}
        </div>
      </div>

      <div className="sidebar__footer">
        {token && (
          <div className="sidebar__accountRow">
            <div className="sidebar__status">
              <span className="statusDot statusDot--on" aria-hidden="true" />
              Spotify connected
            </div>
            <button
              type="button"
              className="sidebar__linkBtn"
              onClick={onLogout}
            >
              Disconnect
            </button>
          </div>
        )}
        <button
          type="button"
          className="sidebar__device"
          onClick={() => go("library", "all")}
          title="Open Your Library"
        >
          <span className="sidebar__deviceEyebrow">On this device</span>
          {localTracks.length ? (
            <>
              <strong>
                {localTracks.length}{" "}
                {localTracks.length === 1 ? "song" : "songs"} ready
              </strong>
              <span>
                {formatBytes(offlineSize)} · Downloads/Zupper Music
              </span>
            </>
          ) : (
            <>
              <strong>Your offline shelf is empty</strong>
              <span>Tap the download icon on any song to save it here.</span>
            </>
          )}
        </button>
        {onOpenSettings && (
          <button
            type="button"
            className="sidebar__settingsBtn"
            onClick={onOpenSettings}
          >
            <SettingsIcon />
            <span>
              <strong>Settings</strong>
              <small>Sound, look and storage</small>
            </span>
          </button>
        )}
      </div>
    </aside>
  );
}

export default Sidebar;
