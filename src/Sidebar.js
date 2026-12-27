import React from "react";
import Brand from "./components/Brand";
import SidebarOption from "./SidebarOption";
import HomeIcon from "@material-ui/icons/Home";
import SearchIcon from "@material-ui/icons/Search";
import LibraryMusicIcon from "@material-ui/icons/LibraryMusic";
import FolderOpenIcon from "@material-ui/icons/FolderOpen";
import CloudDownloadIcon from "@material-ui/icons/CloudDownload";
import FavoriteIcon from "@material-ui/icons/Favorite";
import SystemUpdateAltIcon from "@material-ui/icons/SystemUpdateAlt";
import { useStateValue } from "./StateProvider";
import { accessUrl, openSpotifyAuth } from "./spotify";
import "./Sidebar.css";

function Sidebar({ onLogout, onCheckUpdates }) {
  const [
    { view, libraryFilter, playlists, token, localTracks, likedTracks },
    dispatch,
  ] = useStateValue();

  const go = (viewName, filter) =>
    dispatch({ type: "SET_VIEW", view: viewName, filter });

  const playlistItems = (playlists && playlists.items) || [];
  const localCount = localTracks.filter(
    (track) => track.source === "local"
  ).length;
  const downloadCount = localTracks.length - localCount;
  const likedCount = (likedTracks || []).length;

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
        <strong className="sidebar__title">YOUR PLAYLISTS</strong>
        <div className="sidebar__playlistsScroll">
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
              <p className="sidebar__hint">Loading playlists…</p>
            )
          ) : (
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
          )}
        </div>
      </div>

      <div className="sidebar__footer">
        {token ? (
          <>
            <div className="sidebar__status">
              <span className="statusDot statusDot--on" aria-hidden="true" />
              Spotify connected
            </div>
            <button
              type="button"
              className="sidebar__linkBtn"
              onClick={onLogout}
            >
              Disconnect Spotify
            </button>
          </>
        ) : (
          <div className="sidebar__status">
            <span className="statusDot statusDot--idle" aria-hidden="true" />
            Ready offline
          </div>
        )}
        <p className="sidebar__offline">
          {localTracks.length
            ? `${localTracks.length} ${
                localTracks.length === 1 ? "song" : "songs"
              } ready offline`
            : "No downloaded music yet"}
        </p>
        {onCheckUpdates && (
          <button
            type="button"
            className="sidebar__updateBtn"
            onClick={onCheckUpdates}
          >
            <SystemUpdateAltIcon />
            Check for updates
          </button>
        )}
      </div>
    </aside>
  );
}

export default Sidebar;
