"use client";

import { useEffect, useRef } from "react";

interface MouseSpotlightProps {
  color?: string; // comet color base, e.g. "255,255,255" or "0,153,255"
  trailLength?: number; // number of samples in the tail
  thickness?: number; // base thickness of the head
  glow?: number; // extra blur radius for glow
  intensity?: number; // 0..1 global opacity scale
  followLerp?: number; // 0..1 how quickly the head follows the pointer
  colorful?: boolean; // rainbow litmus effect if true
  hueRange?: number; // range of hues across the tail
  hueSpeed?: number; // hue shift speed over time
  delayFrames?: number; // how many frames to lag behind the cursor
  tailColors?: [string, string]; // hex colors blended along the tail
  className?: string;
}

/**
 * Full-screen, pointer-events-none comet tail that follows the cursor.
 * Canvas with additive blending for a glowing tail.
 */
export default function MouseSpotlight({
  color = "255,255,255",
  trailLength = 24,
  thickness = 10,
  glow = 24,
  intensity = 0.7,
  followLerp = 0.18,
  colorful = false,
  hueRange = 160,
  hueSpeed = 0.8,
  delayFrames = 6,
  tailColors = ["#d4f7fb", "#8ed8d4"],
  className = "",
}: MouseSpotlightProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const headRef = useRef({ x: 0, y: 0 });
  const targetRef = useRef({ x: 0, y: 0 });
  const trailRef = useRef<Array<{ x: number; y: number }>>([]);
  const rafRef = useRef<number | null>(null);
  const hueBaseRef = useRef(220); // starting hue
  const activityRef = useRef(0); // 0..1 activity level
  const lastPosRef = useRef<{ x: number; y: number } | null>(null);
  const pointerHistoryRef = useRef<Array<{ x: number; y: number }>>([]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d", { alpha: true })!;
    ctxRef.current = ctx;

    // Respect reduced motion
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    // Pre-parse hex colors once outside the render loop
    const hexToRgb = (hex: string): [number, number, number] => {
      const h = hex.replace("#", "");
      const bigint = parseInt(
        h.length === 3
          ? h
              .split("")
              .map((c) => c + c)
              .join("")
          : h,
        16
      );
      return [(bigint >> 16) & 255, (bigint >> 8) & 255, bigint & 255];
    };
    const [r1, g1, b1] = hexToRgb(tailColors[0]);
    const [r2, g2, b2] = hexToRgb(tailColors[1]);

    const hslToRgb = (h: number, s: number, l: number) => {
      s = Math.max(0, Math.min(1, s));
      l = Math.max(0, Math.min(1, l));
      const c = (1 - Math.abs(2 * l - 1)) * s;
      const hp = h / 60;
      const x = c * (1 - Math.abs((hp % 2) - 1));
      let rr = 0,
        gg = 0,
        bb = 0;
      if (hp >= 0 && hp < 1) [rr, gg, bb] = [c, x, 0];
      else if (hp < 2) [rr, gg, bb] = [x, c, 0];
      else if (hp < 3) [rr, gg, bb] = [0, c, x];
      else if (hp < 4) [rr, gg, bb] = [0, x, c];
      else if (hp < 5) [rr, gg, bb] = [x, 0, c];
      else [rr, gg, bb] = [c, 0, x];
      const m = l - c / 2;
      return `${Math.round((rr + m) * 255)},${Math.round((gg + m) * 255)},${Math.round((bb + m) * 255)}`;
    };

    const resize = () => {
      // Soft glowing comet looks identical at 1.25x DPR while slashing pixel fill rate
      const dpr = Math.max(1, Math.min(1.25, window.devicePixelRatio || 1));
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(dpr, dpr);
    };
    resize();
    window.addEventListener("resize", resize, { passive: true });

    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

    const startLoop = () => {
      if (rafRef.current !== null || document.hidden) return;
      rafRef.current = requestAnimationFrame(loop);
    };

    const stopLoop = () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };

    const onMove = (e: MouseEvent | TouchEvent) => {
      let x = 0,
        y = 0;
      if (e instanceof TouchEvent && e.touches[0]) {
        x = e.touches[0].clientX;
        y = e.touches[0].clientY;
      } else {
        const me = e as MouseEvent;
        x = me.clientX;
        y = me.clientY;
      }
      targetRef.current.x = x;
      targetRef.current.y = y;
      if (trailRef.current.length === 0) {
        headRef.current.x = x;
        headRef.current.y = y;
      }
      activityRef.current = 1;
      lastPosRef.current = { x, y };
      startLoop();
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchstart", onMove, { passive: true });

    const onVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else if (activityRef.current >= 0.015) {
        startLoop();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    const draw = (): boolean => {
      const { innerWidth: w, innerHeight: h } = window;
      ctx.clearRect(0, 0, w, h);

      pointerHistoryRef.current.unshift({
        x: targetRef.current.x,
        y: targetRef.current.y,
      });
      if (pointerHistoryRef.current.length > 32) {
        pointerHistoryRef.current.pop();
      }

      const delayed =
        pointerHistoryRef.current[
          Math.min(delayFrames, pointerHistoryRef.current.length - 1)
        ] || targetRef.current;

      headRef.current.x = lerp(headRef.current.x, delayed.x, followLerp);
      headRef.current.y = lerp(headRef.current.y, delayed.y, followLerp);

      const lastSample = trailRef.current[0];
      const dx = !lastSample ? Infinity : headRef.current.x - lastSample.x;
      const dy = !lastSample ? Infinity : headRef.current.y - lastSample.y;
      if (dx * dx + dy * dy > 2.25) {
        trailRef.current.unshift({
          x: headRef.current.x,
          y: headRef.current.y,
        });
      }
      if (trailRef.current.length > trailLength) trailRef.current.pop();

      activityRef.current = Math.max(0, activityRef.current * 0.9);

      if (activityRef.current < 0.015) {
        trailRef.current = [];
        pointerHistoryRef.current = [];
        return false; // Idle — pause rAF completely until next pointer move
      }

      const pts = trailRef.current;
      if (pts.length < 2) return true;

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // Fast two-pass soft halo + crisp core (avoids slow canvas shadowBlur)
      for (let i = pts.length - 1; i > 0; i--) {
        const a = pts[i];
        const b = pts[i - 1];
        const t = i / Math.max(1, pts.length - 1);
        let alpha = (1 - t) * intensity * activityRef.current;
        let width = thickness * (0.35 + (1 - t) * 0.9);
        if (i === 1) {
          alpha *= 0.6;
          width *= 0.85;
        }

        let rgb: string;
        if (colorful) {
          rgb = hslToRgb(
            (hueBaseRef.current + (1 - t) * hueRange) % 360,
            1,
            0.65
          );
        } else {
          const u = 1 - t;
          rgb = `${Math.round(r1 * u + r2 * (1 - u))},${Math.round(g1 * u + g2 * (1 - u))},${Math.round(b1 * u + b2 * (1 - u))}`;
        }

        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);

        // Soft outer glow pass
        ctx.strokeStyle = `rgba(${rgb}, ${(alpha * 0.25).toFixed(3)})`;
        ctx.lineWidth = width + glow * 0.65 * (0.35 + (1 - t));
        ctx.stroke();

        // Inner core pass
        ctx.strokeStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
        ctx.lineWidth = width;
        ctx.stroke();
      }

      ctx.restore();
      hueBaseRef.current = (hueBaseRef.current + hueSpeed) % 360;
      return true;
    };

    const loop = () => {
      rafRef.current = null;
      if (document.hidden) return;
      const keepRunning = draw();
      if (keepRunning) {
        rafRef.current = requestAnimationFrame(loop);
      }
    };

    return () => {
      stopLoop();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchstart", onMove);
      window.removeEventListener("resize", resize);
    };
  }, [
    trailLength,
    thickness,
    glow,
    intensity,
    followLerp,
    color,
    colorful,
    hueRange,
    hueSpeed,
    delayFrames,
    tailColors,
  ]);

  return (
    <canvas
      aria-hidden
      ref={canvasRef}
      className={[
        "fixed inset-0 z-30 h-[100dvh] w-[100dvw] pointer-events-none",
        "mix-blend-screen",
        className,
      ].join(" ")}
    />
  );
}
