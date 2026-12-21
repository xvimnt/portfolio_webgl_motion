"use client";

import React from "react";

interface AvatarWarmupLoaderProps {
  progress: number;
  visible: boolean;
  showColdStartHint: boolean;
  labels: {
    warmingVoice: string;
    loadingAvatar: string;
    syncingAvatar: string;
    ready: string;
    coldStartHint: string;
  };
}

const RING_RADIUS = 54;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const TICK_COUNT = 24;
const WAVE_BARS = [
  { delay: "0ms", height: 10 },
  { delay: "140ms", height: 16 },
  { delay: "280ms", height: 20 },
  { delay: "180ms", height: 14 },
  { delay: "70ms", height: 10 },
];

export default function AvatarWarmupLoader({
  progress,
  visible,
  showColdStartHint,
  labels,
}: AvatarWarmupLoaderProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(progress)));
  const dashOffset = RING_CIRCUMFERENCE * (1 - clamped / 100);

  const stageLabel =
    clamped >= 100
      ? labels.ready
      : clamped >= 76
      ? labels.syncingAvatar
      : clamped >= 36
      ? labels.loadingAvatar
      : labels.warmingVoice;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy={clamped < 100}
      className={`absolute inset-0 z-20 flex flex-col items-center justify-center px-6 pb-4 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        visible
          ? "opacity-100 scale-100"
          : "pointer-events-none opacity-0 scale-[0.97]"
      }`}
    >
      {/* Orbital Acoustic Gauge */}
      <div className="relative flex size-36 sm:size-40 items-center justify-center">
        {/* Soft breathing glacial-aqua halo echoing the page ambient palette */}
        <div
          aria-hidden="true"
          className="warmup-halo absolute inset-3 rounded-full"
          style={{
            background:
              "radial-gradient(circle, rgba(142,216,212,0.36) 0%, rgba(103,164,161,0.16) 46%, rgba(255,255,255,0) 74%)",
          }}
        />

        {/* Counter-rotating inner architectural dashed orbit */}
        <svg
          aria-hidden="true"
          viewBox="0 0 132 132"
          className="warmup-orbit-slow absolute inset-0 size-full"
        >
          <circle
            cx="66"
            cy="66"
            r="44"
            fill="none"
            stroke="rgba(51, 98, 119, 0.16)"
            strokeWidth="1"
            strokeDasharray="3 7"
          />
          <circle cx="66" cy="22" r="2.2" fill="#336277" opacity="0.65" />
          <circle cx="66" cy="110" r="1.6" fill="#67a4a1" opacity="0.55" />
        </svg>

        {/* Precision dial ticks & smooth gradient progress sweep */}
        <svg
          aria-hidden="true"
          viewBox="0 0 132 132"
          className="relative size-full -rotate-90"
        >
          <defs>
            <linearGradient
              id="avatar-warmup-arc"
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
            >
              <stop offset="0%" stopColor="#336277" />
              <stop offset="55%" stopColor="#67a4a1" />
              <stop offset="100%" stopColor="#8ed8d4" />
            </linearGradient>
          </defs>

          {Array.from({ length: TICK_COUNT }).map((_, i) => {
            const angle = (i / TICK_COUNT) * 360;
            const isMajor = i % 6 === 0;
            return (
              <line
                key={i}
                x1="66"
                y1={isMajor ? "4" : "6"}
                x2="66"
                y2="9.5"
                stroke={
                  isMajor ? "rgba(44,44,44,0.22)" : "rgba(44,44,44,0.09)"
                }
                strokeWidth={isMajor ? "1.2" : "0.9"}
                strokeLinecap="round"
                transform={`rotate(${angle} 66 66)`}
              />
            );
          })}

          <circle
            cx="66"
            cy="66"
            r={RING_RADIUS}
            fill="none"
            stroke="rgba(44, 44, 44, 0.08)"
            strokeWidth="2.5"
          />

          <circle
            cx="66"
            cy="66"
            r={RING_RADIUS}
            fill="none"
            stroke="url(#avatar-warmup-arc)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={RING_CIRCUMFERENCE}
            strokeDashoffset={dashOffset}
            className="transition-[stroke-dashoffset] duration-200 ease-out"
          />
        </svg>

        {/* Center editorial percentage & living 5-bar voice waveform */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <div className="flex items-baseline leading-none">
            <span className="text-[28px] sm:text-[32px] font-semibold tracking-tight text-black tabular-nums">
              {clamped}
            </span>
            <span className="ml-0.5 text-xs font-medium text-black/45">%</span>
          </div>

          <div
            aria-hidden="true"
            className="mt-2 flex h-4 items-center gap-[3px]"
          >
            {WAVE_BARS.map((bar, idx) => (
              <span
                key={idx}
                className="warmup-wave-bar w-[2.5px] rounded-full bg-gradient-to-t from-[#336277] to-[#67a4a1]"
                style={{
                  height: `${bar.height}px`,
                  animationDelay: bar.delay,
                  opacity: clamped >= 100 ? 0.35 : 0.85,
                }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Clean unboxed stage typography */}
      <div className="mt-3 flex flex-col items-center text-center">
        <p className="text-xs sm:text-[13px] font-medium tracking-tight text-black/80">
          {stageLabel}
        </p>
        <p
          className={`mt-1 text-[11px] text-black/45 transition-opacity duration-500 ${
            showColdStartHint && clamped < 100 ? "opacity-100" : "opacity-0"
          }`}
        >
          {labels.coldStartHint}
        </p>
      </div>
    </div>
  );
}
