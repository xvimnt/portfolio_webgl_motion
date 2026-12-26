"use client";

import React from "react";
import Image from "next/image";
import TalkingAvatar from "./TalkingAvatar";
import { Canvas, useFrame } from "@react-three/fiber";
import type { Mesh } from "three";
import {
  Activity,
  Calendar,
  Send,
  Globe2,
} from "lucide-react";
import { useSiteLanguage } from "@/lib/i18n";

function RotatingShape() {
  const meshRef = React.useRef<Mesh>(null!);
  useFrame((_, delta) => {
    if (meshRef.current) {
      const dt = Math.min(delta, 0.05);
      meshRef.current.rotation.x += dt * 0.5;
      meshRef.current.rotation.y += dt * 0.8;
    }
  });
  return (
    <mesh ref={meshRef} rotation={[0.6, 0.4, 0]}>
      <torusKnotGeometry args={[0.6, 0.22, 72, 16]} />
      <meshStandardMaterial color="#9ab0d4" metalness={0.68} roughness={0.24} />
    </mesh>
  );
}

function RotatingShapeCanvas() {
  const hostRef = React.useRef<HTMLDivElement>(null);
  const [inView, setInView] = React.useState(true);
  const [tabVisible, setTabVisible] = React.useState(true);

  React.useEffect(() => {
    const onVisibility = () => setTabVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVisibility);

    let observer: IntersectionObserver | null = null;
    if (hostRef.current && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries[0]) setInView(entries[0].isIntersecting);
        },
        { threshold: 0.05 }
      );
      observer.observe(hostRef.current);
    }
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      observer?.disconnect();
    };
  }, []);

  return (
    <div
      ref={hostRef}
      className="relative w-24 h-20 sm:w-32 sm:h-24 lg:w-36 lg:h-24 xl:w-32 xl:h-24 shrink-0 overflow-hidden rounded-xl"
    >
      <Canvas
        frameloop={inView && tabVisible ? "always" : "never"}
        dpr={[1, 1.5]}
        camera={{ position: [2.2, 1.8, 2.6], fov: 50 }}
        gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
        style={{ background: "transparent" }}
      >
        <ambientLight intensity={0.75} color="#c5d4ed" />
        <directionalLight position={[2, 3, 4]} intensity={1.55} color="#e8eefc" />
        <directionalLight position={[-2, -2, -2]} intensity={0.85} color="#7f96bd" />
        <RotatingShape />
      </Canvas>
    </div>
  );
}

function cardExitStyle(progress: number, start: number, end: number): React.CSSProperties {
  if (progress <= 0) return {};
  const t = Math.max(0, Math.min(1, (progress - start) / (end - start)));
  const eased = t * t * (3 - 2 * t);
  return {
    opacity: 1 - eased,
    transform: `translate3d(0, ${-eased * 44}px, 0) scale(${1 - eased * 0.06})`,
    pointerEvents: eased > 0.5 ? "none" : undefined,
    willChange: "transform, opacity",
  };
}

function BentoGrids({ scrollProgress = 0 }: { scrollProgress?: number } = {}) {
  const { lang, t } = useSiteLanguage();

  // Typewriter effect
  const typeWords = t.bento.typeWords;
  const [twWord, setTwWord] = React.useState(0);
  const [twText, setTwText] = React.useState("");
  const [twDel, setTwDel] = React.useState(false);

  React.useEffect(() => {
    setTwWord(0);
    setTwText("");
    setTwDel(false);
  }, [lang]);

  React.useEffect(() => {
    const current = typeWords[twWord] || typeWords[0];
    const typeSpeed = 80;
    const deleteSpeed = 40;
    const holdTime = 1100;
    const gapTime = 250;
    let timer: ReturnType<typeof setTimeout> | null = null;
    if (!twDel) {
      if (twText.length < current.length) {
        timer = setTimeout(() => setTwText(current.slice(0, twText.length + 1)), typeSpeed);
      } else {
        timer = setTimeout(() => setTwDel(true), holdTime);
      }
    } else {
      if (twText.length > 0) {
        timer = setTimeout(() => setTwText(current.slice(0, twText.length - 1)), deleteSpeed);
      } else {
        timer = setTimeout(() => {
          setTwDel(false);
          setTwWord((w) => (w + 1) % typeWords.length);
        }, gapTime);
      }
    }
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [twText, twDel, twWord, typeWords]);

  const calendlyUrl =
    process.env.NEXT_PUBLIC_CALENDLY_URL?.trim() ||
    "https://calendly.com/xvimnt/experiment6";

  const companyLogos = [
    "/images/uclah.png",
    "/images/affiliated.png",
    "/images/ufinet.jpg",
    "/images/safedose.png",
  ];

  const socialLinks = [
    {
      href: "https://www.linkedin.com/in/xvimnt/",
      src: "/svgs/linkedin.svg",
      alt: "LinkedIn",
    },
    {
      href: "https://api.whatsapp.com/send?phone=50259541638&text=%F0%9F%98%8E%20lets%20build%20something%20great",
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
    <div className="w-[92vw] sm:w-[90vw] max-w-7xl mx-auto pb-6 xl:pb-0">
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 xl:grid-rows-[repeat(4,minmax(150px,1fr))] gap-4 lg:gap-5 2xl:gap-6">
        {/* Card 1: About ("I build...") */}
        <div
          style={cardExitStyle(scrollProgress, 0.16, 0.28)}
          className="relative rounded-2xl backdrop-blur-xl bg-[#0d1320]/66 ring-1 ring-[#94a3c2]/18 shadow-[0_12px_32px_rgba(0,0,0,0.36)] p-5 lg:p-6 overflow-hidden flex flex-col justify-between min-h-[150px] md:min-h-[180px] xl:min-h-0 md:order-1 xl:order-none xl:col-start-1 xl:col-span-1 xl:row-start-1 xl:row-span-2 min-w-0"
        >
          <h3 className="relative z-10 text-[#f2f0ec] font-serif text-2xl sm:text-3xl 2xl:text-[32px] font-normal tracking-[-0.015em] leading-tight">
            {t.bento.iBuild}
            <br />
            <span className="text-xl sm:text-2xl 2xl:text-[26px] font-normal text-[#8a9bb8]">{twText}&nbsp;</span>
          </h3>
          <img
            src="/svgs/waves-abstract.svg"
            alt=""
            aria-hidden
            className="pointer-events-none absolute right-0 -bottom-14 md:-bottom-20 xl:-bottom-44 2xl:-bottom-56 xl:inset-x-0 xl:-left-2 -rotate-15 w-2/3 sm:w-1/2 md:w-3/4 xl:w-full select-none invert opacity-12 xl:opacity-20 z-0"
          />
        </div>

        {/* Card 2: Social ("We have many ways to connect") + Calendly */}
        <div
          style={cardExitStyle(scrollProgress, 0.10, 0.22)}
          className="rounded-2xl backdrop-blur-xl bg-[#0d1320]/66 ring-1 ring-[#94a3c2]/18 shadow-[0_12px_32px_rgba(0,0,0,0.36)] p-4 sm:p-5 xl:p-4 2xl:p-5 flex flex-col justify-center items-center gap-2.5 2xl:gap-3 overflow-hidden md:order-4 md:col-span-2 xl:order-none xl:col-start-2 xl:col-span-2 xl:row-start-1 xl:row-span-1 min-w-0"
        >
          <h3 className="text-base sm:text-lg 2xl:text-xl text-center font-serif font-normal text-[#f2f0ec] leading-snug">
            {t.bento.connectTitle}
          </h3>
          <div className="flex items-center justify-center gap-2.5 sm:gap-3.5 2xl:gap-4 w-full">
            <div
              aria-hidden
              className="hidden 2xl:block shrink-0 rounded-xl bg-[#121a2b]/55 ring-1 ring-[#94a3c2]/12 opacity-40 pointer-events-none size-12 2xl:size-[52px]"
            />
            <div
              aria-hidden
              className="hidden md:block shrink-0 rounded-xl bg-[#121a2b]/55 ring-1 ring-[#94a3c2]/12 opacity-40 pointer-events-none size-11 lg:size-12 2xl:size-[52px]"
            />
            {socialLinks.map(({ href, src, alt }) => (
              <a
                key={href}
                href={href}
                target="_blank"
                rel="noreferrer"
                aria-label={alt}
                title={alt}
                className="shrink-0 rounded-xl bg-[#121a2b]/88 ring-1 ring-[#94a3c2]/18 shadow-sm p-2 sm:p-2.5 size-11 lg:size-12 2xl:size-[52px] flex items-center justify-center hover:bg-[#19243b] hover:ring-[#9ab0d4]/50 transition-all active:scale-95"
              >
                <Image
                  src={src}
                  alt={alt}
                  width={32}
                  height={32}
                  className={`opacity-92 size-6 sm:size-7 2xl:size-8 ${alt === "GitHub" ? "invert" : ""}`}
                />
              </a>
            ))}
            <a
              href={calendlyUrl}
              target="_blank"
              rel="noreferrer"
              aria-label="Calendly"
              title="Calendly — Book a call"
              className="shrink-0 rounded-xl bg-[#121a2b]/88 ring-1 ring-[#94a3c2]/18 shadow-sm p-2 sm:p-2.5 size-11 lg:size-12 2xl:size-[52px] flex items-center justify-center hover:bg-[#19243b] hover:ring-[#9ab0d4]/50 transition-all active:scale-95 text-[#9ab0d4]"
            >
              <Calendar className="size-6 sm:size-7 2xl:size-8" />
            </a>
            <div
              aria-hidden
              className="hidden md:block shrink-0 rounded-xl bg-[#121a2b]/55 ring-1 ring-[#94a3c2]/12 opacity-40 pointer-events-none size-11 lg:size-12 2xl:size-[52px]"
            />
            <div
              aria-hidden
              className="hidden 2xl:block shrink-0 rounded-xl bg-[#121a2b]/55 ring-1 ring-[#94a3c2]/12 opacity-40 pointer-events-none size-12 2xl:size-[52px]"
            />
          </div>
        </div>

        {/* Card 3: Production Companies */}
        <div
          style={cardExitStyle(scrollProgress, 0.04, 0.16)}
          className="rounded-2xl backdrop-blur-xl bg-[#0d1320]/68 ring-1 ring-[#94a3c2]/18 shadow-[0_12px_32px_rgba(0,0,0,0.36)] p-5 lg:p-6 flex flex-col items-center justify-center gap-3 overflow-hidden md:order-2 xl:order-none xl:col-start-4 xl:col-span-1 xl:row-start-1 xl:row-span-2 min-w-0"
        >
          <h2 className="text-[#f2f0ec] font-serif text-lg sm:text-xl text-center font-normal leading-snug">
            {t.bento.trustedBy}
            <br />
            <span className="text-[#8a9bb8]">{t.bento.companiesCount}</span>
          </h2>
          <div className="w-full flex items-center justify-center">
            {companyLogos.map((src, i) => (
              <div
                key={src}
                className={`relative size-10 sm:size-11 rounded-full bg-[#f2f0ec] ring-2 ring-[#0d1320] shadow-sm overflow-hidden hover:scale-[1.03] transition-transform shrink-0 ${i !== 0 ? "-ml-2.5" : ""}`}
              >
                <Image src={src} alt="Company logo" fill sizes="48px" className="object-contain p-1" />
              </div>
            ))}
          </div>
          <p className="text-xs text-[#8a9bb8] text-center leading-snug">
            {t.bento.trustedSubtitle}
          </p>
        </div>

        {/* Card 4: Center 3D Talking Avatar */}
        <div
          style={cardExitStyle(scrollProgress, 0.44, 0.58)}
          className="relative overflow-hidden rounded-2xl backdrop-blur-xl ring-1 ring-[#94a3c2]/20 shadow-[0_18px_48px_rgba(0,0,0,0.48)] bg-[radial-gradient(ellipse_at_50%_30%,rgba(154,176,212,0.16)_0%,rgba(17,26,46,0.68)_52%,rgba(6,9,17,0.82)_100%)] flex items-center justify-center h-[340px] sm:h-[360px] md:h-[380px] lg:h-[420px] xl:h-full w-full order-first md:order-3 md:col-span-2 xl:order-none xl:col-start-2 xl:col-span-2 xl:row-start-2 xl:row-span-2 min-w-0"
        >
          {/* 3D Talking Avatar (minimal hero view: no input/listen controls) */}
          <div className="relative z-10 h-full w-full">
            <TalkingAvatar minimal />
          </div>

          {/* Foreground corner plants */}
          <div className="pointer-events-none absolute -bottom-4 sm:-bottom-5 lg:-bottom-6 left-0 z-20 leading-none">
            <img
              src="/images/plant2.png"
              alt=""
              aria-hidden
              decoding="async"
              className="block w-28 sm:w-36 lg:w-44 2xl:w-52 select-none"
            />
          </div>
          <div className="pointer-events-none absolute -bottom-4 sm:-bottom-6 lg:-bottom-8 right-0 z-20 leading-none">
            <img
              src="/images/plant1.png"
              alt=""
              aria-hidden
              decoding="async"
              className="block w-32 sm:w-40 lg:w-52 2xl:w-60 select-none"
            />
          </div>

          {/* Decorative arrow */}
          <div className="pointer-events-none absolute top-16 left-6 sm:top-20 sm:left-10 md:top-20 md:left-16 lg:top-24 lg:left-20 xl:top-20 xl:left-12 2xl:top-20 2xl:left-14 z-30">
            <img
              src="/svgs/arrow1.svg"
              alt=""
              aria-hidden
              className="w-24 sm:w-32 md:w-40 lg:w-44 xl:w-36 2xl:w-44 opacity-90 select-none"
            />
          </div>

          {/* Floating Services / Return card */}
          <div className="pointer-events-none absolute bottom-3 left-3 sm:bottom-4 sm:left-4 z-40">
            <div className="rounded-xl sm:rounded-2xl bg-[#0b101c]/88 ring-1 ring-[#94a3c2]/20 shadow-[0_8px_24px_rgba(0,0,0,0.45)] px-2.5 py-1.5 sm:px-3 sm:py-2">
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="min-w-[60px] sm:min-w-[78px]">
                  <p className="text-[9px] sm:text-[11px] text-[#f2f0ec] font-medium">{t.bento.services}</p>
                  <div className="mt-0.5 h-1 sm:h-1.5 w-[48px] sm:w-[62px] rounded-full bg-[#94a3c2]/18 overflow-hidden">
                    <div className="h-full w-[72%] rounded-full bg-gradient-to-r from-[#7f96bd] to-[#c5d4ed]" />
                  </div>
                  <p className="mt-0.5 text-[9px] sm:text-[11px] text-[#c5d4ed] font-semibold">+172 (+11%)</p>
                </div>

                <div className="min-w-[60px] sm:min-w-[78px]">
                  <p className="text-[9px] sm:text-[11px] text-[#f2f0ec] font-medium">{t.bento.returnLabel}</p>
                  <div className="mt-0.5 h-1 sm:h-1.5 w-[48px] sm:w-[62px] rounded-full bg-[#94a3c2]/18 overflow-hidden">
                    <div className="h-full w-[60%] rounded-full bg-gradient-to-r from-[#687fa6] to-[#9ab0d4]" />
                  </div>
                  <p className="mt-0.5 text-[9px] sm:text-[11px] text-[#9ab0d4] font-semibold">+110 (+24%)</p>
                </div>
              </div>
            </div>
          </div>

          {/* Floating Projects this month card */}
          <div className="pointer-events-none absolute top-3 left-3 sm:top-4 sm:left-4 w-fit z-40">
            <div className="rounded-xl sm:rounded-2xl bg-[#0b101c]/88 ring-1 ring-[#94a3c2]/20 shadow-[0_8px_24px_rgba(0,0,0,0.45)] px-2.5 py-1.5 sm:px-3.5 sm:py-2 w-fit">
              <div className="flex items-center gap-2 sm:gap-2.5 whitespace-nowrap">
                <div className="relative w-8 h-8 sm:w-10 sm:h-10 shrink-0">
                  <svg viewBox="0 0 36 36" className="w-full h-full rotate-[-90deg]">
                    <circle cx="18" cy="18" r="14" className="fill-none" stroke="rgba(148,163,194,0.22)" strokeWidth="4" />
                    <circle
                      cx="18"
                      cy="18"
                      r="14"
                      className="fill-none"
                      stroke="#9ab0d4"
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeDasharray="87.96"
                      strokeDashoffset="22"
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-[10px] sm:text-xs font-bold text-[#f2f0ec] select-none">+5</span>
                  </div>
                </div>
                <div className="leading-tight select-none">
                  <p className="text-[10px] sm:text-xs font-semibold text-[#f2f0ec]">{t.bento.projectsLabel}</p>
                  <p className="text-[9px] sm:text-xs text-[#8a9bb8]">{t.bento.thisMonth}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Card 5: Verifiable Production Metrics (no fake +172 / +110 / +5 numbers) */}
        <div
          style={cardExitStyle(scrollProgress, 0.28, 0.40)}
          className="relative rounded-2xl backdrop-blur-xl bg-[#0d1320]/68 ring-1 ring-[#94a3c2]/18 shadow-[0_12px_32px_rgba(0,0,0,0.36)] p-5 2xl:p-6 flex flex-col justify-center xl:justify-end gap-3.5 2xl:gap-4 overflow-hidden md:order-5 md:row-span-2 xl:order-none xl:col-start-1 xl:col-span-1 xl:row-start-3 xl:row-span-2 min-w-0"
        >
          <div className="pointer-events-none absolute top-2 right-2 opacity-15 hidden md:block">
            <Image src="/svgs/abstract-shape.svg" alt="" width={96} height={96} className="w-20 h-auto invert" />
          </div>
          <div className="relative z-10 flex items-center gap-3 min-w-0">
            <Activity className="h-6 w-6 text-[#9ab0d4] shrink-0" />
            <div className="flex flex-col min-w-0">
              <p className="text-xl 2xl:text-2xl font-serif font-normal text-[#f2f0ec] leading-tight tabular-nums">19+</p>
              <p className="text-xs text-[#b2bac9] leading-snug">{t.bento.monitoredServices}</p>
            </div>
          </div>
          <div className="relative z-10 flex items-center gap-3 min-w-0">
            <Send className="h-6 w-6 text-[#c5d4ed] shrink-0" />
            <div className="flex flex-col min-w-0">
              <p className="text-xl 2xl:text-2xl font-serif font-normal text-[#f2f0ec] leading-tight tabular-nums">300+</p>
              <p className="text-xs text-[#b2bac9] leading-snug">{t.bento.automatedApps}</p>
            </div>
          </div>
          <div className="relative z-10 flex items-center gap-3 min-w-0">
            <Globe2 className="h-6 w-6 text-[#8a9bb8] shrink-0" />
            <div className="flex flex-col min-w-0">
              <p className="text-xl 2xl:text-2xl font-serif font-normal text-[#f2f0ec] leading-tight tabular-nums">5</p>
              <p className="text-xs text-[#b2bac9] leading-snug">{t.bento.countries}</p>
            </div>
          </div>
        </div>

        {/* Card 6: 6+ Years Experience */}
        <div
          style={cardExitStyle(scrollProgress, 0.22, 0.34)}
          className="rounded-2xl backdrop-blur-xl bg-[#0d1320]/68 ring-1 ring-[#94a3c2]/18 shadow-[0_12px_32px_rgba(0,0,0,0.36)] p-5 flex flex-col justify-center items-center text-center overflow-hidden md:order-6 xl:order-none xl:col-start-4 xl:col-span-1 xl:row-start-3 xl:row-span-1 min-w-0"
        >
          <p className="text-5xl 2xl:text-6xl font-serif font-normal text-[#f2f0ec] leading-none tabular-nums">6+</p>
          <p className="mt-1.5 text-xs text-[#8a9bb8] leading-snug">{t.bento.yearsExperience}</p>
        </div>

        {/* Card 7: Languages */}
        <div
          style={cardExitStyle(scrollProgress, 0.34, 0.46)}
          className="rounded-2xl backdrop-blur-xl bg-[#0d1320]/68 ring-1 ring-[#94a3c2]/18 shadow-[0_12px_32px_rgba(0,0,0,0.36)] p-4 flex flex-row gap-1.5 sm:gap-2.5 items-center justify-around overflow-hidden md:order-7 xl:order-none xl:col-start-2 xl:col-span-1 xl:row-start-4 xl:row-span-1 min-w-0"
        >
          <div className="flex flex-col items-center text-center min-w-0">
            <p className="h-8 sm:h-9 flex items-center text-lg sm:text-xl font-serif font-normal text-[#f2f0ec] leading-tight">
              {t.bento.languages.native}
            </p>
            <p className="text-[11px] sm:text-xs text-[#8a9bb8]">{t.bento.languages.spanish}</p>
          </div>
          <span className="text-[#94a3c2]/35 select-none" aria-hidden="true">|</span>
          <div className="flex flex-col items-center text-center min-w-0">
            <p className="h-8 sm:h-9 flex items-center text-2xl font-serif font-normal text-[#f2f0ec] leading-tight">C1</p>
            <p className="text-[11px] sm:text-xs text-[#8a9bb8]">{t.bento.languages.english}</p>
          </div>
          <span className="text-[#94a3c2]/35 select-none" aria-hidden="true">|</span>
          <div className="flex flex-col items-center text-center min-w-0">
            <p className="h-8 sm:h-9 flex items-center text-2xl font-serif font-normal text-[#f2f0ec] leading-tight">C1</p>
            <p className="text-[11px] sm:text-xs text-[#8a9bb8]">{t.bento.languages.french}</p>
          </div>
        </div>

        {/* Card 8: Concrete AI + Full-Stack value proposition */}
        <div
          style={cardExitStyle(scrollProgress, 0.38, 0.50)}
          className="rounded-2xl backdrop-blur-xl bg-[#0d1320]/68 ring-1 ring-[#94a3c2]/18 shadow-[0_12px_32px_rgba(0,0,0,0.36)] p-4 sm:p-5 xl:px-6 flex items-center justify-between gap-3 sm:gap-4 overflow-hidden md:order-8 md:col-span-2 xl:order-none xl:col-start-3 xl:col-span-2 xl:row-start-4 xl:row-span-1 min-w-0"
        >
          <p className="text-sm sm:text-base lg:text-lg font-normal text-[#b2bac9] leading-snug flex-1 min-w-0">
            {t.bento.aiFutureCard}
          </p>
          <RotatingShapeCanvas />
        </div>
      </div>
    </div>
  );
}

export default React.memo(BentoGrids);
