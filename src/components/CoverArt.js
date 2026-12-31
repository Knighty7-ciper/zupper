import React, { useEffect, useState } from "react";
import "./CoverArt.css";

function variantFor(seed) {
  const text = String(seed || "zupper");
  let total = 0;
  for (let i = 0; i < text.length; i += 1) total += text.charCodeAt(i);
  return total % 4;
}

function CoverArt({ src, alt = "", className = "", seed = "zupper", lazy = true }) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setFailed(false);
    setLoaded(false);
  }, [src]);

  if (src && !failed) {
    return (
      <img
        className={`coverArt ${loaded ? "is-loaded" : "is-loading"} ${className}`}
        src={src}
        alt={alt}
        loading={lazy ? "lazy" : "eager"}
        decoding="async"
        draggable="false"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <div
      className={`coverArt coverArt--fallback coverArt--v${variantFor(
        seed
      )} ${className}`}
      role="img"
      aria-label={alt || "No cover art"}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path
          fill="currentColor"
          d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6zm-2 14a2 2 0 1 1 0 4 2 2 0 0 1 0-4z"
        />
      </svg>
    </div>
  );
}

export default CoverArt;
