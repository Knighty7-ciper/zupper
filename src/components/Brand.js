import React from "react";
import LogoMark from "./LogoMark";
import "./Brand.css";

function Brand({ size = "md", tagline = false, wordmark = true }) {
  return (
    <div className={`brand brand--${size}`} aria-label="Zupper">
      <LogoMark className="brand__mark" />
      {wordmark && (
        <span className="brand__text">
          zupper
          {tagline && <small>music in motion</small>}
        </span>
      )}
    </div>
  );
}

export default Brand;
