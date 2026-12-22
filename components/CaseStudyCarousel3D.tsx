"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { Canvas, useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Code2,
  Volume2,
  VolumeX,
  RotateCcw,
} from "lucide-react";
import { useSiteLanguage, type LangCode } from "@/lib/i18n";

const MODEL_PATH = "/models/xavi_rigged.glb?v=bd8b374";
const DRACO_PATH = "/draco/";

interface IndexedMorphTarget {
  influences: number[];
  jawOpen: number;
  viseme_aa: number;
  viseme_O: number;
  viseme_E: number;
  viseme_U: number;
  eyeBlinkLeft: number;
  eyeBlinkRight: number;
}

function PresenterAvatarMesh({
  analyserRef,
  isSpeaking,
}: {
  analyserRef: React.MutableRefObject<AnalyserNode | null>;
  isSpeaking: boolean;
}) {
  const { scene } = useGLTF(MODEL_PATH, DRACO_PATH);
  const groupRef = useRef<THREE.Group>(null);
  const freqDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);

  const cloned = useMemo(() => scene.clone(true), [scene]);

  const indexedMorphs = useMemo(() => {
    const list: IndexedMorphTarget[] = [];
    cloned.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.visible = true;
        if (mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
          const d = mesh.morphTargetDictionary;
          list.push({
            influences: mesh.morphTargetInfluences,
            jawOpen: d.jawOpen ?? -1,
            viseme_aa: d.viseme_aa ?? -1,
            viseme_O: d.viseme_O ?? -1,
            viseme_E: d.viseme_E ?? -1,
            viseme_U: d.viseme_U ?? -1,
            eyeBlinkLeft: d.eyeBlinkLeft ?? -1,
            eyeBlinkRight: d.eyeBlinkRight ?? -1,
          });
        }
      }
    });
    return list;
  }, [cloned]);

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);

    if (groupRef.current) {
      // Turned slightly toward the center carousel like a presenter
      groupRef.current.rotation.y = 0.28 + Math.sin(t * 0.9) * (isSpeaking ? 0.08 : 0.04);
      groupRef.current.position.y = -0.78 + Math.sin(t * 1.6) * 0.008;
    }

    let energy = 0;
    const analyser = analyserRef.current;
    if (isSpeaking && analyser) {
      if (!freqDataRef.current || freqDataRef.current.length !== analyser.frequencyBinCount) {
        freqDataRef.current = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      }
      analyser.getByteFrequencyData(freqDataRef.current);
      let sum = 0;
      const bins = Math.min(28, freqDataRef.current.length);
      for (let i = 2; i < bins; i++) sum += freqDataRef.current[i];
      energy = Math.min(1, sum / Math.max(1, bins - 2) / 115);
    }

    const blinkCycle = t % 4.1;
    const blink = blinkCycle > 3.92 ? Math.sin(((blinkCycle - 3.92) / 0.18) * Math.PI) : 0;

    for (const m of indexedMorphs) {
      const lerp = (idx: number, target: number, speed = 16) => {
        if (idx < 0) return;
        const cur = m.influences[idx] ?? 0;
        m.influences[idx] = cur + (target - cur) * Math.min(1, dt * speed);
      };
      lerp(m.jawOpen, energy * 0.65);
      lerp(m.viseme_aa, energy * (0.45 + 0.3 * Math.sin(t * 13)));
      lerp(m.viseme_O, energy * (0.2 + 0.25 * Math.cos(t * 9)));
      lerp(m.viseme_E, energy * (0.15 + 0.2 * Math.sin(t * 17)));
      lerp(m.viseme_U, energy * (0.1 + 0.15 * Math.cos(t * 11)));
      lerp(m.eyeBlinkLeft, blink, 24);
      lerp(m.eyeBlinkRight, blink, 24);
    }
  });

  return (
    <group ref={groupRef} position={[0, -0.78, 0]} scale={1.12}>
      <primitive object={cloned} />
    </group>
  );
}

interface CaseStudyCarousel3DProps {
  /** Normalized progress within the Case Studies chapter [0..1] */
  progress: number;
  /** Whether the Case Studies chapter is currently visible */
  active: boolean;
  onJumpToIndex: (idx: number) => void;
}

export default function CaseStudyCarousel3D({
  progress,
  active,
  onJumpToIndex,
}: CaseStudyCarousel3DProps) {
  const { lang, t } = useSiteLanguage();
  const s = t.sections;
  const cases = s.cases;
  const count = cases.length;

  // Continuous carousel position [0 .. count - 1] driven directly by scroll percentage
  const continuousIndex = Math.max(0, Math.min(count - 1, progress * (count - 1)));
  const activeIndex = Math.round(continuousIndex);

  const [muted, setMuted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const lastSpokenKeyRef = useRef<string>("");

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setIsSpeaking(false);
  }, []);

  const ensureAudio = useCallback(() => {
    if (!audioRef.current) {
      const el = new Audio();
      el.crossOrigin = "anonymous";
      el.preload = "auto";
      audioRef.current = el;
    }
    if (typeof window !== "undefined") {
      if (!audioCtxRef.current) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          analyser.smoothingTimeConstant = 0.65;
          audioCtxRef.current = ctx;
          analyserRef.current = analyser;
        }
      }
      // Only attach MediaElementSource once AudioContext is running so a suspended context never silences playback
      if (
        audioCtxRef.current &&
        analyserRef.current &&
        !sourceRef.current &&
        audioCtxRef.current.state === "running"
      ) {
        try {
          const src = audioCtxRef.current.createMediaElementSource(audioRef.current);
          src.connect(analyserRef.current);
          analyserRef.current.connect(audioCtxRef.current.destination);
          sourceRef.current = src;
        } catch {
          // ignore if already connected
        }
      }
    }
    return audioRef.current;
  }, []);

  const playCase = useCallback(
    async (caseId: string, selectedLang: LangCode, force = false) => {
      if (muted && !force) return;
      const key = `${caseId}_${selectedLang}`;
      if (!force && lastSpokenKeyRef.current === key) return;

      const el = ensureAudio();
      if (!el) return;

      // Resume AudioContext if suspended without blocking playback forever
      if (audioCtxRef.current?.state === "suspended") {
        await Promise.race([
          audioCtxRef.current.resume().catch(() => {}),
          new Promise((r) => setTimeout(r, 200)),
        ]);
        // Re-check connection once running
        ensureAudio();
      }

      const src = `/sounds/case_${caseId}_${selectedLang}.wav`;
      if (el.src !== window.location.origin + src) {
        el.src = src;
      } else {
        el.currentTime = 0;
      }
      el.onended = () => setIsSpeaking(false);
      el.onerror = () => setIsSpeaking(false);

      try {
        await el.play();
        lastSpokenKeyRef.current = key;
        setIsSpeaking(true);
      } catch {
        setIsSpeaking(false);
      }
    },
    [ensureAudio, muted]
  );

  // Stop welcome intro when entering the carousel & auto-narrate active project
  useEffect(() => {
    if (!active) {
      stopAudio();
      return;
    }
    window.dispatchEvent(new CustomEvent("story-stop-intro"));
    const project = cases[activeIndex];
    if (project && !muted) {
      void playCase(project.id, lang, false);
    }
  }, [active, activeIndex, cases, lang, muted, playCase, stopAudio]);

  // If browser blocked autoplay during wheel scroll, retry immediately on the first user gesture
  useEffect(() => {
    if (!active || muted) return;
    const project = cases[activeIndex];
    if (!project) return;
    const key = `${project.id}_${lang}`;
    const onGesture = () => {
      if (lastSpokenKeyRef.current !== key || audioRef.current?.paused) {
        void playCase(project.id, lang, true);
      }
    };
    window.addEventListener("pointerdown", onGesture, { capture: true, passive: true });
    window.addEventListener("keydown", onGesture, { capture: true, passive: true });
    window.addEventListener("touchstart", onGesture, { capture: true, passive: true });
    return () => {
      window.removeEventListener("pointerdown", onGesture, true);
      window.removeEventListener("keydown", onGesture, true);
      window.removeEventListener("touchstart", onGesture, true);
    };
  }, [active, activeIndex, cases, lang, muted, playCase]);

  useEffect(() => {
    return () => {
      stopAudio();
      sourceRef.current?.disconnect();
      void audioCtxRef.current?.close();
    };
  }, [stopAudio]);

  const activeCase = cases[activeIndex];

  return (
    <div className="relative h-full w-full flex flex-col items-center justify-center pt-16 sm:pt-20 pb-6 px-3 sm:px-6 overflow-hidden">
      {/* 3D Perspective Carousel Stage — large visual-first image cards */}
      <div
        className="relative w-full max-w-7xl h-[360px] sm:h-[440px] lg:h-[500px] xl:h-[540px] flex items-center justify-center"
        style={{ perspective: "1600px" }}
      >
        <div
          className="relative w-full h-full flex items-center justify-center"
          style={{ transformStyle: "preserve-3d" }}
        >
          {cases.map((project, idx) => {
            const offset = idx - continuousIndex; // -2 .. +2
            const absOffset = Math.abs(offset);
            const isCenter = Math.round(continuousIndex) === idx;

            const translateX = offset * 490;
            const translateZ = -absOffset * 200;
            const rotateY = Math.max(-26, Math.min(26, -offset * 20));
            const scale = Math.max(0.76, 1 - absOffset * 0.14);
            const opacity = Math.max(0.28, 1 - absOffset * 0.34);

            return (
              <article
                key={project.id}
                onClick={() => {
                  if (!isCenter) onJumpToIndex(idx);
                }}
                style={{
                  transform: `translate3d(${translateX}px, 0, ${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
                  opacity,
                  zIndex: Math.round(30 - absOffset * 10),
                  transition: "box-shadow 300ms ease",
                }}
                className={`absolute w-[90vw] max-w-[600px] lg:max-w-[700px] xl:max-w-[760px] rounded-3xl backdrop-blur-2xl bg-white/90 ring-1 shadow-2xl overflow-hidden flex flex-col ${
                  isCenter
                    ? "ring-black/15 shadow-[0_32px_80px_rgba(15,23,42,0.26)]"
                    : "ring-black/10 cursor-pointer hover:brightness-[1.02]"
                }`}
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-950">
                  <Image
                    src={project.image}
                    alt={project.title}
                    fill
                    sizes="(max-width: 768px) 90vw, (max-width: 1280px) 700px, 760px"
                    className="object-cover"
                    priority={idx === 0}
                  />
                  <span className="absolute top-3.5 left-3.5 rounded-full bg-black/75 backdrop-blur-md px-3 py-1 text-[11px] font-semibold text-white ring-1 ring-white/15">
                    0{idx + 1} / 0{count}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setMuted(false);
                      void playCase(project.id, lang, true);
                    }}
                    aria-label={`Listen to ${project.title}`}
                    className="absolute bottom-3.5 right-3.5 inline-flex items-center gap-1.5 rounded-full bg-black/75 backdrop-blur-md px-3.5 py-1.5 text-xs font-semibold text-white ring-1 ring-white/20 hover:bg-black transition cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    {lang === "fr" ? "Écouter" : lang === "es" ? "Escuchar" : "Listen"}
                  </button>
                </div>

                {/* Minimal footer: title + action buttons only */}
                <div className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <h3 className="text-base sm:text-lg font-semibold text-black tracking-tight truncate">
                    {project.title}
                  </h3>
                  <div className="flex items-center gap-2 shrink-0">
                    {project.liveUrl ? (
                      <a
                        href={project.liveUrl}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 rounded-full bg-black text-white px-3.5 py-1.5 text-[11px] font-semibold hover:bg-black/85 transition"
                      >
                        {s.viewLive}
                        <ArrowUpRight className="h-3 w-3" />
                      </a>
                    ) : null}
                    <a
                      href={project.repoUrl}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 rounded-full bg-white ring-1 ring-black/15 text-black px-3.5 py-1.5 text-[11px] font-semibold hover:bg-black/5 transition"
                    >
                      <Code2 className="h-3 w-3" />
                      {s.viewRepo}
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Scroll Hint Pill & Navigation Dots */}
      <div className="relative z-40 mt-2 flex flex-col items-center gap-2">
        <span className="rounded-full bg-white/75 backdrop-blur-md ring-1 ring-black/10 px-3.5 py-1 text-[11px] font-medium text-black/70 shadow-sm">
          {lang === "fr"
            ? "Faites défiler pour tourner le carrousel"
            : lang === "es"
            ? "Haz scroll para girar el carrusel"
            : "Scroll or Click to Explore Case Studies"}
        </span>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={activeIndex === 0}
            onClick={() => onJumpToIndex(Math.max(0, activeIndex - 1))}
            aria-label="Previous case study"
            className="size-8 rounded-full bg-white/85 ring-1 ring-black/10 flex items-center justify-center text-black hover:bg-white disabled:opacity-35 transition cursor-pointer shadow-sm"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-2">
            {cases.map((c, idx) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onJumpToIndex(idx)}
                aria-label={c.title}
                className={`rounded-full transition-all duration-300 cursor-pointer ${
                  idx === activeIndex
                    ? "w-6 h-2 bg-black"
                    : "size-2 bg-black/25 hover:bg-black/55"
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            disabled={activeIndex === count - 1}
            onClick={() => onJumpToIndex(Math.min(count - 1, activeIndex + 1))}
            aria-label="Next case study"
            className="size-8 rounded-full bg-white/85 ring-1 ring-black/10 flex items-center justify-center text-black hover:bg-white disabled:opacity-35 transition cursor-pointer shadow-sm"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Bottom-left full-body Presenter Avatar (larger scale matching the image cards) */}
      <div className="hidden lg:flex pointer-events-none absolute bottom-0 left-2 xl:left-6 z-40 items-end gap-2">
        <div className="relative w-[270px] xl:w-[330px] 2xl:w-[370px] h-[400px] xl:h-[480px] 2xl:h-[530px]">
          {active ? (
            <Canvas
              dpr={[1, 1.5]}
              camera={{ position: [0, 0.08, 2.05], fov: 36 }}
              gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
              style={{ background: "transparent" }}
            >
              <ambientLight intensity={1.1} />
              <hemisphereLight args={["#ffffff", "#d8e2ec", 1.7]} />
              <directionalLight position={[2.2, 3, 2]} intensity={1.1} color="#fff9f0" />
              <directionalLight position={[-2, 1, -2]} intensity={0.6} color="#dbeafe" />
              <Suspense fallback={null}>
                <PresenterAvatarMesh analyserRef={analyserRef} isSpeaking={isSpeaking} />
              </Suspense>
            </Canvas>
          ) : null}
        </div>

        <div className="pointer-events-auto mb-5 rounded-2xl backdrop-blur-xl bg-white/85 ring-1 ring-black/10 shadow-lg px-3.5 py-2.5 flex items-center gap-3">
          <div className="leading-tight">
            <p className="text-xs font-semibold text-black">Javier Monterroso</p>
            <p className="text-[10px] text-black/65">
              {isSpeaking
                ? `${activeCase.title}…`
                : lang === "fr"
                ? "Ingénieur IA · Paris (CET)"
                : lang === "es"
                ? "Ingeniero IA · París (CET)"
                : "AI & Full-Stack · Paris (CET)"}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setMuted(false);
                void playCase(activeCase.id, lang, true);
              }}
              aria-label="Replay case narration"
              className="size-7 rounded-full bg-black/5 hover:bg-black/10 flex items-center justify-center text-black cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (muted) {
                  setMuted(false);
                  void playCase(activeCase.id, lang, true);
                } else {
                  setMuted(true);
                  stopAudio();
                }
              }}
              aria-label={muted ? "Unmute narration" : "Mute narration"}
              className="size-7 rounded-full bg-black/5 hover:bg-black/10 flex items-center justify-center text-black cursor-pointer"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
