"use client";

import React from "react";
import Image from "next/image";

type BentoGridsProps = {
  // 0 = hidden/off-screen, 1 = fully in place
  progress: number;
};

export default function BentoGrids({ progress }: BentoGridsProps) {
  const p = Math.max(0, Math.min(1, progress));
  // Row-by-row stagger driven by scroll progress.
  // We treat the layout as 4 reveal units (rows in reading order):
  // 0: Left top (About), 1: Right tall (Skills), 2: Left bottom (Recent Work), 3: Right bottom (Contact)
  const totalUnits = 4;
  const unitProgress = (index: number) => {
    // Map global progress [0,1] to per-unit progress with uniform staging.
    // pr = clamp01(p*totalUnits - index)
    const pr = p * totalUnits - index;
    return Math.max(0, Math.min(1, pr));
  };
  // Helper to get horizontal offset for a unit revealing from a side.
  const fromLeftX = (pr: number) => (1 - pr) * -40; // vw
  const fromRightX = (pr: number) => (1 - pr) * 40; // vw
  // We use Tailwind transitions to slide in/out from both sides per row
  // Container is pointer-events-auto so the content is interactive when visible
  return (
    <div
      className="pointer-events-none mt-18 absolute inset-0 z-40 flex items-center justify-center"
      aria-hidden={p < 0.01}
    >
      <div className="w-[90vw] max-w-7xl grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
        {/* Left column */}
        <div className="pointer-events-auto">
          <div className="grid grid-rows-2 gap-4 md:gap-6 h-[80vh] md:h-[70vh]">
            {/* Unit 0: Left top (About) */}
            <div
              className="rounded-2xl backdrop-blur-xl bg-white/60 ring-1 ring-black/5 shadow-sm p-5 md:p-6 h-full will-change-transform transform-gpu"
              style={{
                transform: `translateX(${fromLeftX(unitProgress(0))}vw)`,
                opacity: unitProgress(0),
                transition:
                  "transform 600ms cubic-bezier(0.22,1,0.36,1), opacity 600ms ease-out",
              }}
            >
              <h3 className="text-black text-lg font-semibold mb-2">About Me</h3>
              <p className="text-black/80 text-sm leading-relaxed">
                I craft performant, delightful front‑ends with a focus on motion, clarity, and details.
              </p>
            </div>
            {/* Unit 1: Right tall (Skills) */}
            <div
              className="rounded-2xl backdrop-blur-xl bg-white/60 ring-1 ring-black/5 shadow-sm p-5 md:p-6 h-full will-change-transform transform-gpu"
              style={{
                transform: `translateX(${fromLeftX(unitProgress(2))}vw)`,
                opacity: unitProgress(2),
                transition:
                  "transform 620ms cubic-bezier(0.22,1,0.36,1), opacity 620ms ease-out",
              }}
            >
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
          </div>
        </div>

        {/* Right column */}
        <div className="pointer-events-auto">
          <div className="grid grid-rows-3 gap-4 md:gap-6 h-[80vh] md:h-[70vh]">
            {/* Unit 2: Left bottom (Photo) */}
            <div
              className="row-span-2 rounded-2xl overflow-hidden backdrop-blur-xl bg-white/60 ring-1 ring-black/5 shadow-sm h-full will-change-transform transform-gpu"
              style={{
                transform: `translateX(${fromRightX(unitProgress(1))}vw)`,
                opacity: unitProgress(1),
                transition:
                  "transform 680ms cubic-bezier(0.22,1,0.36,1), opacity 680ms ease-out",
              }}
            >
              <div className="relative w-full h-full">
                <Image
                  src="/photos/1.png"
                  alt="Photo tile"
                  fill
                  sizes="(max-width: 768px) 100vw, 50vw"
                  className="object-cover"
                  priority
                />
              </div>
            </div>
            {/* Unit 3: Right bottom (Contact) */}
            <div
              className="rounded-2xl backdrop-blur-xl bg-white/50 ring-1 ring-black/5 shadow-sm p-5 md:p-6 h-full will-change-transform transform-gpu"
              style={{
                transform: `translateX(${fromRightX(unitProgress(3))}vw)`,
                opacity: unitProgress(3),
                transition:
                  "transform 700ms cubic-bezier(0.22,1,0.36,1), opacity 700ms ease-out",
              }}
            >
              <h3 className="text-black text-lg font-semibold mb-2">Contact</h3>
              <p className="text-black/80 text-sm">Available for freelance & collaborations.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

