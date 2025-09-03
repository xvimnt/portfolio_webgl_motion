"use client";

import React from "react";
import Image from "next/image";
import { Canvas, useFrame } from "@react-three/fiber";
import type { Mesh } from "three";
import { CheckCircle2, Globe2, Code2, Star } from "lucide-react";

type BentoGridsProps = {
  // 0 = hidden/off-screen, 1 = fully in place
  progress: number;
  // Notifies when the final CTA phase becomes visible/hidden
  onFinalFadeChange?: (visible: boolean) => void;
  // Optional external driver for the close progress (0..1). If provided, overrides internal close computation
  closeProgress?: number;
  // Notifies when the last card is visible and we are ready to start closing on further scroll
  onReadyToCloseChange?: (ready: boolean) => void;
};

const SOCIAL_MEDIA_ICON_SIZE = 56;

function RotatingShape() {
  const meshRef = React.useRef<Mesh>(null!);
  useFrame((state, delta) => {
    if (meshRef.current) {
      meshRef.current.rotation.x += delta * 0.5;
      meshRef.current.rotation.y += delta * 0.8;
    }
  });
  return (
    <mesh ref={meshRef} rotation={[0.6, 0.4, 0]}>
      <torusKnotGeometry args={[0.6, 0.22, 180, 32]} />
      <meshStandardMaterial color="#2c2c2c" metalness={0.2} roughness={0.4} />
    </mesh>
  );
}

export default function BentoGrids({ progress, onFinalFadeChange, closeProgress, onReadyToCloseChange }: BentoGridsProps) {
  // Allow p to exceed 1 so further scroll can drive the close animation
  const p = Math.max(0, progress);
  // Layout units placed around a centered photo
  // 0: Top-left small (LinkedIn)
  // 1: Top-right small (WhatsApp)
  // 2: Left middle (About)
  // 3: Right middle (Skills)
  // 4: Center (Photo)
  // 5: Bottom center (Contact)
  // 6: Top-left metric card
  // 7: Top-right metric card
  // 8: Bottom-left stat card
  // 9: Bottom-right stat card
  const totalUnits = 10; // keep spacing the same even after removing Contact
  const unitProgress = (index: number) => {
    const pr = p * totalUnits - index;
    return Math.max(0, Math.min(1, pr));
  };
  const fromLeftX = (pr: number) => (1 - pr) * -40; // vw
  const fromRightX = (pr: number) => (1 - pr) * 40; // vw
  const fromUpY = (pr: number) => (1 - pr) * -15; // vh
  const fromDownY = (pr: number) => (1 - pr) * 15; // vh
  // Blind effect helpers
  const blindY = (pr: number) => Math.max(0.001, pr); // kept if needed elsewhere
  const blindX = (pr: number) => Math.max(0.001, pr); // horizontal reveal
  // Center-out reveal without squish using CSS clip-path (inset left/right equally)
  const centerReveal = (pr: number) => {
    const pct = Math.max(0, Math.min(1, pr));
    const side = ((1 - pct) * 50).toFixed(2) + '%';
    return `inset(0 ${side} 0 ${side})`;
  };
  
  
  // Time-based stagger controller for the eight desktop units (consistent delay between entries)
  // Order mapping (0..7):
  // 0: Unit 2 (About)
  // 1: Desktop social card
  // 2: Unit 3 (Companies)
  // 3: Unit 4 (Center Photo)
  // 4: Extra top-right metric (Unit 7)
  // 5: Extra top-left metric (Unit 6)
  // 6: Bottom-left stat (Unit 8)
  // 7: Bottom-right stat (Unit 9)
  const seqCount = 8;
  const stepDelayMs = 2000; // 2s between entries
  const [visibleIndex, setVisibleIndex] = React.useState(-1);
  const targetIndex = React.useMemo(() => {
    // Map scroll progress to the target index bucket 0..7 (-1 means none)
    const t = Math.floor(p * seqCount) - 1;
    return Math.max(-1, Math.min(seqCount - 1, t));
  }, [p]);
  const steppingRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const visibleRef = React.useRef(visibleIndex);
  visibleRef.current = visibleIndex;
  React.useEffect(() => {
    if (steppingRef.current) {
      clearTimeout(steppingRef.current);
      steppingRef.current = null;
    }
    const cur = visibleRef.current;
    // If scrolling up (target decreased), jump instantly with no delay
    if (targetIndex <= cur) {
      setVisibleIndex(targetIndex);
      return;
    }
    // Scrolling down: step forward with delay
    const stepForward = () => {
      const curNow = visibleRef.current;
      if (curNow >= targetIndex) return; // reached
      setVisibleIndex(curNow + 1);
      steppingRef.current = setTimeout(stepForward, stepDelayMs);
    };
    stepForward();
    return () => {
      if (steppingRef.current) {
        clearTimeout(steppingRef.current);
        steppingRef.current = null;
      }
    };
  }, [targetIndex]);
  const unitStep = (orderIndex: number) => (orderIndex <= visibleIndex ? 1 : 0);
  // Scroll-driven close: only after the last card is visible AND some extra scroll has happened
  const lastRevealPRef = React.useRef<number | null>(null);
  // Capture the progress p when the last card becomes visible; reset if we scroll back up
  React.useEffect(() => {
    if (visibleIndex >= 7) {
      if (lastRevealPRef.current == null) lastRevealPRef.current = p;
    } else {
      lastRevealPRef.current = null;
    }
  }, [visibleIndex, p]);

  const canClose = lastRevealPRef.current != null;
  // Inform parent whether we are ready to close
  React.useEffect(() => {
    if (onReadyToCloseChange) onReadyToCloseChange(canClose);
  }, [canClose, onReadyToCloseChange]);
  // Require a small extra scroll delta after lastReveal to start closing
  const extraDelta = 0.02; // 2% of progress after the last card appears
  const effectiveCloseStart = canClose ? Math.max(0, (lastRevealPRef.current as number) + extraDelta) : Infinity;
  const closeSpan = 0.12; // spread the close over ~12% scroll for nicer control
  const internalCloseT = canClose ? Math.max(0, Math.min(1, (p - effectiveCloseStart) / closeSpan)) : 0; // 0..1
  const closeT = typeof closeProgress === 'number' ? Math.max(0, Math.min(1, closeProgress)) : internalCloseT;
  const closeFactor = 1 - closeT; // 1 -> open, 0 -> fully closed

  // Notify CTA visibility based on how far into close we are
  React.useEffect(() => {
    if (!onFinalFadeChange) return;
    const visible = canClose && closeT >= 0.4; // show CTA only after last card and 40% into close
    onFinalFadeChange(visible);
  }, [canClose, closeT, onFinalFadeChange]);
  
  // Typewriter effect for Unit 2 second line
  const typeWords = React.useMemo(
    () => ["Enterprise Apps", "Chatbots", "Web Designs", "AI Tools", "AI Flows", "Landing Pages"],
    []
  );
  const [twWord, setTwWord] = React.useState(0);
  const [twText, setTwText] = React.useState("");
  const [twDel, setTwDel] = React.useState(false);
  React.useEffect(() => {
    const current = typeWords[twWord];
    const typeSpeed = 80; // ms per char when typing
    const deleteSpeed = 40; // ms per char when deleting
    const holdTime = 1100; // pause when fully typed
    const gapTime = 250; // pause before typing next word
    let t: ReturnType<typeof setTimeout> | null = null;
    if (!twDel) {
      if (twText.length < current.length) {
        t = setTimeout(() => setTwText(current.slice(0, twText.length + 1)), typeSpeed);
      } else {
        t = setTimeout(() => setTwDel(true), holdTime);
      }
    } else {
      if (twText.length > 0) {
        t = setTimeout(() => setTwText(current.slice(0, twText.length - 1)), deleteSpeed);
      } else {
        t = setTimeout(() => {
          setTwDel(false);
          setTwWord((w) => (w + 1) % typeWords.length);
        }, gapTime);
      }
    }
    return () => {
      if (t) clearTimeout(t);
    };
  }, [twText, twDel, twWord, typeWords]);
  
  // Companies logos to display as bubbles (files live in `public/images/`)
  const companyLogos = [
    "/images/uclah.png",
    "/images/affiliated.png",
    "/images/ufinet.jpg",
    "/images/safedose.png",
    "/images/liftnet.jpeg",
    "/images/pavus.png",
    "/images/disatel.png",
    "/images/ecotermo.jpeg",
  ];

  // Social media icons to show inside the integrations card
  const socialLinks = [
    {
      href: "https://www.linkedin.com/in/xvimnt/",
      src: "/svgs/linkedin.svg",
      alt: "LinkedIn",
    },
    {
      href:
        "https://api.whatsapp.com/send?phone=50259541638&text=%F0%9F%98%8E%20lets%20build%20something%20great",
      src: "/svgs/whatsapp.svg",
      alt: "WhatsApp",
    },
    {
      href: "mailto:jvmonteros98@gmail.com?subject=Hello%20Xavi&body=Hey%20there!",
      src: "/svgs/gmail.svg",
      alt: "Gmail",
    },
    {
      href: "https://github.com/xvimnt",
      src: "/svgs/github.svg",
      alt: "GitHub",
    },
  ];

  return (
    <div
      className="pointer-events-none mt-36 absolute inset-0 z-40 flex items-center justify-center"
      aria-hidden={p < 0.01}
    >
      <div className="w-[90vw] max-w-7xl">
        {/* 4x4 responsive grid, center photo spans 2x2 in middle */}
        <div
          className="grid grid-cols-2 md:grid-cols-4 grid-rows-6 md:grid-rows-4 gap-4 md:gap-6 h-[85vh] md:h-[78vh] pointer-events-auto"
        >
          {/* Extra top-left metric (Unit 6) - desktop col1 row1, hidden on mobile (falls naturally later) */}
          <div
            className="hidden md:flex relative rounded-2xl backdrop-blur-xl bg-white/60 ring-1 ring-black/5 shadow-sm p-6 gap-4 flex-col justify-end will-change-transform transform-gpu"
            style={{
              gridColumn: '1 / span 1',
              gridRow: '3 / span 2',
              transform: 'none',
              clipPath: centerReveal(unitStep(5) * closeFactor),
              opacity: unitStep(5) * closeFactor,
              transition: 'clip-path 520ms cubic-bezier(0.22,1,0.36,1), opacity 520ms ease-out',
            }}
          >
            <div className="pointer-events-none absolute top-2 right-2 opacity-80">
              <Image src="/svgs/abstract-shape.svg" alt="" width={128} height={128} />
            </div>
            <div className="flex items-center gap-3">
              <CheckCircle2 className="h-8 w-8 text-black" />
              <div className="flex flex-col gap-0">
                <p className="text-2xl font-semibold text-black">20+</p>
                <p className="text-xs text-black/60">Successful projects</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Globe2 className="h-8 w-8 text-black" />
              <div className="flex flex-col gap-0">
                <div className="flex items-center gap-2">
                  <p className="text-2xl font-semibold text-black">5</p>
                </div>
                <p className="text-xs text-black/60">Countries</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Code2 className="h-8 w-8 text-black" />
              <div className="flex flex-col gap-0">
                <div className="flex items-center gap-2">
                  <p className="text-2xl font-semibold text-black">15+</p>
                </div>
                <p className="text-xs text-black/60">Different technologies</p>
              </div>
            </div>
          </div>
          {/* Single integrations-style social card - mobile (glass style) */}
          <div
            className="md:hidden rounded-2xl backdrop-blur-xl bg-white/60 ring-1 ring-black/5 shadow-sm p-5 will-change-transform transform-gpu h-full flex flex-col gap-3"
            style={{
              gridColumn: '1 / span 2',
              gridRow: '1 / span 1',
              transform: `translateY(${fromUpY(unitProgress(0.5))}vh)`,
              opacity: unitProgress(0.5),
              transition: 'transform 520ms cubic-bezier(0.22,1,0.36,1), opacity 520ms ease-out',
            }}
          >
            <div className="flex items-center gap-2 text-black/70 text-xs">
              <Star className="h-4 w-4 text-black/60" />
              <span className="text-black/70">Awesome integrations</span>
            </div>
            <h3 className="text-base font-semibold text-black">Works with your favorite tools</h3>
            <div className="mt-1 flex items-center gap-3">
              {[1,2,3].map((i) => (
                <div
                  aria-hidden
                  key={i}
                  className="shrink-0 rounded-xl backdrop-blur-md bg-white/60 ring-1 ring-black/5 shadow-sm p-2.5 opacity-40 pointer-events-none w-[48px] h-[48px]"
                />
              ))}
              {socialLinks.map(({ href, src, alt }) => (
                <a
                  key={href}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl backdrop-blur-md bg-white/60 ring-1 ring-black/5 shadow-sm p-2.5 hover:shadow-md transition-shadow"
                >
                  <Image src={src} alt={alt} width={28} height={28} className="opacity-90" />
                </a>
              ))}
              {[1,2,3].map((i) => (
                <div
                  aria-hidden
                  key={i}
                  className="shrink-0 rounded-xl backdrop-blur-md bg-white/60 ring-1 ring-black/5 shadow-sm p-2.5 opacity-40 pointer-events-none w-[48px] h-[48px]"
                />
              ))}
            </div>
          </div>

          {/* Single integrations-style social card - desktop (glass style) */}
          <div
            className="hidden md:flex rounded-2xl backdrop-blur-xl bg-white/60 ring-1 ring-black/5 shadow-sm p-6 flex-col justify-center gap-3 will-change-transform transform-gpu h-full"
            style={{
              gridColumn: '2 / span 2',
              gridRow: '1 / span 1',
              transform: 'none',
              clipPath: centerReveal(unitStep(1) * closeFactor),
              opacity: unitStep(1) * closeFactor,
              transition: 'clip-path 520ms cubic-bezier(0.22,1,0.36,1), opacity 520ms ease-out',
            }}
          >
            <h3 className="text-xl text-center font-semibold text-black">We have many ways to connect</h3>
            <div className="mt-1 flex items-center justify-center gap-4">
            {[1,2].map((i) => (
                <div
                  aria-hidden
                  key={i}
                  className="shrink-0 rounded-xl backdrop-blur-md bg-white/60 ring-1 ring-black/5 shadow-sm p-2.5 opacity-40 pointer-events-none w-[56px] h-[56px]"
                />
              ))}
              {socialLinks.map(({ href, src, alt }) => (
                <a
                  key={href}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 rounded-xl backdrop-blur-md bg-white/60 ring-1 ring-black/5 shadow-sm p-2.5 w-[56px] h-[56px] hover:shadow-md transition-shadow"
                >
                  <Image src={src} alt={alt} width={36} height={36} className="opacity-90" />
                </a>
              ))}
              {[1,2].map((i) => (
                <div
                  aria-hidden
                  key={i}
                  className="shrink-0 rounded-xl backdrop-blur-md bg-white/60 ring-1 ring-black/5 shadow-sm p-2.5 opacity-40 pointer-events-none w-[56px] h-[56px]"
                />
              ))}
            </div>
          </div>

          {/* Extra top-right metric (Unit 7) */}
          <div
            className="hidden md:flex rounded-2xl backdrop-blur-xl bg-white/60 ring-1 ring-black/5 shadow-sm flex-col justify-center text-center will-change-transform transform-gpu"
            style={{
              gridColumn: '4 / span 1',
              gridRow: '3 / span 1',
              transform: 'none',
              clipPath: centerReveal(unitStep(4) * closeFactor),
              opacity: unitStep(4) * closeFactor,
              transition: 'clip-path 520ms cubic-bezier(0.22,1,0.36,1), opacity 520ms ease-out',
            }}
          >
            <p className="text-[72px] font-semibold text-black -mt-4">6+</p>
            <p className="text-xs text-black/60 -mt-2">Years of professional experience</p>
          </div>

          {/* Unit 2: Left middle (About) */}
          <div
            className="relative rounded-2xl backdrop-blur-xl bg-white/60 ring-1 ring-black/5 shadow-sm p-5 md:p-6 will-change-transform transform-gpu overflow-hidden"
            style={{
              gridColumn: '1 / span 1',
              gridRow: '1 / span 2',
              transform: 'none',
              clipPath: centerReveal(unitStep(0) * closeFactor),
              opacity: unitStep(0) * closeFactor,
              transition: 'clip-path 600ms cubic-bezier(0.22,1,0.36,1), opacity 600ms ease-out',
            }}
          >
            <h3 className="text-black text-3xl font-semibold mb-8">
              I build
              <br />
              <span>{twText}</span>
            </h3>
            {/* Decorative waves at the bottom */}
            <img
              src="/svgs/waves-abstract.svg"
              alt=""
              aria-hidden
              className="pointer-events-none absolute inset-x-0 -bottom-60 -left-2 -rotate-15 w-full select-none opacity-80"
            />
          </div>

          {/* Unit 3: Companies */}
          <div
            className="rounded-2xl backdrop-blur-xl bg-white/60 ring-1 ring-black/5 shadow-sm p-5 md:p-6 will-change-transform transform-gpu flex flex-col items-center justify-center gap-4"
            style={{
              gridColumn: '4 / span 1',
              gridRow: '1 / span 2',
              transform: 'none',
              clipPath: centerReveal(unitStep(2) * closeFactor),
              opacity: unitStep(2) * closeFactor,
              transition: 'clip-path 620ms cubic-bezier(0.22,1,0.36,1), opacity 620ms ease-out',
            }}
          >
            <h3 className="text-black text-lg md:text-xl text-center font-semibold">Trusted By<br /> 15+ Companies</h3>
            <div className="w-full flex items-center justify-center">
              {companyLogos.slice(0, 5).map((src, i) => (
                <div
                  key={src}
                  className={`relative size-10 md:size-12 rounded-full bg-white ring-2 ring-white shadow-sm overflow-hidden hover:scale-[1.03] transition-transform ${i !== 0 ? '-ml-3' : ''}`}
                >
                  <Image src={src} alt="Company logo" fill sizes="48px" className="object-contain p-1" />
                </div>
              ))}
              <div className="relative size-10 md:size-12 rounded-full -ml-3 bg-[#336277] text-white ring-2 ring-white shadow-sm flex items-center justify-center text-xs md:text-sm font-semibold">
                10<span className="ml-0.5">+</span>
              </div>
            </div>
            <div className="flex items-center gap-2 text-black/70">
              <p className="text-xs md:text-sm">Collaborated with teams worldwide</p>
            </div>
          </div>

          {/* Unit 4: Center (Photo) - spans 2x2 in middle on md, square filling full height */}
          <div
            className="relative overflow-hidden rounded-2xl ring-1 ring-black/5 shadow-sm bg-white/60 backdrop-blur-xl flex items-center justify-center will-change-transform transform-gpu h-full w-full"
            style={{
              gridColumn: '2 / span 2',
              gridRow: '2 / span 2',
              transform: 'none',
              clipPath: centerReveal(unitStep(3) * closeFactor),
              opacity: unitStep(3) * closeFactor,
              transition: 'clip-path 640ms cubic-bezier(0.22,1,0.36,1), opacity 640ms ease-out',
            }}
          >
            <div className="relative h-full aspect-square">
              {/* Back plant (behind portrait) */}
              <div className="pointer-events-none absolute inset-x-50 -bottom-30 z-0 w-full flex justify-center">
                <img
                  src="/images/plant1.png"
                  alt=""
                  aria-hidden
                  className="w-[80%] max-w-[310px] md:max-w-[320px] opacity-90 select-none"
                />
              </div>

              {/* Portrait (middle layer) */}
              <div className="relative z-10 h-full">
                <Image
                  src="/photos/1.png"
                  alt="Center portrait"
                  fill
                  sizes="(max-width: 768px) 90vw, 40vw"
                  className="object-cover pointer-events-none"
                  priority
                />
              </div>

              {/* Front plant (in front of portrait) */}
              <div className="pointer-events-none absolute bottom-0 -inset-x-55 z-20">
                <img
                  src="/images/plant2.png"
                  alt=""
                  aria-hidden
                  className="w-24 md:w-28 lg:w-[220px] select-none"
                />
              </div>

              {/* Arrow overlay (highest layer) */}
              <div className="pointer-events-none absolute top-8 -left-20 z-30">
                <img
                  src="/svgs/arrow1.svg"
                  alt=""
                  aria-hidden
                  className="w-10 md:w-20 lg:w-60 opacity-90 select-none"
                />
              </div>

              {/* Glassmorphism stats pill (front-most) */}
              <div className="pointer-events-none absolute bottom-3 left-2 md:bottom-4 md:-left-12 z-40">
                <div className="rounded-2xl backdrop-blur-xl bg-white/25 ring-1 ring-white/20 shadow-[0_8px_24px_rgba(0,0,0,0.25)] px-2 py-1.5 md:px-3 md:py-2">
                  <div className="flex items-center gap-1.5 md:gap-2.5">
                    {/* Services block */}
                    <div className="min-w-[62px] md:min-w-[82px]">
                      <p className="text-[9px] md:text-[11px] text-black">Services</p>
                      <div className="mt-0.5 h-1.5 w-[48px] md:w-[64px] rounded-full bg-black/10 overflow-hidden">
                        <div className="h-full w-[72%] rounded-full bg-gradient-to-r from-green-400 to-green-500" />
                      </div>
                      <p className="mt-0.5 text-[9px] md:text-[11px] text-green-600 font-medium">+172 (+11%)</p>
                    </div>

                    {/* Return block */}
                    <div className="min-w-[62px] md:min-w-[82px]">
                      <p className="text-[9px] md:text-[11px] text-black">Return</p>
                      <div className="mt-0.5 h-1.5 w-[48px] md:w-[64px] rounded-full bg-black/10 overflow-hidden">
                        <div className="h-full w-[60%] rounded-full bg-gradient-to-r from-sky-400 to-blue-500" />
                      </div>
                      <p className="mt-0.5 text-[9px] md:text-[11px] text-sky-600 font-medium">+110 (+24%)</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Glassmorphism progress pill (top-right) */}
              <div className="pointer-events-none absolute top-3 left-2 md:top-5 md:-left-25 z-40">
                <div className="rounded-2xl backdrop-blur-xl bg-white/25 ring-1 ring-white/20 shadow-[0_8px_24px_rgba(0,0,0,0.25)] px-3 py-2 md:px-4 md:py-3">
                  <div className="flex items-center gap-3">
                    <div className="relative w-10 h-10 md:w-12 md:h-12">
                      {/* Background circle */}
                      <svg viewBox="0 0 36 36" className="w-full h-full rotate-[-90deg]">
                        <circle cx="18" cy="18" r="14" className="fill-none" stroke="rgba(255,255,255,0.25)" strokeWidth="4" />
                        {/* Progress ~75% */}
                        <circle
                          cx="18" cy="18" r="14" className="fill-none"
                          stroke="#facc15"
                          strokeWidth="4"
                          strokeLinecap="round"
                          strokeDasharray="87.96"
                          strokeDashoffset="22"
                        />
                      </svg>
                      <div className="absolute inset-0 rotate-0 flex items-center justify-center">
                        <span className="text-[10px] md:text-xs font-semibold text-yellow-600 select-none">+5</span>
                      </div>
                    </div>
                    <div className="leading-tight select-none">
                      <p className="text-[10px] md:text-xs text-black">Projects</p>
                      <p className="text-[10px] md:text-xs text-gray-400">this month</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Removed Contact row as requested */}

          {/* Bottom-left stat (Unit 8) */}
          <div
            className="hidden md:flex rounded-2xl backdrop-blur-xl bg-white/60 ring-1 ring-black/5 shadow-sm p-4 flex-row gap-4 items-center justify-center will-change-transform transform-gpu"
            style={{
              gridColumn: '2 / span 1',
              gridRow: '4 / span 1',
              transform: 'none',
              clipPath: centerReveal(unitStep(6) * closeFactor),
              opacity: unitStep(6) * closeFactor,
              transition: 'clip-path 560ms cubic-bezier(0.22,1,0.36,1), opacity 560ms ease-out',
            }}
          >
            <div className="flex flex-col gap-0">
              <p className="text-4xl font-semibold text-black">C2</p>
              <p className="text-xs text-black/60">Spanish</p>
            </div>
            <p>•</p>
            <div className="flex flex-col gap-0">
              <p className="text-4xl font-semibold text-black">C1</p>
              <p className="text-xs text-black/60">English</p>
            </div>
            <p>•</p>
            <div className="flex flex-col gap-0">
              <p className="text-4xl font-semibold text-black">B2</p>
              <p className="text-xs text-black/60">French</p>
            </div>
          </div>

          {/* Bottom-right stat (Unit 9) */}
          <div
            className="hidden md:flex rounded-2xl backdrop-blur-xl bg-white/60 ring-1 ring-black/5 shadow-sm flex-col justify-center will-change-transform transform-gpu"
            style={{
              gridColumn: '3 / span 2',
              gridRow: '4 / span 1',
              transform: 'none',
              clipPath: centerReveal(unitStep(7) * closeFactor),
              opacity: unitStep(7) * closeFactor,
              transition: 'clip-path 560ms cubic-bezier(0.22,1,0.36,1), opacity 560ms ease-out',
            }}
          >
            <div className="flex items-center gap-0 w-full ml-7">
              <p className="text-2xl font-semibold text-black flex-1">
                Building the future with the latest AI tools and design trends.
              </p>
              <div className="relative w-40 h-28 md:w-48 md:h-32 shrink-0 overflow-hidden rounded-xl">
                <Canvas camera={{ position: [2.2, 1.8, 2.6], fov: 50 }} gl={{ alpha: true }} style={{ background: 'transparent' }}>
                  <ambientLight intensity={0.6} />
                  <directionalLight position={[2, 3, 4]} intensity={1} />
                  <RotatingShape />
                </Canvas>
              </div>
            </div>
          </div>
        </div>

        {/* CTA overlay moved to CTAText component */}
      </div>
    </div>
  );
}
