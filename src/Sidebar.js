import React from "react";
import Brand from "./components/Brand";
import SidebarOption from "./SidebarOption";
import HomeIcon from "@material-ui/icons/Home";
import SearchIcon from "@material-ui/icons/Search";
import LibraryMusicIcon from "@material-ui/icons/LibraryMusic";
import FolderOpenIcon from "@material-ui/icons/FolderOpen";
import CloudDownloadIcon from "@material-ui/icons/CloudDownload";
import GitHubIcon from "@material-ui/icons/GitHub";
import { useStateValue } from "./StateProvider";
import { accessUrl } from "./spotify";
import "./Sidebar.css";

function Sidebar({ onLogout }) {
  const [{ view, libraryFilter, playlists, token, localTracks }, dispatch] =
    useStateValue();

  const go = (viewName, filter) =>
    dispatch({ type: "SET_VIEW", view: viewName, filter });

  const playlistItems = (playlists && playlists.items) || [];
  const localCount = localTracks.filter((track) => track.source === "local").length;
  const githubCount = localTracks.filter((track) => track.source === "github").length;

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
        <SidebarOption
          Icon={FolderOpenIcon}
          option="Local Music"
          active={view === "library" && libraryFilter === "local"}
          badge={localCount || null}
          onClick={() => go("library", "local")}
        />
        <SidebarOption
          Icon={CloudDownloadIcon}
          option="Downloads"
          active={view === "library" && libraryFilter === "github"}
          badge={githubCount || null}
          onClick={() => go("library", "github")}
        />
        <SidebarOption
          Icon={GitHubIcon}
          option="GitHub Source"
          active={view === "github"}
          onClick={() => go("github")}
        />
      </nav>

      <div className="sidebar__section">
        <strong className="sidebar__title">SPOTIFY PLAYLISTS</strong>
        <hr />
        {token ? (
          playlistItems.length ? (
            <div className="sidebar__playlists">
              {playlistItems.slice(0, 30).map((playlist, index) => (
                <SidebarOption
                  key={playlist.id || `${playlist.name || "playlist"}-${index}`}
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
              Connect Spotify to bring back Discover Weekly, playlists and
              remote playback.
            </p>
            <a className="btn btn--soft btn--small btn--block" href={accessUrl}>
              Connect Spotify
            </a>
          </div>
        )}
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
            Offline mode
          </div>
        )}
        <p className="sidebar__offline">
          {localTracks.length
            ? `${localTracks.length} ${
                localTracks.length === 1 ? "track" : "tracks"
              } ready offline`
            : "No offline music yet"}
        </p>
      </div>
    </aside>
  );
}

export default Sidebar;
