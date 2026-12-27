import React from "react";
import "./Brand.css";

function Brand({ size = "md", tagline = false }) {
  return (
    <div className={`brand brand--${size}`} aria-label="Zupper">
      <span className="brand__mark" aria-hidden="true">
        Z
      </span>
      <span className="brand__text">
        zupper
        {tagline && <small>music, your way</small>}
      </span>
    </div>
  );
}

export default Brand;
