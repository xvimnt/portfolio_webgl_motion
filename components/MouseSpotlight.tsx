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
    const prefersReduced = typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const resize = () => {
      const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      // Reset transform before applying scale to avoid compounding
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(dpr, dpr);
    };
    resize();
    window.addEventListener("resize", resize);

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
      // Mark activity and store last position
      activityRef.current = 1;
      lastPosRef.current = { x, y };
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchstart", onMove, { passive: true });

    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

    // helper: convert HSL to rgb string
    const hslToRgb = (h: number, s: number, l: number) => {
      // h: 0-360, s/l: 0-1
      s = Math.max(0, Math.min(1, s));
      l = Math.max(0, Math.min(1, l));
      const c = (1 - Math.abs(2 * l - 1)) * s;
      const hp = h / 60;
      const x = c * (1 - Math.abs((hp % 2) - 1));
      let r1 = 0, g1 = 0, b1 = 0;
      if (hp >= 0 && hp < 1) [r1, g1, b1] = [c, x, 0];
      else if (hp < 2) [r1, g1, b1] = [x, c, 0];
      else if (hp < 3) [r1, g1, b1] = [0, c, x];
      else if (hp < 4) [r1, g1, b1] = [0, x, c];
      else if (hp < 5) [r1, g1, b1] = [x, 0, c];
      else [r1, g1, b1] = [c, 0, x];
      const m = l - c / 2;
      const r = Math.round((r1 + m) * 255);
      const g = Math.round((g1 + m) * 255);
      const b = Math.round((b1 + m) * 255);
      return `${r},${g},${b}`;
    };

    // helper: hex -> rgb tuple
    const hexToRgb = (hex: string): [number, number, number] => {
      const h = hex.replace('#', '');
      const bigint = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
      const r = (bigint >> 16) & 255;
      const g = (bigint >> 8) & 255;
      const b = bigint & 255;
      return [r, g, b];
    };

    const draw = () => {
      const ctx = ctxRef.current!;
      const { innerWidth: w, innerHeight: h } = window;
      // Clear each frame
      ctx.clearRect(0, 0, w, h);

      // Push current pointer target into history
      pointerHistoryRef.current.unshift({ x: targetRef.current.x, y: targetRef.current.y });
      if (pointerHistoryRef.current.length > 120) pointerHistoryRef.current.pop();

      // Compute delayed target
      const delayed = pointerHistoryRef.current[Math.min(delayFrames, pointerHistoryRef.current.length - 1)]
        || targetRef.current;

      // Update head position smoothly towards delayed target
      headRef.current.x = lerp(headRef.current.x, delayed.x, followLerp);
      headRef.current.y = lerp(headRef.current.y, delayed.y, followLerp);

      // Add to trail only if moved enough since last sample to avoid stationary bright head
      const lastSample = trailRef.current[0];
      const dx = !lastSample ? Infinity : headRef.current.x - lastSample.x;
      const dy = !lastSample ? Infinity : headRef.current.y - lastSample.y;
      const moved = Math.hypot(dx, dy) > 1.5; // px threshold
      if (moved) {
        trailRef.current.unshift({ x: headRef.current.x, y: headRef.current.y });
      }
      if (trailRef.current.length > trailLength) trailRef.current.pop();

      // Decay activity over time so tail fades when idle
      activityRef.current = Math.max(0, activityRef.current * 0.9);

      // If no activity and no trail, nothing to draw
      if (activityRef.current < 0.02 && trailRef.current.length < 2) {
        return;
      }

      // Additive blending for glow
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      const pts = trailRef.current;
      // Draw tapered stroke segments tail->head
      for (let i = pts.length - 1; i > 0; i--) {
        const a = pts[i];
        const b = pts[i - 1];
        const t = i / Math.max(1, pts.length - 1);
        let alpha = (1 - t) * intensity * activityRef.current;
        let width = thickness * (0.35 + (1 - t) * 0.9);

        // Soften head segment to avoid bright point
        if (i === 1) {
          alpha *= 0.6;
          width *= 0.85;
        }

        let rgb: string;
        if (colorful) {
          rgb = hslToRgb((hueBaseRef.current + (1 - t) * hueRange) % 360, 1, 0.65);
        } else {
          // Blend between tailColors[0] at head and tailColors[1] towards tail
          const [r1, g1, b1] = hexToRgb(tailColors[0]);
          const [r2, g2, b2] = hexToRgb(tailColors[1]);
          const u = 1 - t; // head = 1, tail = 0
          const r = Math.round(r1 * u + r2 * (1 - u));
          const g = Math.round(g1 * u + g2 * (1 - u));
          const b = Math.round(b1 * u + b2 * (1 - u));
          rgb = `${r},${g},${b}`;
        }

        ctx.strokeStyle = `rgba(${rgb}, ${alpha})`;
        ctx.shadowColor = `rgba(${rgb}, ${alpha})`;
        ctx.shadowBlur = glow * (0.25 + (1 - t));
        ctx.lineWidth = width;

        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      ctx.restore();

      // advance hue for iridescent feel
      hueBaseRef.current = (hueBaseRef.current + hueSpeed) % 360;
    };

    const loop = () => {
      if (!prefersReduced) {
        draw();
      } else {
        // Clear if reduced motion enabled
        const { innerWidth: w, innerHeight: h } = window;
        ctx.clearRect(0, 0, w, h);
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchstart", onMove);
      window.removeEventListener("resize", resize);
    };
  }, [trailLength, thickness, glow, intensity, followLerp, color]);

  return (
    <canvas
      aria-hidden
      ref={canvasRef}
      className={[
        "fixed inset-0 z-30 h-[100dvh] w-[100dvw] pointer-events-none",
        // Screen/lighten blends make the glow feel like a lit comet
        "mix-blend-screen",
        className,
      ].join(" ")}
    />
  );
}
