"use client";

import { useEffect, useRef } from "react";
import { animate } from "@motionone/dom";

function useBlobAnimation(ref: React.RefObject<HTMLDivElement | null>, options: { duration?: number; delay?: number }) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mql.matches) return;

    const x = Math.random() * 60 - 30;
    const y = Math.random() * 40 - 20;

    const controls = animate(
      el,
      { transform: [`translate(${x}%, ${y}%)`, `translate(${-x}%, ${-y}%)`] },
      {
        duration: options.duration ?? 26,
        delay: options.delay ?? 0,
        direction: "alternate",
        easing: "ease-in-out",
        repeat: Infinity,
      }
    );
    return () => controls.cancel();
  }, [ref, options.duration, options.delay]);
}

export default function HeroGradientMesh() {
  const b1 = useRef<HTMLDivElement>(null);
  const b2 = useRef<HTMLDivElement>(null);
  const b3 = useRef<HTMLDivElement>(null);

  useBlobAnimation(b1, { duration: 22, delay: 0 });
  useBlobAnimation(b2, { duration: 24, delay: 1.5 });
  useBlobAnimation(b3, { duration: 26, delay: 3 });

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      {/* Hero-only mesh: slightly brighter and focused colors */}
      <div ref={b1} className="absolute left-[20%] top-[20%] h-[46vmin] w-[46vmin] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl opacity-70 mix-blend-screen"
           style={{ background: "oklch(86% 0.23 300 / 0.75)" }} />
      <div ref={b2} className="absolute left-[75%] top-[30%] h-[40vmin] w-[40vmin] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl opacity-60 mix-blend-screen"
           style={{ background: "oklch(84% 0.2 260 / 0.7)" }} />
      <div ref={b3} className="absolute left-[55%] top-[70%] h-[50vmin] w-[50vmin] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[110px] opacity-45 mix-blend-screen"
           style={{ background: "oklch(90% 0.12 20 / 0.65)" }} />
    </div>
  );
}
