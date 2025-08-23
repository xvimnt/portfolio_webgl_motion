"use client";

import React from "react";

type BentoGridsProps = {
  // 0 = hidden/off-screen, 1 = fully in place
  progress: number;
};

export default function BentoGrids({ progress }: BentoGridsProps) {
  const p = Math.max(0, Math.min(1, progress));
  // Left enters from -40vw, right from +40vw
  const leftX = (1 - p) * -40; // vw
  const rightX = (1 - p) * 40; // vw
  // We use Tailwind transitions to slide in/out from both sides
  // Container is pointer-events-auto so the content is interactive when visible
  return (
    <div
      className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center"
      aria-hidden={p < 0.01}
    >
      <div className="w-full max-w-6xl px-4 md:px-6 grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
        {/* Left column */}
        <div
          className="pointer-events-auto will-change-transform transform-gpu"
          style={{
            transform: `translateX(${leftX}vw)`,
            opacity: p,
            transition: "transform 600ms cubic-bezier(0.22,1,0.36,1), opacity 600ms ease-out",
          }}
        >
          <div className="grid grid-rows-2 gap-4 md:gap-6">
            <div className="rounded-2xl backdrop-blur-xl bg-white/60 ring-1 ring-black/5 shadow-sm p-5 md:p-6 min-h-[140px]">
              <h3 className="text-black text-lg font-semibold mb-2">About Me</h3>
              <p className="text-black/80 text-sm leading-relaxed">
                I craft performant, delightful front‑ends with a focus on motion, clarity, and details.
              </p>
            </div>
            <div className="rounded-2xl backdrop-blur-xl bg-white/50 ring-1 ring-black/5 shadow-sm p-5 md:p-6 min-h-[180px]">
              <h3 className="text-black text-lg font-semibold mb-2">Recent Work</h3>
              <ul className="text-black/80 text-sm space-y-1">
                <li>• Interactive dashboards</li>
                <li>• 3D & motion UIs</li>
                <li>• Design systems</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Right column */}
        <div
          className="pointer-events-auto will-change-transform transform-gpu"
          style={{
            transform: `translateX(${rightX}vw)`,
            opacity: p,
            transition: "transform 700ms cubic-bezier(0.22,1,0.36,1), opacity 700ms ease-out",
          }}
        >
          <div className="grid grid-rows-3 gap-4 md:gap-6">
            <div className="row-span-2 rounded-2xl backdrop-blur-xl bg-white/55 ring-1 ring-black/5 shadow-sm p-5 md:p-6 min-h-[220px]">
              <h3 className="text-black text-lg font-semibold mb-2">Skills</h3>
              <div className="flex flex-wrap gap-2">
                {[
                  "React",
                  "Next.js",
                  "TypeScript",
                  "Three.js",
                  "Tailwind",
                  "Framer/Motion",
                ].map((s) => (
                  <span key={s} className="px-3 py-1 rounded-full bg-black/5 text-black text-sm">
                    {s}
                  </span>
                ))}
              </div>
            </div>
            <div className="rounded-2xl backdrop-blur-xl bg-white/50 ring-1 ring-black/5 shadow-sm p-5 md:p-6 min-h-[120px]">
              <h3 className="text-black text-lg font-semibold mb-2">Contact</h3>
              <p className="text-black/80 text-sm">Available for freelance & collaborations.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
