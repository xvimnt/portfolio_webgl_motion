"use client";

import { useEffect, useRef } from "react";
import { animate } from "@motionone/dom";

function useBlobAnimation(ref: React.RefObject<HTMLDivElement | null>, options: { duration?: number; delay?: number }) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mql.matches) return;

    const x = Math.random() * 80 - 40; // -40%..40%
    const y = Math.random() * 80 - 40;

    const controls = animate(
      el,
      { transform: [`translate(${x}%, ${y}%)`, `translate(${-x}%, ${-y}%)`] },
      {
        duration: options.duration ?? 22,
        delay: options.delay ?? 0,
        direction: "alternate",
        easing: "ease-in-out",
        repeat: Infinity,
      }
    );
    return () => controls.cancel();
  }, [ref, options.duration, options.delay]);
}

export default function GradientMesh() {
  const b1 = useRef<HTMLDivElement>(null);
  const b2 = useRef<HTMLDivElement>(null);
  const b3 = useRef<HTMLDivElement>(null);
  const b4 = useRef<HTMLDivElement>(null);
  const b5 = useRef<HTMLDivElement>(null);

  useBlobAnimation(b1, { duration: 26, delay: 0 });
  useBlobAnimation(b2, { duration: 24, delay: 2 });
  useBlobAnimation(b3, { duration: 28, delay: 4 });
  useBlobAnimation(b4, { duration: 30, delay: 1.2 });
  useBlobAnimation(b5, { duration: 32, delay: 3 });

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 bg-background" />
      {/* Blobs - use oklch with alpha for smooth blends. Mix blend and big blur to create mesh-like gradients. */}
      <div ref={b1} className="absolute left-[10%] top-[10%] h-[40vmin] w-[40vmin] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl opacity-60 mix-blend-screen"
           style={{ background: "oklch(85% 0.2 300 / 0.7)" }} />
      <div ref={b2} className="absolute left-[80%] top-[20%] h-[45vmin] w-[45vmin] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl opacity-55 mix-blend-screen"
           style={{ background: "oklch(82% 0.18 260 / 0.7)" }} />
      <div ref={b3} className="absolute left-[20%] top-[80%] h-[42vmin] w-[42vmin] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl opacity-55 mix-blend-screen"
           style={{ background: "oklch(88% 0.17 30 / 0.65)" }} />
      <div ref={b4} className="absolute left-[70%] top-[75%] h-[38vmin] w-[38vmin] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl opacity-50 mix-blend-screen"
           style={{ background: "oklch(86% 0.19 350 / 0.6)" }} />
      <div ref={b5} className="absolute left-[50%] top-[50%] h-[55vmin] w-[55vmin] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[120px] opacity-35 mix-blend-screen"
           style={{ background: "oklch(90% 0.1 210 / 0.6)" }} />

      {/* Subtle vignette to add depth */}
      <div className="absolute inset-0 bg-[radial-gradient(1200px_circle_at_50%_120%,_rgba(0,0,0,0.08),_transparent_60%)] dark:bg-[radial-gradient(1200px_circle_at_50%_120%,_rgba(255,255,255,0.06),_transparent_60%)]" />
    </div>
  );
}
