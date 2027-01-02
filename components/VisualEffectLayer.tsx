"use client";

import { useEffect, useRef } from "react";
import { EFFECT_GROUPS } from "@/lib/theme";
import { drawCyber, drawDream, drawFlight, drawSnow, drawSound } from "@/lib/dynamic-effects";
import { drawForest, drawGarden, drawOcean, drawStars, drawSteam, drawWasteland } from "@/lib/static-effects";
import { drawFireworks, drawRust } from "@/lib/visual-effects";
import { useTheme } from "@/hooks/useTheme";

/** A low-resolution decorative layer. Randomize the oscillators once so
 *  neighboring frames stay continuous and the bands drift out of phase. */
export function VisualEffectLayer({ paused = false }: { paused?: boolean }) {
  const { visualEffect } = useTheme();
  const ref = useRef<HTMLCanvasElement>(null);
  const pause = useRef<((value: boolean) => void) | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const dynamic = EFFECT_GROUPS.dynamic.some(mode => visualEffect === mode);
    const seed = Math.random() * 1000;
    const bands = [185, 225, 275, 325, 195].map((hue, index) => ({
      hue, center: 0.08 + index * 0.21,
      phase: Math.random() * Math.PI * 2,
      speed: (0.22 + Math.random() * 0.25) * (index % 2 ? -1 : 1),
      frequency: 4 + Math.random() * 3,
    }));
    let frame = 0;
    let previous = 0;
    let time = 0;
    let suspended = false;
    let spread = 1;

    function drawWaves() {
      if (!canvas || !ctx) return;
      const { width, height } = canvas;

      for (const { hue, center, phase, speed, frequency } of bands) {
        const angle = phase + time * speed;
        const color = hue + 32 * Math.sin(time * 0.16 + phase);
        const gradient = ctx.createLinearGradient(0, 0, width, 0);
        gradient.addColorStop(0, `hsla(${color - 50}, 95%, 60%, 0.38)`);
        gradient.addColorStop(0.5, `hsla(${color}, 90%, 64%, 0.82)`);
        gradient.addColorStop(1, `hsla(${color + 70}, 95%, 62%, 0.46)`);
        ctx.beginPath();
        for (const edge of [-1, 1]) {
          for (let i = 0; i <= 100; i++) {
            const progress = edge < 0 ? i / 100 : 1 - i / 100;
            const x = (progress - 0.5) * spread + 0.5;
            const y = center + 0.13 * Math.sin(frequency * x + angle)
              + 0.055 * Math.sin(x * 9 - angle * 0.7 + phase)
              + edge * (0.13 + 0.065 * Math.cos(x * 5 + angle * 1.3));
            ctx.lineTo(progress * width, y * height);
          }
        }
        ctx.closePath();
        ctx.fillStyle = gradient;
        ctx.fill();
      }
    }

    function draw() {
      if (!canvas || !ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      switch (visualEffect) {
        case "waves": drawWaves(); break;
        case "sound": drawSound(ctx, time); break;
        case "fireworks": drawFireworks(ctx, time); break;
        case "cyber": drawCyber(ctx, time); break;
        case "dream": drawDream(ctx, time, seed); break;
        case "snow": drawSnow(ctx, time); break;
        case "flight": drawFlight(ctx, time); break;
        case "rust": drawRust(ctx); break;
        case "wasteland": drawWasteland(ctx); break;
        case "steam": drawSteam(ctx); break;
        case "stars": drawStars(ctx); break;
        case "ocean": drawOcean(ctx); break;
        case "forest": drawForest(ctx); break;
        case "garden": drawGarden(ctx); break;
      }
      ctx.restore();
    }

    function animate(now: number) {
      if (now - previous >= 1000 / 24) {
        time += Math.min(now - previous, 100) / 1000;
        previous = now;
        draw();
      }
      frame = requestAnimationFrame(animate);
    }
    function sync() {
      cancelAnimationFrame(frame);
      previous = performance.now();
      if (dynamic && !suspended && !document.hidden && !reduced.matches) frame = requestAnimationFrame(animate);
    }
    pause.current = value => { suspended = value; sync(); };
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (!width || !height) return;
      if (visualEffect !== "waves") {
        // Keep sparks circular and pixels square even on portrait screens.
        const ratio = Math.min(1.5, 980 / Math.max(width, height));
        canvas.width = Math.max(1, Math.round(width * ratio));
        canvas.height = Math.max(1, Math.round(height * ratio));
      }
      spread = Math.min(1, Math.max(0.4, width / Math.max(1, height)));
      draw();
    });
    observer.observe(canvas);
    sync();
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", sync);
    return () => {
      pause.current = null;
      observer.disconnect();
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", sync);
      reduced.removeEventListener("change", sync);
    };
  }, [visualEffect]);

  useEffect(() => { pause.current?.(paused); }, [visualEffect, paused]);

  return visualEffect !== "off"
    ? <canvas key={visualEffect} ref={ref} className="visual-effect-layer" aria-hidden="true" width={840} height={540} />
    : null;
}
