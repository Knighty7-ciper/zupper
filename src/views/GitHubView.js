import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useStateValue } from "../StateProvider";
import { showToast } from "../components/Toast";
import { describeStorageError } from "../lib/localDb";
import { DEMO_REPO, DEMO_REPO_NOTE, loadRepoCatalog } from "../lib/github";
import { formatBytes } from "../lib/media";
import CheckCircleOutlineIcon from "@material-ui/icons/CheckCircleOutline";
import ErrorOutlineIcon from "@material-ui/icons/ErrorOutline";
import GetAppIcon from "@material-ui/icons/GetApp";
import GitHubIcon from "@material-ui/icons/GitHub";
import LaunchIcon from "@material-ui/icons/Launch";
import MusicNoteIcon from "@material-ui/icons/MusicNote";
import PlayArrowIcon from "@material-ui/icons/PlayArrow";
import RefreshIcon from "@material-ui/icons/Refresh";
import SearchIcon from "@material-ui/icons/Search";
import "./Views.css";

function GitHubView({ onDownloadTrack, onPlayLocal }) {
  const [{ localTracks }, dispatch] = useStateValue();
  const [input, setInput] = useState(DEMO_REPO);
  const [catalog, setCatalog] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [filterText, setFilterText] = useState("");
  const [downloads, setDownloads] = useState({});
  const [bulk, setBulk] = useState(null);
  const mountedRef = useRef(true);
  const downloadingRef = useRef(new Set());

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const runLoad = useCallback(async (value, force = false) => {
    setLoading(true);
    setError(null);
    try {
      const data = await loadRepoCatalog(value, { force });
      if (!mountedRef.current) return;
      setCatalog(data);
      setInput(data.repo.fullName);
      setFilterText("");
    } catch (err) {
      if (!mountedRef.current) return;
      setCatalog(null);
      setError(
        err && err.message
          ? err.message
          : "Could not load this GitHub repository."
      );
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    runLoad(DEMO_REPO, false);
  }, [runLoad]);

  const downloadedKeys = useMemo(
    () =>
      new Set(
        localTracks
          .map((track) => track.sourceKey)
          .filter((key) => Boolean(key))
      ),
    [localTracks]
  );

  const savedByKey = useMemo(() => {
    const map = {};
    localTracks.forEach((track) => {
      if (track.sourceKey) map[track.sourceKey] = track;
    });
    return map;
  }, [localTracks]);

  const statusFor = useCallback(
    (item) => {
      const localStatus = downloads[item.id];
      if (localStatus === "downloading") return "downloading";
      if (localStatus === "done" || downloadedKeys.has(item.sourceKey)) {
        return "done";
      }
      if (localStatus === "error") return "error";
      return "idle";
    },
    [downloads, downloadedKeys]
  );

  const handleDownload = useCallback(
    async (item, options = {}) => {
      if (statusFor(item) === "done") return true;
      if (downloadingRef.current.has(item.id)) return false;
      downloadingRef.current.add(item.id);
      setDownloads((previous) =>
        Object.assign({}, previous, { [item.id]: "downloading" })
      );
      try {
        await onDownloadTrack(item);
        if (mountedRef.current) {
          setDownloads((previous) =>
            Object.assign({}, previous, { [item.id]: "done" })
          );
          if (!options.quiet) {
            showToast(
              dispatch,
              `Saved "${item.title}" for offline listening.`,
              "success"
            );
          }
        }
        return true;
      } catch (err) {
        if (mountedRef.current) {
          setDownloads((previous) =>
            Object.assign({}, previous, { [item.id]: "error" })
          );
          if (!options.quiet) {
            showToast(
              dispatch,
              `Could not save "${item.title}": ${describeStorageError(err)}`,
              "error"
            );
          }
        }
        return false;
      } finally {
        downloadingRef.current.delete(item.id);
      }
    },
    [dispatch, onDownloadTrack, statusFor]
  );

  const isBusy = Object.keys(downloads).some(
    (id) => downloads[id] === "downloading"
  );

  const pendingTracks = catalog
    ? catalog.tracks.filter((item) => statusFor(item) !== "done")
    : [];
  const pendingSize = pendingTracks.reduce(
    (sum, track) => sum + (track.size || 0),
    0
  );

  const visibleTracks = useMemo(() => {
    if (!catalog) return [];
    const needle = filterText.trim().toLowerCase();
    if (!needle) return catalog.tracks;
    return catalog.tracks.filter(
      (item) =>
        item.title.toLowerCase().includes(needle) ||
        item.path.toLowerCase().includes(needle)
    );
  }, [catalog, filterText]);

  const handleSubmit = (event) => {
    event.preventDefault();
    const value = input.trim();
    if (!value || loading || bulk) return;
    runLoad(value, true);
  };

  const handleDownloadAll = async () => {
    if (bulk || loading || isBusy || !catalog) return;
    const queue = pendingTracks.slice();
    if (!queue.length) return;
    setBulk({ done: 0, total: queue.length });
    let savedCount = 0;
    let failedCount = 0;
    for (let i = 0; i < queue.length; i += 1) {
      // Sequential downloads keep memory use low on phones.
      const success = await handleDownload(queue[i], { quiet: true });
      if (success) savedCount += 1;
      else failedCount += 1;
      if (mountedRef.current) {
        setBulk({ done: savedCount + failedCount, total: queue.length });
      }
    }
    if (mountedRef.current) {
      setBulk(null);
      if (savedCount) {
        showToast(
          dispatch,
          `Saved ${savedCount} ${savedCount === 1 ? "track" : "tracks"} for offline listening.`,
          "success"
        );
      }
      if (failedCount) {
        showToast(
          dispatch,
          `${failedCount} ${failedCount === 1 ? "track" : "tracks"} could not be saved.`,
          "error"
        );
      }
    }
  };

  return (
    <div className="view githubView">
      <div className="view__head">
        <div>
          <span className="eyebrow">GitHub source</span>
          <h1>Music from GitHub</h1>
          <p>
            Point Zupper at a public repo with audio files. Download tracks
            once, and they play offline from your library.
          </p>
        </div>
      </div>

      <form className="githubForm" onSubmit={handleSubmit}>
        <GitHubIcon className="githubForm__icon" aria-hidden="true" />
        <input
          type="text"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="owner/repo or https://github.com/owner/repo"
          aria-label="GitHub repository"
          autoComplete="off"
          spellCheck="false"
        />
        <button
          type="submit"
          className="btn btn--primary"
          disabled={loading || !input.trim() || Boolean(bulk)}
        >
          {loading ? (
            <>
              <span className="spinner spinner--small" />
              Loading…
            </>
          ) : (
            "Load repo"
          )}
        </button>
      </form>

      <div className="githubHint">
        <span>
          <strong>CC0 demo source:</strong> {DEMO_REPO} — {DEMO_REPO_NOTE}.
        </span>
        <button
          type="button"
          className="textBtn"
          onClick={() => {
            setInput(DEMO_REPO);
            runLoad(DEMO_REPO, true);
          }}
          disabled={loading || Boolean(bulk)}
        >
          Use demo source
        </button>
      </div>
      <p className="githubNotice">
        Only download music you have the right to use. The demo collection is
        released under CC0 1.0 (public domain). Private repos are not supported.
      </p>

      {error && (
        <div className="githubError" role="alert">
          <ErrorOutlineIcon className="githubError__icon" />
          <div className="githubError__text">
            <strong>Could not load that repository</strong>
            <p>{error}</p>
          </div>
          <button
            type="button"
            className="btn btn--ghost btn--small"
            onClick={() => runLoad(input, true)}
            disabled={loading || Boolean(bulk)}
          >
            <RefreshIcon />
            Retry
          </button>
        </div>
      )}

      {loading && !catalog && (
        <div className="githubLoading">
          <span className="spinner" />
          Reading repository files…
        </div>
      )}

      {catalog && (
        <>
          <section className="repoCard">
            <div className="repoCard__top">
              <span className="repoCard__avatar" aria-hidden="true">
                <GitHubIcon />
              </span>
              <div className="repoCard__title">
                <span className="eyebrow">Repository</span>
                <h2>{catalog.repo.fullName}</h2>
                <p>{catalog.repo.description}</p>
              </div>
              <span className="licenseBadge">{catalog.repo.license}</span>
            </div>

            <div className="repoCard__meta">
              <span>Branch: {catalog.repo.branch}</span>
              <span>
                {catalog.tracks.length}{" "}
                {catalog.tracks.length === 1 ? "audio file" : "audio files"}
              </span>
              <span>{catalog.totalSizeLabel}</span>
              {catalog.repo.stars > 0 && (
                <span>{catalog.repo.stars} stars</span>
              )}
            </div>

            {catalog.truncated && (
              <p className="repoWarn">
                This repository is very large, so GitHub cut off the file
                listing. Some tracks may not appear.
              </p>
            )}

            <div className="repoCard__actions">
              <button
                type="button"
                className="btn btn--primary btn--small"
                onClick={handleDownloadAll}
                disabled={
                  !pendingTracks.length ||
                  loading ||
                  isBusy ||
                  Boolean(bulk)
                }
              >
                {bulk ? (
                  <>
                    <span className="spinner spinner--small" />
                    Saving {bulk.done}/{bulk.total}…
                  </>
                ) : (
                  <>
                    <GetAppIcon />
                    {pendingTracks.length
                      ? `Download all (${pendingTracks.length})`
                      : "All tracks saved"}
                  </>
                )}
              </button>
              {pendingTracks.length > 0 && !bulk && (
                <span className="repoCard__size">
                  About {formatBytes(pendingSize)} to download
                </span>
              )}
              <button
                type="button"
                className="btn btn--ghost btn--small"
                onClick={() => runLoad(input, true)}
                disabled={loading || isBusy || Boolean(bulk)}
              >
                <RefreshIcon />
                Refresh
              </button>
              <a
                className="btn btn--ghost btn--small"
                href={catalog.repo.htmlUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <LaunchIcon />
                View on GitHub
              </a>
            </div>
          </section>

          {catalog.tracks.length === 0 ? (
            <div className="emptyState githubEmpty">
              <span className="emptyState__icon">
                <MusicNoteIcon />
              </span>
              <h3>No audio files found</h3>
              <p>
                This repo has no MP3, WAV, OGG, M4A, FLAC, AAC or OPUS files in
                the selected branch or folder. Try the repo root or a different
                branch.
              </p>
            </div>
          ) : (
            <section className="section">
              <div className="section__head">
                <div>
                  <span className="eyebrow">Track list</span>
                  <h2>
                    {visibleTracks.length} of {catalog.tracks.length} tracks
                  </h2>
                </div>
                {catalog.tracks.length > 8 && (
                  <div className="repoFilter">
                    <SearchIcon aria-hidden="true" />
                    <input
                      type="text"
                      value={filterText}
                      onChange={(event) => setFilterText(event.target.value)}
                      placeholder="Filter tracks"
                      aria-label="Filter repository tracks"
                    />
                  </div>
                )}
              </div>

              {visibleTracks.length ? (
                <div className="repoTrackList">
                  {visibleTracks.map((item) => {
                    const status = statusFor(item);
                    const saved = savedByKey[item.sourceKey];
                    return (
                      <div
                        className={`repoTrack${
                          status === "done" ? " repoTrack--done" : ""
                        }`}
                        key={item.id}
                      >
                        <span className="repoTrack__icon" aria-hidden="true">
                          <MusicNoteIcon />
                        </span>
                        <div className="repoTrack__info">
                          <span className="repoTrack__title">{item.title}</span>
                          <span className="repoTrack__path">
                            {item.path} • {formatBytes(item.size)}
                          </span>
                        </div>
                        {saved && (
                          <button
                            type="button"
                            className="iconBtn repoTrack__play"
                            onClick={() => onPlayLocal(saved, localTracks)}
                            aria-label={`Play ${item.title} offline`}
                            title="Play offline"
                          >
                            <PlayArrowIcon />
                          </button>
                        )}
                        <button
                          type="button"
                          className={`btn btn--small repoTrack__action ${
                            status === "done" ? "btn--soft" : "btn--primary"
                          }`}
                          onClick={() => handleDownload(item)}
                          disabled={
                            status === "downloading" ||
                            status === "done" ||
                            Boolean(bulk)
                          }
                        >
                          {status === "downloading" ? (
                            <>
                              <span className="spinner spinner--small" />
                              Saving…
                            </>
                          ) : status === "done" ? (
                            <>
                              <CheckCircleOutlineIcon />
                              Saved
                            </>
                          ) : status === "error" ? (
                            <>
                              <RefreshIcon />
                              Retry
                            </>
                          ) : (
                            <>
                              <GetAppIcon />
                              Download
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="searchEmptyLine">
                  No tracks match "{filterText}".
                </p>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}

export default GitHubView;
