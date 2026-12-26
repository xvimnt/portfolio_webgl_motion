"use client";

import { memo, useEffect, useRef, useCallback, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Mail, ArrowRight, Music as MusicIcon } from "lucide-react";
import { useBackgroundAudio } from "@/hooks/useBackgroundAudio";
import { useSiteLanguage } from "@/lib/i18n";

function Header() {
  const { lang, setLang, t } = useSiteLanguage();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);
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

  // Background audio logic via hook
  const { enabled, toggle } = useBackgroundAudio(() => {
    // Click should always play regardless of bg music state
    const el = clickRef.current;
    if (!el) return;
    try {
      el.currentTime = 0;
      void el.play();
    } catch {}
  });

  const playClick = useCallback(() => {
    // Click should always play regardless of bg music state
    const el = clickRef.current;
    if (!el) return;
    try {
      el.currentTime = 0;
      void el.play();
    } catch {}
  }, []);

  const playHover = useCallback(() => {
    if (!enabled) return; // gate SFX behind bg music playing
    const el = hoverRef.current;
    if (!el) return;
    try {
      el.currentTime = 0;
      void el.play();
    } catch {}
  }, [enabled]);

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  const menuItems = [
    { label: t.header.nav.home, href: "/", external: false },
    { label: t.header.nav.projects, href: "#projects", external: false },
    { label: t.header.nav.about, href: "https://www.linkedin.com/in/xvimnt/", external: true },
    { label: t.header.nav.contact, href: "#contact", external: false },
  ];

  return (
    <header className="sticky top-2 sm:top-6 md:top-8 z-50 w-full bg-transparent">
      <div className="mx-auto w-[92vw] sm:w-[90vw] max-w-7xl p-2 sm:p-4 md:p-6 flex items-center justify-between gap-2 sm:gap-4 md:gap-6 rounded-2xl backdrop-blur-md bg-[#0b101c]/82 ring-1 ring-[#94a3c2]/15 shadow-[0_12px_40px_rgba(0,0,0,0.45)]">
        {/* Left: signature + description */}
        <div className="flex items-center gap-2 min-w-0">
          <Link href="/" className="font-semibold tracking-tight flex items-center shrink-0">
            <Image src="/svgs/signature.svg" alt="Signature" width={200} height={60} className="h-10 sm:h-14 md:h-20 w-auto brightness-0 invert opacity-92" />
            <span className="sr-only">{t.header.home}</span>
          </Link>
        </div>

        {/* Right: actions */}
        <div
          ref={menuContainerRef}
          className="relative ml-auto flex items-center gap-1.5 sm:gap-3"
        >
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Audio button (inline UI, hook-powered) */}
            <Button
              size="lg"
              data-sound-toggle="true"
              onClick={toggle}
              onMouseEnter={playHover}
              aria-pressed={enabled}
              aria-label={enabled ? t.header.muteSound : t.header.enableSound}
              className="group rounded-full px-3 sm:px-5 md:px-6 transition-colors bg-[#121a2b]/88 text-[#f2f0ec] ring-1 ring-[#94a3c2]/20 hover:bg-[#9ab0d4] hover:text-[#060911]"
            >
              <span className="inline-flex overflow-hidden w-0 group-hover:w-5 group-hover:text-[#060911] transition-all duration-200 ease-out">
                <MusicIcon className="size-4 sm:size-5" />
              </span>
              <span className="ml-0 group-hover:ml-2 sm:group-hover:ml-3 group-hover:text-[#060911] transition-all duration-200 ease-out inline-flex items-center">
                {enabled ? (
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    className="size-4 sm:size-5"
                    aria-hidden="true"
                  >
                    <defs>
                      <clipPath id="header-sound-wave-clip">
                        <rect x="2" y="0" width="20" height="24" />
                      </clipPath>
                    </defs>
                    <g clipPath="url(#header-sound-wave-clip)">
                      <path
                        d="M 0 12 Q 3 2 6 12 T 12 12 T 18 12 T 24 12 T 30 12 T 36 12"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <animateTransform
                          attributeName="transform"
                          type="translate"
                          from="0 0"
                          to="-12 0"
                          dur="0.85s"
                          repeatCount="indefinite"
                        />
                      </path>
                    </g>
                  </svg>
                ) : (
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    className="size-4 sm:size-5"
                    aria-hidden="true"
                  >
                    <line
                      x1="3"
                      y1="12"
                      x2="21"
                      y2="12"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                )}
                <span className="sr-only">
                  {enabled ? t.header.soundOn : t.header.soundOff}
                </span>
              </span>
            </Button>
            {/* Mail button */}
            <Link
              href="mailto:jvmonteros98@gmail.com?subject=Hello%20Xavi&body=Hey%20there!"
              aria-label={t.header.letsTalk}
            >
              <Button
                size="lg"
                onClick={playClick}
                onMouseEnter={playHover}
                className="group relative overflow-visible rounded-full px-3 sm:px-5 md:px-6 transition-colors bg-[#121a2b]/88 text-[#f2f0ec] ring-1 ring-[#94a3c2]/20 hover:bg-[#9ab0d4] hover:text-[#060911]"
              >
                {/* Left arrow appears from outside-left on hover */}
                <span className="pointer-events-none absolute left-3 sm:left-4 text-[#f2f0ec] group-hover:text-[#060911] -translate-x-3 opacity-0 group-hover:translate-x-2 group-hover:opacity-100 transition-all duration-300 ease-out hidden sm:inline-block">
                  <ArrowRight className="size-4 sm:size-5" />
                </span>
                {/* Text shifts right on hover */}
                <span className="hidden sm:inline-block group-hover:text-[#060911] transform transition-all duration-300 ease-out group-hover:translate-x-9">
                  {t.header.letsTalk}
                </span>
                {/* Mail icon slides out to the right on hover */}
                <span className="sm:ml-2 inline-flex w-5 justify-center text-[#f2f0ec] group-hover:text-[#060911] transform transition-transform duration-300 ease-out group-hover:translate-x-0 sm:group-hover:translate-x-12">
                  <Mail className="size-4 sm:size-5" />
                </span>
              </Button>
            </Link>
            {/* Menu / Close button */}
            <Button
              size="lg"
              onClick={() => {
                playClick();
                setMenuOpen((prev) => !prev);
              }}
              onMouseEnter={playHover}
              aria-expanded={menuOpen}
              aria-controls="header-nav-menu"
              aria-label={menuOpen ? t.header.closeMenu : t.header.openMenu}
              className="group rounded-full px-3 sm:px-5 md:px-6 transition-colors bg-[#121a2b]/88 text-[#f2f0ec] ring-1 ring-[#94a3c2]/20 hover:bg-[#9ab0d4] hover:text-[#060911]"
            >
              <span className="flex items-center">
                <span className="group-hover:text-[#060911] transition-colors duration-200">
                  {menuOpen ? t.header.close : t.header.menu}
                </span>
                {menuOpen ? (
                  <span
                    className="inline-flex flex-col items-center justify-center gap-1 w-3.5 h-3.5 sm:w-4 sm:h-4 ml-1.5 sm:ml-2 text-[#f2f0ec] group-hover:text-[#060911] transition-colors duration-200"
                    aria-hidden="true"
                  >
                    <span className="size-1 rounded-full bg-current" />
                    <span className="size-1 rounded-full bg-current" />
                  </span>
                ) : (
                  <span
                    className="relative inline-flex w-3.5 h-3.5 sm:w-4 sm:h-4 ml-1.5 sm:ml-2 text-[#f2f0ec] group-hover:text-[#060911] transition-colors duration-200"
                    aria-hidden="true"
                  >
                    <span className="absolute inset-x-0 top-1/2 -translate-y-[8px] transition-transform duration-250 ease-out group-hover:-translate-y-[4px] group-hover:delay-50">
                      <span className="block h-[2px] w-full bg-current rounded opacity-0 transition-opacity duration-150 ease-out group-hover:opacity-100" />
                    </span>
                    <span className="absolute inset-x-0 top-1/2 h-[2px] bg-current rounded" />
                    <span className="absolute inset-x-0 top-1/2 translate-y-[8px] transition-transform duration-250 ease-out group-hover:translate-y-[4px] group-hover:delay-100">
                      <span className="block h-[2px] w-full bg-current rounded opacity-0 transition-opacity duration-150 ease-out group-hover:opacity-100" />
                    </span>
                  </span>
                )}
              </span>
            </Button>
          </div>

          {/* Floating dropdown navigation card */}
          <nav
            id="header-nav-menu"
            aria-label="Primary navigation"
            aria-hidden={!menuOpen}
            className={`absolute right-0 top-full mt-5 sm:mt-7 z-50 w-[260px] sm:w-[320px] max-w-[calc(100vw-2rem)] origin-top-right rounded-2xl bg-[#0c1220]/96 backdrop-blur-md p-7 sm:p-8 shadow-[0_24px_60px_rgba(0,0,0,0.58)] ring-1 ring-[#94a3c2]/18 transition-all duration-200 ease-out ${
              menuOpen
                ? "opacity-100 scale-100 translate-y-0 pointer-events-auto"
                : "opacity-0 scale-95 -translate-y-2 pointer-events-none"
            }`}
          >
            <ul className="flex flex-col gap-5 sm:gap-6">
              {menuItems.map((item) => (
                <li key={item.label}>
                  {item.external ? (
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noreferrer"
                      tabIndex={menuOpen ? 0 : -1}
                      onMouseEnter={playHover}
                      onClick={() => {
                        playClick();
                        setMenuOpen(false);
                      }}
                      className="group flex items-center justify-between text-xl sm:text-2xl font-serif font-normal tracking-tight text-[#f2f0ec] transition-transform duration-200 hover:translate-x-1.5 hover:text-[#9ab0d4]"
                    >
                      <span>{item.label}</span>
                      <ArrowRight className="size-4 text-[#8a9bb8] opacity-0 -translate-x-2 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-0 group-hover:text-[#9ab0d4]" />
                    </a>
                  ) : (
                    <Link
                      href={item.href}
                      tabIndex={menuOpen ? 0 : -1}
                      onMouseEnter={playHover}
                      onClick={(e) => {
                        playClick();
                        setMenuOpen(false);
                        if (item.href === "#projects") {
                          e.preventDefault();
                          window.dispatchEvent(new CustomEvent("story-jump", { detail: { progress: 0.34 } }));
                        } else if (item.href === "#contact") {
                          e.preventDefault();
                          window.dispatchEvent(new CustomEvent("story-jump", { detail: { progress: 0.96 } }));
                        } else if (item.href === "/") {
                          e.preventDefault();
                          window.dispatchEvent(new CustomEvent("story-jump", { detail: { progress: 0 } }));
                        }
                      }}
                      className="group flex items-center justify-between text-xl sm:text-2xl font-serif font-normal tracking-tight text-[#f2f0ec] transition-transform duration-200 hover:translate-x-1.5 hover:text-[#9ab0d4]"
                    >
                      <span>{item.label}</span>
                      <ArrowRight className="size-4 text-[#8a9bb8] opacity-0 -translate-x-2 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-0 group-hover:text-[#9ab0d4]" />
                    </Link>
                  )}
                </li>
              ))}
            </ul>

            <div className="mt-6 pt-5 border-t border-[#94a3c2]/15 flex items-center justify-between">
              <span className="text-[11px] font-medium uppercase tracking-wider text-[#8a9bb8]">
                {lang === "fr" ? "Langue" : lang === "es" ? "Idioma" : "Language"}
              </span>
              <div
                role="group"
                aria-label="Language switcher"
                className="flex items-center rounded-full bg-[#060911]/80 ring-1 ring-[#94a3c2]/18 p-0.5 text-[11px] font-semibold"
              >
                {(["fr", "en", "es"] as const).map((code) => (
                  <button
                    key={code}
                    type="button"
                    tabIndex={menuOpen ? 0 : -1}
                    onClick={() => {
                      playClick();
                      setLang(code);
                    }}
                    aria-pressed={lang === code}
                    className={`px-2.5 py-1 rounded-full transition-colors cursor-pointer ${
                      lang === code
                        ? "bg-[#9ab0d4] text-[#060911]"
                        : "text-[#b2bac9] hover:text-[#f2f0ec]"
                    }`}
                  >
                    {code.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
          </nav>
        </div>
      </div>
    </header>
  );
}

export default memo(Header);

