"use client";

import React, { memo, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { clone as skeletonClone } from "three/examples/jsm/utils/SkeletonUtils.js";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useSiteLanguage, type LangCode } from "@/lib/i18n";

const MODEL_PATH = "/models/xavi_rigged.glb?v=xvi-face-v7";
const DRACO_PATH = "/draco/";
useGLTF.preload(MODEL_PATH, DRACO_PATH);

interface IndexedMorphTarget {
  mesh: THREE.Mesh;
  isMouth: boolean;
  isEyelid: boolean;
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
  const { scene, animations } = useGLTF(MODEL_PATH, DRACO_PATH);
  const groupRef = useRef<THREE.Group>(null);
  const freqDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);

  // Properly clone rigged SkinnedMesh + Skeleton hierarchy so the full body renders
  const cloned = useMemo(() => skeletonClone(scene), [scene]);
  const mixer = useMemo(() => new THREE.AnimationMixer(cloned), [cloned]);

  // Cycle active animations randomly; ONLY trigger sleeping (human_000148) after >60s of user inactivity
  useEffect(() => {
    if (!animations || animations.length === 0) return;
    const isSleepClip = (name: string) =>
      name.includes("000148") || /sleep/i.test(name);

    const activeClips = animations.filter((c) => !isSleepClip(c.name));
    const sleepClip = animations.find((c) => isSleepClip(c.name)) || null;
    const pool = activeClips.length > 0 ? activeClips : animations;

    const activeActions = pool.map((clip) => {
      const action = mixer.clipAction(clip);
      action.setLoop(THREE.LoopRepeat, Infinity);
      return action;
    });
    const sleepAction = sleepClip ? mixer.clipAction(sleepClip) : null;
    if (sleepAction) {
      sleepAction.setLoop(THREE.LoopRepeat, Infinity);
    }

    let activeIdx = 0;
    let isSleeping = false;
    let current = activeActions[0];
    current.reset().fadeIn(0.4).play();

    let cycleTimer: ReturnType<typeof setTimeout> | null = null;
    let idleTimer: ReturnType<typeof setTimeout> | null = null;

    const scheduleNextActive = () => {
      if (cycleTimer) clearTimeout(cycleTimer);
      if (activeActions.length <= 1) return;
      const delayMs = 7000 + Math.floor(Math.random() * 4000);
      cycleTimer = setTimeout(() => {
        if (isSleeping) return;
        let nextIdx = activeIdx;
        while (nextIdx === activeIdx) {
          nextIdx = Math.floor(Math.random() * activeActions.length);
        }
        const next = activeActions[nextIdx];
        next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
        current.crossFadeTo(next, 0.65, true);
        current = next;
        activeIdx = nextIdx;
        scheduleNextActive();
      }, delayMs);
    };

    const resetInactivity = () => {
      if (idleTimer) clearTimeout(idleTimer);
      if (isSleeping && sleepAction) {
        isSleeping = false;
        const wake = activeActions[activeIdx];
        wake.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
        sleepAction.crossFadeTo(wake, 0.6, true);
        current = wake;
        scheduleNextActive();
      }
      if (sleepAction) {
        idleTimer = setTimeout(() => {
          if (isSleeping) return;
          isSleeping = true;
          if (cycleTimer) clearTimeout(cycleTimer);
          sleepAction.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
          current.crossFadeTo(sleepAction, 0.85, true);
          current = sleepAction;
        }, 60_000);
      }
    };

    scheduleNextActive();
    resetInactivity();

    const events = ["pointermove", "pointerdown", "keydown", "wheel", "touchstart", "scroll"];
    events.forEach((ev) => window.addEventListener(ev, resetInactivity, { passive: true }));

    return () => {
      if (cycleTimer) clearTimeout(cycleTimer);
      if (idleTimer) clearTimeout(idleTimer);
      events.forEach((ev) => window.removeEventListener(ev, resetInactivity));
      mixer.stopAllAction();
      mixer.uncacheRoot(cloned);
    };
  }, [animations, cloned, mixer]);

  const indexedMorphs = useMemo(() => {
    const list: IndexedMorphTarget[] = [];
    cloned.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.visible = true;
        mesh.frustumCulled = false;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (!(m instanceof THREE.MeshStandardMaterial)) continue;
          if (m.name === "avaturn_body_material") {
            m.metalness = 0;
            m.envMapIntensity = 0;
            m.transparent = false;
            m.alphaTest = 0;
            m.depthWrite = true;
            m.side = THREE.DoubleSide;
            m.needsUpdate = true;
          } else if (m.name === "InnerMouth") {
            m.color.set("#1a0709");
            m.roughness = 0.95;
            m.metalness = 0;
            m.envMapIntensity = 0;
            m.transparent = false;
            m.alphaTest = 0;
            m.depthWrite = true;
            m.side = THREE.DoubleSide;
            m.needsUpdate = true;
          } else if (m.name === "TeethMat") {
            m.color.set("#a89d92");
            m.roughness = 0.55;
            m.metalness = 0;
            m.envMapIntensity = 0.1;
            m.transparent = false;
            m.alphaTest = 0;
            m.depthWrite = true;
            m.side = THREE.DoubleSide;
            m.needsUpdate = true;
          } else if (m.name === "TongueMat") {
            m.color.set("#6e2326");
            m.roughness = 0.72;
            m.metalness = 0;
            m.envMapIntensity = 0.05;
            m.transparent = false;
            m.alphaTest = 0;
            m.depthWrite = true;
            m.side = THREE.DoubleSide;
            m.needsUpdate = true;
          }
        }
        if (mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
          const d = mesh.morphTargetDictionary;
          const isMouth = /mouth/i.test(mesh.name) || (d.jawOpen !== undefined && d.eyeBlinkLeft === undefined);
          const isEyelid = /eyelid|lid/i.test(mesh.name) || (d.eyeBlinkLeft !== undefined && d.jawOpen === undefined);
          if (isMouth || isEyelid) mesh.visible = false;
          list.push({
            mesh,
            isMouth,
            isEyelid,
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
    mixer.update(dt);

    if (groupRef.current) {
      // Turned slightly toward the center carousel like a presenter, feet planted firmly on the floor
      groupRef.current.rotation.y = 0.32 + Math.sin(t * 0.9) * (isSpeaking ? 0.08 : 0.03);
      groupRef.current.position.y = -0.82;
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

    const jawTarget = energy > 0.04 ? Math.min(1.0, 0.22 + energy * 0.78) : 0;
    const vowelPhase = (Math.sin(t * 3.4) + 1) * 0.5;
    const aaTarget = jawTarget > 0 && vowelPhase < 0.35 ? jawTarget * 0.55 : 0;
    const oTarget = jawTarget > 0 && vowelPhase >= 0.35 && vowelPhase < 0.62 ? jawTarget * 0.65 : 0;
    const eTarget = jawTarget > 0 && vowelPhase >= 0.62 && vowelPhase < 0.85 ? jawTarget * 0.65 : 0;
    const uTarget = jawTarget > 0 && vowelPhase >= 0.85 ? jawTarget * 0.55 : 0;

    for (const m of indexedMorphs) {
      const lerp = (idx: number, target: number, speed = 18) => {
        if (idx < 0) return 0;
        const cur = m.influences[idx] ?? 0;
        const next = cur + (target - cur) * Math.min(1, dt * speed);
        m.influences[idx] = next;
        return next;
      };
      const curJaw = lerp(m.jawOpen, jawTarget);
      lerp(m.viseme_aa, aaTarget);
      lerp(m.viseme_O, oTarget);
      lerp(m.viseme_E, eTarget);
      lerp(m.viseme_U, uTarget);
      const curBlinkL = lerp(m.eyeBlinkLeft, blink, 26);
      const curBlinkR = lerp(m.eyeBlinkRight, blink, 26);
      if (m.isEyelid) {
        m.mesh.visible = curBlinkL > 0.02 || curBlinkR > 0.02;
      }
      if (m.isMouth) {
        m.mesh.visible = curJaw > 0.035;
      }
    }
  });

  return (
    <group ref={groupRef} position={[0, -0.82, 0]} scale={1}>
      <primitive object={cloned} />
    </group>
  );
}

interface CaseStudyCarousel3DProps {
  /** Normalized progress within the Case Studies chapter [0..1] */
  progress: number;
  /** Whether the Case Studies chapter is currently visible */
  active: boolean;
  /** Pre-mount the WebGL presenter slightly before the carousel fades in to avoid mid-scroll hitches */
  warmMount?: boolean;
  onJumpToIndex: (idx: number) => void;
}

function CaseStudyCarousel3D({
  progress,
  active,
  warmMount = false,
  onJumpToIndex,
}: CaseStudyCarousel3DProps) {
  const { lang, t } = useSiteLanguage();
  const s = t.sections;
  const cases = s.cases;
  const count = cases.length;

  // Continuous carousel position [0 .. count - 1] driven directly by scroll percentage
  const continuousIndex = Math.max(0, Math.min(count - 1, progress * (count - 1)));
  const activeIndex = Math.round(continuousIndex);

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const soundEnabledRef = useRef<boolean>(false);
  const lastSpokenKeyRef = useRef<string>("");

  // Stay strictly in sync with the Header master sound toggle
  useEffect(() => {
    const rawSound = (window as Window & { __portfolioSoundEnabled?: boolean }).__portfolioSoundEnabled;
    const initial = rawSound === undefined ? true : Boolean(rawSound);
    soundEnabledRef.current = initial;
    setSoundEnabled(initial);

    const onSoundToggled = (event: Event) => {
      const enabled = Boolean((event as CustomEvent<{ enabled?: boolean }>).detail?.enabled);
      soundEnabledRef.current = enabled;
      setSoundEnabled(enabled);
      if (!enabled) {
        if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current.currentTime = 0;
        }
        setIsSpeaking(false);
      }
    };

    window.addEventListener("portfolio:sound-toggled", onSoundToggled);
    return () => window.removeEventListener("portfolio:sound-toggled", onSoundToggled);
  }, []);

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
      if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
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
          sourceRef.current = null;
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
      if (!soundEnabledRef.current) return;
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

      const src = `/sounds/case_${caseId}_${selectedLang}.wav?v=clean2`;
      if (!el.src.endsWith(src)) {
        el.src = src;
      } else {
        el.currentTime = 0;
      }
      el.volume = 1.0;
      el.preservesPitch = true;
      el.playbackRate = 1.12;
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
    [ensureAudio]
  );

  // Stop welcome intro when entering the carousel & auto-narrate active project (only when master sound is ON)
  useEffect(() => {
    if (!active || !soundEnabled) {
      stopAudio();
      return;
    }
    window.dispatchEvent(new CustomEvent("story-stop-intro"));
    const project = cases[activeIndex];
    if (project) {
      void playCase(project.id, lang, false);
    }
  }, [active, activeIndex, cases, lang, soundEnabled, playCase, stopAudio]);

  // If browser blocked autoplay during wheel scroll while master sound is ON, retry on next user gesture
  useEffect(() => {
    if (!active || !soundEnabled) return;
    const project = cases[activeIndex];
    if (!project) return;
    const key = `${project.id}_${lang}`;
    const onGesture = () => {
      if (!soundEnabledRef.current) return;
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
  }, [active, activeIndex, cases, lang, soundEnabled, playCase]);

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("portfolio:voice-speaking", {
        detail: { active: isSpeaking, source: "carousel" },
      })
    );
  }, [isSpeaking]);

  useEffect(() => {
    return () => {
      window.dispatchEvent(
        new CustomEvent("portfolio:voice-speaking", {
          detail: { active: false, source: "carousel" },
        })
      );
      stopAudio();
      sourceRef.current?.disconnect();
      sourceRef.current = null;
      analyserRef.current = null;
      if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
        void audioCtxRef.current.close().catch(() => {});
      }
      audioCtxRef.current = null;
    };
  }, [stopAudio]);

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
            const isVisible = absOffset <= 2.4;

            const translateX = offset * 490;
            const translateZ = -absOffset * 200;
            const rotateY = Math.max(-26, Math.min(26, -offset * 20));
            const scale = Math.max(0.76, 1 - absOffset * 0.14);
            const opacity = isVisible ? Math.max(0.28, 1 - absOffset * 0.34) : 0;

            return (
              <article
                key={project.id}
                onClick={() => {
                  if (!isCenter) onJumpToIndex(idx);
                }}
                style={{
                  transform: `translate3d(${translateX.toFixed(1)}px, 0, ${translateZ.toFixed(1)}px) rotateY(${rotateY.toFixed(2)}deg) scale(${scale.toFixed(3)})`,
                  opacity,
                  zIndex: Math.round(30 - absOffset * 10),
                  visibility: isVisible ? "visible" : "hidden",
                  backfaceVisibility: "hidden",
                  willChange: "transform, opacity",
                }}
                className={`absolute w-[90vw] max-w-[600px] lg:max-w-[700px] xl:max-w-[760px] rounded-3xl bg-[#0d1320]/96 ring-1 overflow-hidden flex flex-col ${
                  isCenter
                    ? "ring-[#9ab0d4]/35 shadow-[0_28px_64px_rgba(0,0,0,0.58)]"
                    : "ring-[#94a3c2]/15 shadow-[0_18px_40px_rgba(0,0,0,0.42)] cursor-pointer hover:brightness-[1.06]"
                }`}
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#060911]">
                  <Image
                    src={project.image}
                    alt={project.title}
                    fill
                    sizes="(max-width: 768px) 90vw, (max-width: 1280px) 700px, 760px"
                    className="object-cover"
                    priority={idx <= 1}
                    loading="eager"
                  />
                  <span className="absolute top-3.5 left-3.5 rounded-full bg-[#060911]/90 px-3 py-1 text-[11px] font-semibold text-[#9ab0d4] ring-1 ring-[#94a3c2]/20">
                    0{idx + 1} / 0{count}
                  </span>
                </div>

                {/* Minimal footer: title + Live Demo button (when available) */}
                <div className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <h3 className="text-base sm:text-lg font-serif font-normal text-[#f2f0ec] tracking-tight truncate">
                    {project.title}
                  </h3>
                  {project.liveUrl ? (
                    <a
                      href={project.liveUrl}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#9ab0d4] text-[#060911] px-3.5 py-1.5 text-[11px] font-semibold hover:bg-[#b8c9e6] transition"
                    >
                      {s.viewLive}
                      <ArrowUpRight className="h-3 w-3" />
                    </a>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Scroll Hint & Navigation Dots */}
      <div className="relative z-40 mt-2 flex flex-col items-center gap-2">
        <span className="rounded-full bg-[#0b101c]/90 ring-1 ring-[#94a3c2]/15 px-3.5 py-1 text-[11px] font-medium text-[#8a9bb8] shadow-sm">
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
            className="size-8 rounded-full bg-[#121a2b]/92 ring-1 ring-[#94a3c2]/20 flex items-center justify-center text-[#f2f0ec] hover:bg-[#9ab0d4] hover:text-[#060911] disabled:opacity-35 transition cursor-pointer shadow-sm"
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
                    ? "w-6 h-2 bg-[#9ab0d4]"
                    : "size-2 bg-[#94a3c2]/30 hover:bg-[#c5d4ed]"
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            disabled={activeIndex === count - 1}
            onClick={() => onJumpToIndex(Math.min(count - 1, activeIndex + 1))}
            aria-label="Next case study"
            className="size-8 rounded-full bg-[#121a2b]/92 ring-1 ring-[#94a3c2]/20 flex items-center justify-center text-[#f2f0ec] hover:bg-[#9ab0d4] hover:text-[#060911] disabled:opacity-35 transition cursor-pointer shadow-sm"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Bottom-left hero full-body Presenter Avatar standing in front of the carousel */}
      <div className="block pointer-events-none absolute -bottom-2 -left-7 sm:-left-5 lg:-left-4 xl:left-2 z-50">
        <div className="relative w-[52vw] min-w-[205px] max-w-[260px] sm:w-[38vw] sm:max-w-[340px] lg:w-[36vw] lg:min-w-[320px] lg:max-w-[490px] h-[52dvh] sm:h-[66dvh] lg:h-[82vh] max-h-[820px]">
          {active || warmMount ? (
            <Canvas
              frameloop={active ? "always" : "never"}
              dpr={[1, 1.5]}
              camera={{ position: [0, 0.0, 2.75], fov: 36 }}
              gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
              style={{ background: "transparent" }}
            >
              <ambientLight intensity={1.0} />
              <hemisphereLight args={["#eef2fb", "#202d47", 1.7]} />
              <directionalLight position={[2.2, 3, 2]} intensity={1.25} color="#fff0c4" />
              <directionalLight position={[-2, 1, -2]} intensity={0.7} color="#9ee6b8" />
              <Suspense fallback={null}>
                <PresenterAvatarMesh analyserRef={analyserRef} isSpeaking={isSpeaking} />
                <ContactShadows
                  position={[0, -0.82, 0]}
                  opacity={0.44}
                  scale={1.85}
                  blur={2.4}
                  far={1.2}
                  resolution={256}
                  frames={1}
                  color="#040c08"
                />
              </Suspense>
            </Canvas>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default memo(CaseStudyCarousel3D);
