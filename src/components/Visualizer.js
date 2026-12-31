import React, { useEffect, useRef } from "react";
import "./Visualizer.css";

/**
 * A small spectrum strip for Now Playing. It reacts while the song plays and
 * settles into soft bars when paused. It does not touch the audio stream, so
 * it also works when Android plays the song in the native media service.
 */
function Visualizer({ active = false, bars = 30, label = "Audio visualizer" }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext && canvas.getContext("2d");
    if (!ctx) return undefined;
    const reduceMotion =
      document.documentElement.getAttribute("data-motion") === "reduced" ||
      (window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches);

    let frame = 0;
    const startedAt = performance.now();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const values = new Array(bars).fill(0.16);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(1, Math.round(rect.width * dpr));
      const height = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
    };
    resize();
    window.addEventListener("resize", resize);

    const draw = (now) => {
      const time = (now - startedAt) / 1000;
      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);
      const gap = (width / bars) * 0.34;
      const barWidth = Math.max(1, (width - gap * (bars - 1)) / bars);
      const gradient = ctx.createLinearGradient(0, 0, width, 0);
      gradient.addColorStop(0, "#d8ff4f");
      gradient.addColorStop(0.55, "#f3eadb");
      gradient.addColorStop(1, "#ff8a6c");
      ctx.fillStyle = gradient;

      for (let index = 0; index < bars; index += 1) {
        const middle = (bars - 1) / 2;
        const center = 1 - Math.abs(index - middle) / Math.max(1, middle);
        let target;
        if (active && !reduceMotion) {
          const wave =
            Math.sin(time * 2.6 + index * 0.55) * 0.22 +
            Math.sin(time * 4.1 + index * 1.31) * 0.16 +
            Math.sin(time * 1.3 + index * 0.21) * 0.16;
          const beat = Math.pow(Math.max(0, Math.sin(time * 3.1)), 8) * 0.3;
          target = Math.max(0.1, Math.min(1, 0.3 + center * 0.34 + wave + beat));
        } else if (active) {
          target = Math.max(0.16, 0.25 + center * 0.45);
        } else {
          target = 0.12 + Math.sin(index * 0.7) * 0.03;
        }
        values[index] += (target - values[index]) * (active ? 0.22 : 0.1);
        const barHeight = Math.max(2 * dpr, values[index] * height);
        const x = index * (barWidth + gap);
        const y = (height - barHeight) / 2;
        ctx.globalAlpha = active ? 0.96 : 0.38;
        const radius = Math.min(barWidth / 2, 3 * dpr);
        ctx.beginPath();
        if (typeof ctx.roundRect === "function") {
          ctx.roundRect(x, y, barWidth, barHeight, radius);
        } else {
          ctx.rect(x, y, barWidth, barHeight);
        }
        ctx.fill();
      }
      frame = window.requestAnimationFrame(draw);
    };

    frame = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
    };
  }, [active, bars]);

  return (
    <canvas
      ref={canvasRef}
      className={`visualizer${active ? " is-playing" : ""}`}
      role="img"
      aria-label={label}
    />
  );
}

export default Visualizer;
