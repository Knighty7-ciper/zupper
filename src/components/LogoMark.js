import React, { useRef } from "react";

let markInstance = 0;

function LogoMark({ className = "", title }) {
  const idRef = useRef(null);
  if (idRef.current === null) {
    markInstance += 1;
    idRef.current = markInstance;
  }
  const gradId = `zupperMarkGrad-${idRef.current}`;
  const shineId = `zupperMarkShine-${idRef.current}`;

  return (
    <svg
      className={`logoMark ${className}`.trim()}
      viewBox="0 0 64 64"
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : "true"}
      aria-label={title}
    >
      <defs>
        <linearGradient
          id={gradId}
          x1="7"
          y1="3"
          x2="58"
          y2="62"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#ff9b6a" />
          <stop offset="0.46" stopColor="#ff5c8a" />
          <stop offset="1" stopColor="#7b61ff" />
        </linearGradient>
        <radialGradient
          id={shineId}
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(17 9) rotate(54) scale(42)"
        >
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.48" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x="4" y="4" width="56" height="56" rx="18" fill={`url(#${gradId})`} />
      <rect x="4" y="4" width="56" height="56" rx="18" fill={`url(#${shineId})`} />
      <rect
        x="5.25"
        y="5.25"
        width="53.5"
        height="53.5"
        rx="16.75"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.25"
        strokeWidth="1.5"
      />
      <path
        d="M18.6 18.6h24.2c2.5 0 3.9 3 2.2 4.9L29 39.4h13.6a2.9 2.9 0 0 1 0 5.8H18.6c-2.5 0-3.9-3-2.2-4.9l16-15.9H18.6a2.9 2.9 0 0 1 0-5.8Z"
        fill="#160d20"
      />
      <circle cx="46.4" cy="46.4" r="8.4" fill="#ffffff" />
      <path d="M44.3 42.3v8.2l6.7-4.1-6.7-4.1Z" fill="#1a1024" />
    </svg>
  );
}

export default LogoMark;
