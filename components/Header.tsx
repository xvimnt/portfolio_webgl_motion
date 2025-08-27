"use client";

import { useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Mail, ArrowRight } from "lucide-react";
import BackgroundAudio from "@/components/BackgroundAudio";

export default function Header() {
  // Simple click SFX for header button interactions
  const clickRef = useRef<HTMLAudioElement | null>(null);
  // Hover SFX for all header buttons
  const hoverRef = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    const el = new Audio("/sounds/digital-click.mp3");
    el.preload = "auto";
    el.volume = 0.5;
    clickRef.current = el;
    return () => {
      el.pause();
      clickRef.current = null;
    };
  }, []);

  useEffect(() => {
    const el = new Audio("/sounds/hover.mp3");
    el.preload = "auto";
    el.volume = 0.4;
    hoverRef.current = el;
    return () => {
      el.pause();
      hoverRef.current = null;
    };
  }, []);

  const playClick = useCallback(() => {
    const el = clickRef.current;
    if (!el) return;
    try {
      el.currentTime = 0;
      void el.play();
    } catch {}
  }, []);

  const playHover = useCallback(() => {
    const el = hoverRef.current;
    if (!el) return;
    try {
      el.currentTime = 0;
      void el.play();
    } catch {}
  }, []);

  return (
    <header className="sticky top-8 z-50 w-full bg-transparent">
      <div className="mx-auto w-[90vw] max-w-7xl p-2 sm:p-6 flex items-center justify-between gap-6 rounded-2xl backdrop-blur-xl bg-white/60 ring-1 ring-black/5 shadow-sm">
        {/* Left: signature + description */}
        <div className="flex items-center gap-3 min-w-0">
          <Link href="/" className="font-semibold tracking-tight flex items-center shrink-0">
            <Image src="/svgs/signature.svg" alt="Signature" width={200} height={60} className="h-20 w-auto" />
            <span className="sr-only">Home</span>
          </Link>
        </div>

        {/* Right: actions */}
        <div className="ml-auto flex items-center gap-3">
          <div className="flex items-center gap-2">
            {/* Audio button */}
            <BackgroundAudio clickSfx={playClick} />
            {/* Mail button */}
            <Link href="mailto:hello@example.com" aria-label="Let's talk">
              <Button
                size="lg"
                onClick={playClick}
                onMouseEnter={playHover}
                className="group relative overflow-visible rounded-full px-6 transition-colors bg-white text-black hover:bg-black"
              >
                {/* Left arrow appears from outside-left on hover */}
                <span className="pointer-events-none absolute left-4 text-black group-hover:text-white -translate-x-3 opacity-0 group-hover:translate-x-2 group-hover:opacity-100 transition-all duration-300 ease-out">
                  <ArrowRight className="size-5" />
                </span>
                {/* Text shifts right on hover */}
                <span className="group-hover:text-white transform transition-all duration-300 ease-out group-hover:translate-x-9">Let&apos;s Talk</span>
                {/* Mail icon slides out to the right on hover */}
                <span className="ml-2 inline-flex w-5 justify-center text-black group-hover:text-white transform transition-transform duration-300 ease-out group-hover:translate-x-12">
                  <Mail className="size-5" />
                </span>
              </Button>
            </Link>
            {/* Menu button */}
            <Button
                size="lg"
                onClick={playClick}
                onMouseEnter={playHover}
                  className="group rounded-full px-6 transition-colors bg-white text-black hover:bg-black"
              >
                <span className="flex items-center">
                  <span className="group-hover:text-white transition-colors duration-200">Menu</span>
                  {/* Custom icon: one center line by default; on hover, two lines appear from the top and settle to top/bottom. Final state aligned (-4, 0, +4). */}
                  <span className="relative inline-flex w-4 h-4 ml-2 text-black group-hover:text-white transition-colors duration-200">
                    {/* New top line: appears from above and settles at -4px */}
                    <span className="absolute inset-x-0 top-1/2 -translate-y-[8px] transition-transform duration-250 ease-out group-hover:-translate-y-[4px] group-hover:delay-50">
                      <span className="block h-[2px] w-full bg-current rounded opacity-0 transition-opacity duration-150 ease-out group-hover:opacity-100" />
                    </span>
                    {/* Middle line: only visible line by default, remains centered */}
                    <span className="absolute inset-x-0 top-1/2 h-[2px] bg-current rounded" />
                    {/* New bottom line: appears from below, then settles at +4px (no crossing with middle) */}
                    <span className="absolute inset-x-0 top-1/2 translate-y-[8px] transition-transform duration-250 ease-out group-hover:translate-y-[4px] group-hover:delay-100">
                      <span className="block h-[2px] w-full bg-current rounded opacity-0 transition-opacity duration-150 ease-out group-hover:opacity-100" />
                    </span>
                  </span>
                </span>
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
}

