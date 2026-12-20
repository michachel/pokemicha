import { useEffect, useRef } from "react";
import { W, H, drawScene } from "../lib/pixelScene";

// Fond animé en pixel art, fixé derrière toute la page.
// 12 images par seconde suffisent pour le style « vieux jeu » et ménagent la batterie.
export default function PixelBackground({ kind, type }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let raf = 0, last = -1;
    const frame = now => {
      const t = (now - start) / 1000;
      const step = Math.floor(t * 12);
      if (step !== last) { last = step; drawScene(ctx, kind, step / 12, type); }
      if (!still) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [kind, type]);
  return <canvas ref={ref} className="pixel-bg" width={W} height={H} aria-hidden="true" />;
}
