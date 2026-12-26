"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { clone as skeletonClone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { AlertTriangle, Loader2, Mic, Play, Send, Square, X } from "lucide-react";
import CameraInterviewModal from "./CameraInterviewModal";
import { useCameraInterview } from "@/hooks/useCameraInterview";
import { LangCode, TRANSLATIONS, useSiteLanguage } from "@/lib/i18n";
import { requestModalWarmup } from "@/lib/clientWarmup";

const MODEL_PATH = "/models/xavi_rigged.glb?v=xvi-face-v7";
const DRACO_PATH = "/draco/";

function detectSoftwareWebGL(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2") || probe.getContext("webgl");
    if (!gl) return true;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || "");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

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
  mouthSmile: number;
  eyeBlinkLeft: number;
  eyeBlinkRight: number;
}

interface AvatarModelProps {
  analyserRef: React.MutableRefObject<AnalyserNode | null>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  audioDriven: boolean;
  isTalkingReply: boolean;
  onLoaded?: () => void;
}

function AvatarModel({
  analyserRef,
  pointerRef,
  audioDriven,
  isTalkingReply,
  onLoaded,
}: AvatarModelProps) {
  const { scene, animations } = useGLTF(MODEL_PATH, DRACO_PATH);
  // Clone rigged SkinnedMesh + Skeleton per Canvas instance so multiple TalkingAvatar
  // mounts (Bento + Live AI Interview) never reparent/steal the shared useGLTF scene.
  const clonedScene = useMemo(() => skeletonClone(scene), [scene]);
  const mixer = useMemo(() => new THREE.AnimationMixer(clonedScene), [clonedScene]);
  const groupRef = useRef<THREE.Group>(null);
  const freqDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);

  useEffect(() => {
    onLoaded?.();
  }, [clonedScene, onLoaded]);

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
      mixer.uncacheRoot(clonedScene);
    };
  }, [animations, clonedScene, mixer]);

  // Find the Head bone once so we can keep the head dead-center in the Bento Grid portrait frame
  const headBone = useMemo(() => {
    let found: THREE.Object3D | null = null;
    clonedScene.traverse((child) => {
      if (!found && /head/i.test(child.name)) found = child;
    });
    return found as THREE.Object3D | null;
  }, [clonedScene]);
  const headWorldRef = useRef(new THREE.Vector3());
  const modelOffsetRef = useRef<THREE.Group>(null);

  // Pre-index morph targets once (zero per-frame allocations) & cull off-frame lower body mesh
  const indexedMorphs = useMemo(() => {
    const list: IndexedMorphTarget[] = [];
    clonedScene.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.frustumCulled = false;

        // Portrait camera frames head & shoulders only; skip skinning/drawing hidden shoes
        if (mesh.name === "avaturn_shoes_0") {
          mesh.visible = false;
          return;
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
            mouthSmile: d.mouthSmile ?? -1,
            eyeBlinkLeft: d.eyeBlinkLeft ?? -1,
            eyeBlinkRight: d.eyeBlinkRight ?? -1,
          });
        }

        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (!(m instanceof THREE.MeshStandardMaterial)) continue;
          if (m.name === "avaturn_body_material") {
            // Skin & eyes are dielectric; eliminate mirror/specular glare on pupils & prevent hashed lip cutouts
            m.metalness = 0;
            m.envMapIntensity = 0;
            m.transparent = false;
            m.alphaTest = 0;
            m.depthWrite = true;
            m.side = THREE.DoubleSide;
            if (!m.userData.eyeGlarePatched) {
              m.userData.eyeGlarePatched = true;
              m.customProgramCacheKey = () => "avaturn-body-eye-glare-fix-v2";
              m.onBeforeCompile = (shader) => {
                shader.fragmentShader = shader.fragmentShader.replace(
                  "#include <roughnessmap_fragment>",
                  "#include <roughnessmap_fragment>\nroughnessFactor = max(roughnessFactor, 0.88);"
                );
              };
              m.needsUpdate = true;
            }
          } else if (m.name === "InnerMouth") {
            // Solid dark double-sided mouth cavity so opening the mouth never shows white/transparent pixels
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
            // Natural muted ivory (no stark white pixelated squares)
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
      }
    });
    return list;
  }, [clonedScene]);

  const smoothRef = useRef({
    jawOpen: 0,
    viseme_aa: 0,
    viseme_O: 0,
    viseme_E: 0,
    viseme_U: 0,
    mouthSmile: 0.14,
    eyeBlinkLeft: 0,
    eyeBlinkRight: 0,
  });

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);
    mixer.update(dt);

    // Smoothly keep the Head bone dead-center inside the Bento portrait card regardless of animation sway
    if (headBone && modelOffsetRef.current && groupRef.current) {
      headBone.getWorldPosition(headWorldRef.current);
      groupRef.current.worldToLocal(headWorldRef.current);
      // Offset model root in group-local space so the large stylized Head sits cleanly centered with headroom
      const off = modelOffsetRef.current;
      const targetX = off.position.x - headWorldRef.current.x;
      const targetY = off.position.y - (headWorldRef.current.y + 0.14);
      const targetZ = off.position.z - headWorldRef.current.z;
      off.position.x = THREE.MathUtils.damp(off.position.x, targetX, 8, dt);
      off.position.y = THREE.MathUtils.damp(off.position.y, targetY, 8, dt);
      off.position.z = THREE.MathUtils.damp(off.position.z, targetZ, 8, dt);
    }

    // Subtle idle head movement + global window pointer tracking
    if (groupRef.current) {
      const px = pointerRef.current.x;
      const py = pointerRef.current.y;
      const targetRotY = px * 0.38 + Math.sin(t * 0.6) * 0.025;
      const targetRotX = -py * 0.2 + Math.sin(t * 0.9) * 0.012;
      groupRef.current.rotation.y = THREE.MathUtils.damp(
        groupRef.current.rotation.y,
        targetRotY,
        6,
        dt
      );
      groupRef.current.rotation.x = THREE.MathUtils.damp(
        groupRef.current.rotation.x,
        targetRotX,
        6,
        dt
      );
    }

    const blinkCycle = t % 3.8;
    const blinkTarget =
      blinkCycle > 3.62 && blinkCycle < 3.78
        ? Math.sin(((blinkCycle - 3.62) / 0.16) * Math.PI)
        : 0;

    let jawTarget = 0;
    let aaTarget = 0;
    let oTarget = 0;
    let eTarget = 0;
    let uTarget = 0;
    let smileTarget = 0.14;

    if (audioDriven && analyserRef.current) {
      const analyser = analyserRef.current;
      if (!freqDataRef.current || freqDataRef.current.length !== analyser.frequencyBinCount) {
        freqDataRef.current = new Uint8Array(analyser.frequencyBinCount);
      }
      analyser.getByteFrequencyData(freqDataRef.current);
      const data = freqDataRef.current;

      let low = 0;
      let mid = 0;
      let high = 0;
      for (let i = 2; i < 10; i++) low += data[i] || 0;
      for (let i = 10; i < 28; i++) mid += data[i] || 0;
      for (let i = 28; i < 55; i++) high += data[i] || 0;

      const amp = Math.min(1, (low / (8 * 255)) * 2.1);
      const midAmp = Math.min(1, (mid / (18 * 255)) * 2.2);
      const highAmp = Math.min(1, (high / (27 * 255)) * 2.5);

      // Light noise gate so pauses/silence keep the mouth cleanly closed
      if (amp > 0.04 || midAmp > 0.04) {
        const speech = Math.min(1, Math.max(amp, midAmp * 0.95));
        jawTarget = Math.min(1.0, 0.25 + speech * 0.75);
        // Normalized vowel shaping (pure additive deltas on top of jawOpen)
        const vSum = midAmp + highAmp + Math.max(0, amp - highAmp) + Math.max(0, midAmp - amp) + 0.001;
        const vScale = Math.min(0.85, jawTarget * 0.85) / vSum;
        aaTarget = Math.min(0.75, midAmp * vScale);
        eTarget = Math.min(0.75, highAmp * vScale);
        oTarget = Math.min(0.75, Math.max(0, amp - highAmp) * vScale);
        uTarget = Math.min(0.65, Math.max(0, midAmp - amp) * vScale);
        smileTarget = 0.12 + highAmp * 0.18;
      }
    } else if (isTalkingReply) {
      const syllable = Math.max(
        0,
        Math.sin(t * 8.2) * 0.55 + Math.sin(t * 13.7) * 0.35 + 0.2
      );
      const vowelPhase = (Math.sin(t * 2.9) + 1) * 0.5;
      jawTarget = Math.min(1.0, syllable * 0.95);
      aaTarget = vowelPhase < 0.35 ? jawTarget * 0.55 : 0;
      oTarget = vowelPhase >= 0.35 && vowelPhase < 0.65 ? jawTarget * 0.65 : 0;
      eTarget = vowelPhase >= 0.65 && vowelPhase < 0.85 ? jawTarget * 0.65 : 0;
      uTarget = vowelPhase >= 0.85 ? jawTarget * 0.55 : 0;
      smileTarget = 0.14 + Math.max(0, Math.sin(t * 1.1)) * 0.12;
    }

    const s = smoothRef.current;
    const speed = audioDriven ? 22 : 14;
    s.jawOpen = THREE.MathUtils.lerp(s.jawOpen, jawTarget, dt * speed);
    s.viseme_aa = THREE.MathUtils.lerp(s.viseme_aa, aaTarget, dt * speed);
    s.viseme_O = THREE.MathUtils.lerp(s.viseme_O, oTarget, dt * speed);
    s.viseme_E = THREE.MathUtils.lerp(s.viseme_E, eTarget, dt * speed);
    s.viseme_U = THREE.MathUtils.lerp(s.viseme_U, uTarget, dt * speed);
    s.mouthSmile = THREE.MathUtils.lerp(s.mouthSmile, smileTarget, dt * 6);
    s.eyeBlinkLeft = THREE.MathUtils.lerp(s.eyeBlinkLeft, blinkTarget, dt * 28);
    s.eyeBlinkRight = THREE.MathUtils.lerp(s.eyeBlinkRight, blinkTarget, dt * 28);

    for (let i = 0; i < indexedMorphs.length; i++) {
      const m = indexedMorphs[i];
      const inf = m.influences;
      if (m.isEyelid) {
        m.mesh.visible = s.eyeBlinkLeft > 0.02 || s.eyeBlinkRight > 0.02;
      }
      if (m.isMouth) {
        m.mesh.visible = s.jawOpen > 0.035;
      }
      if (m.jawOpen !== -1) inf[m.jawOpen] = s.jawOpen;
      if (m.viseme_aa !== -1) inf[m.viseme_aa] = s.viseme_aa;
      if (m.viseme_O !== -1) inf[m.viseme_O] = s.viseme_O;
      if (m.viseme_E !== -1) inf[m.viseme_E] = s.viseme_E;
      if (m.viseme_U !== -1) inf[m.viseme_U] = s.viseme_U;
      if (m.mouthSmile !== -1) inf[m.mouthSmile] = s.mouthSmile;
      if (m.eyeBlinkLeft !== -1) inf[m.eyeBlinkLeft] = s.eyeBlinkLeft;
      if (m.eyeBlinkRight !== -1) inf[m.eyeBlinkRight] = s.eyeBlinkRight;
    }
  });

  return (
    <group ref={groupRef}>
      <group ref={modelOffsetRef} position={[0, -1.43, 0]}>
        <primitive object={clonedScene} />
      </group>
    </group>
  );
}

useGLTF.preload(MODEL_PATH, DRACO_PATH);

export default function TalkingAvatar({
  minimal = false,
  promptCameraOnActive = false,
}: {
  minimal?: boolean;
  promptCameraOnActive?: boolean;
} = {}) {
  const { lang, setLang } = useSiteLanguage();
  const langRef = useRef<LangCode>(lang);
  langRef.current = lang;
  const t = TRANSLATIONS[lang];
  const [isPlayingIntro, setIsPlayingIntro] = useState(false);
  const [question, setQuestion] = useState("");
  const [reply, setReply] = useState<string | null>(null);
  const [isThinking, setIsThinking] = useState(false);
  const [isTalkingReply, setIsTalkingReply] = useState(false);
  const [showCameraModal, setShowCameraModal] = useState(false);
  const promptedCameraRef = useRef(false);

  // Only prompt for camera & microphone when the user actually reaches the final Live AI section
  useEffect(() => {
    if (minimal || !promptCameraOnActive || promptedCameraRef.current) return;
    promptedCameraRef.current = true;
    const timer = setTimeout(() => {
      setShowCameraModal(true);
    }, 350);
    return () => clearTimeout(timer);
  }, [minimal, promptCameraOnActive]);
  const [isSoftwareGl, setIsSoftwareGl] = useState(false);
  const [isInView, setIsInView] = useState(true);
  const [isTabVisible, setIsTabVisible] = useState(true);
  const [isRateLimited, setIsRateLimited] = useState(false);
  const [voiceRateLimited, setVoiceRateLimited] = useState(false);
  const [rateNoticeDismissed, setRateNoticeDismissed] = useState(false);

  const markVoiceRateLimited = () => {
    if (typeof window !== "undefined") {
      (
        window as Window & { __portfolioVoiceRateLimited?: boolean }
      ).__portfolioVoiceRateLimited = true;
    }
    setVoiceRateLimited(true);
    setRateNoticeDismissed(false);
  };

  const containerRef = useRef<HTMLDivElement | null>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const introAudioElRef = useRef<HTMLAudioElement | null>(null);
  const introMediaSrcRef = useRef<MediaElementAudioSourceNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeAbortRef = useRef<AbortController | null>(null);
  const playbackSessionRef = useRef<number>(0);
  const replyDismissedSessionRef = useRef<number>(-1);
  const revealRafRef = useRef<number | null>(null);
  const autoCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const soundEnabledRef = useRef<boolean>(false);
  const isThinkingRef = useRef<boolean>(false);
  isThinkingRef.current = isThinking;
  const historyRef = useRef<Array<{ role: "user" | "assistant"; content: string }>>([]);

  // Fire-and-forget background warmup for Modal TTS without blocking the 3D avatar
  useEffect(() => {
    void requestModalWarmup();
  }, []);

  // Duck background music whenever the avatar speaks its intro or AI reply
  useEffect(() => {
    if (minimal) return;
    const isSpeaking = isPlayingIntro || isTalkingReply;
    window.dispatchEvent(
      new CustomEvent("portfolio:voice-speaking", {
        detail: { active: isSpeaking, source: "avatar" },
      })
    );
  }, [minimal, isPlayingIntro, isTalkingReply]);

  useEffect(() => {
    if (minimal) return;
    return () => {
      window.dispatchEvent(
        new CustomEvent("portfolio:voice-speaking", {
          detail: { active: false, source: "avatar" },
        })
      );
    };
  }, [minimal]);

  useEffect(() => {
    const updatePointer = (clientX: number, clientY: number) => {
      const rect = containerRef.current?.getBoundingClientRect();
      const cx = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
      const cy = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;
      const halfW = Math.max(window.innerWidth * 0.5, 1);
      const halfH = Math.max(window.innerHeight * 0.5, 1);
      pointerRef.current.x = THREE.MathUtils.clamp((clientX - cx) / halfW, -1, 1);
      pointerRef.current.y = THREE.MathUtils.clamp(-(clientY - cy) / halfH, -1, 1);
    };

    const handlePointerMove = (e: PointerEvent) => {
      updatePointer(e.clientX, e.clientY);
    };

    const handleMouseLeave = () => {
      pointerRef.current.x = 0;
      pointerRef.current.y = 0;
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.addEventListener("mouseleave", handleMouseLeave);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("mouseleave", handleMouseLeave);
    };
  }, []);

  const clearTextTimers = () => {
    if (revealRafRef.current !== null) {
      cancelAnimationFrame(revealRafRef.current);
      revealRafRef.current = null;
    }
    if (autoCloseTimerRef.current !== null) {
      clearTimeout(autoCloseTimerRef.current);
      autoCloseTimerRef.current = null;
    }
  };

  const setReplyIfVisible = (sessionId: number, text: string | null) => {
    if (playbackSessionRef.current !== sessionId) return;
    if (text !== null && replyDismissedSessionRef.current === sessionId) return;
    setReply(text);
  };

  const scheduleReplyAutoClose = (sessionId: number, delayMs = 4000) => {
    if (autoCloseTimerRef.current !== null) {
      clearTimeout(autoCloseTimerRef.current);
    }
    autoCloseTimerRef.current = setTimeout(() => {
      autoCloseTimerRef.current = null;
      if (playbackSessionRef.current === sessionId) {
        setReply(null);
      }
    }, delayMs);
  };

  // Paint reply text smoothly in lockstep with the Web Audio clock so words
  // appear as the avatar actually speaks them (works for both PCM streams and full buffers).
  const startAudioTextSync = (params: {
    ctx: AudioContext;
    sessionId: number;
    text: string;
    getTiming: () => {
      startAt: number;
      endAt: number;
      streamFinished: boolean;
    };
    onFirstPaint?: () => void;
    onProgress: (visible: string) => void;
  }) => {
    const { ctx, sessionId, text, getTiming, onFirstPaint, onProgress } = params;
    if (!text) return () => {};

    if (revealRafRef.current !== null) {
      cancelAnimationFrame(revealRafRef.current);
      revealRafRef.current = null;
    }

    let progress = 0;
    let lastCharCount = 0;
    let lastCtxTime: number | null = null;
    let paintedOnce = false;
    let stopped = false;

    const tick = () => {
      if (stopped || playbackSessionRef.current !== sessionId) {
        revealRafRef.current = null;
        return;
      }

      const now = ctx.currentTime;
      const { startAt, endAt, streamFinished } = getTiming();

      if (now < startAt) {
        revealRafRef.current = requestAnimationFrame(tick);
        return;
      }

      if (!paintedOnce) {
        paintedOnce = true;
        onFirstPaint?.();
      }

      const dt =
        lastCtxTime === null ? 0 : Math.max(0, Math.min(now - lastCtxTime, 0.1));
      lastCtxTime = now;

      const elapsed = Math.max(0, now - startAt);
      const visualEndAt = Math.max(startAt + 0.2, endAt - 0.08);

      if (streamFinished) {
        const remainingAudio = visualEndAt - now;
        if (remainingAudio <= 0.02) {
          progress = 1;
        } else if (dt > 0) {
          const remainingProgress = Math.max(0, 1 - progress);
          progress = Math.min(
            1,
            progress + (remainingProgress / remainingAudio) * dt
          );
        } else {
          const totalDur = Math.max(visualEndAt - startAt, 0.2);
          progress = Math.max(progress, Math.min(1, elapsed / totalDur));
        }
      } else {
        // Live PCM stream: pace at natural speech speed (~15 chars/sec) until total duration is known
        const estTotal = Math.max(text.length / 15, endAt - startAt + 0.35, 0.45);
        const target = Math.min(0.92, elapsed / estTotal);
        progress = Math.max(progress, target);
      }

      const charCount = Math.max(
        1,
        Math.min(text.length, Math.round(progress * text.length))
      );
      if (charCount !== lastCharCount) {
        lastCharCount = charCount;
        onProgress(text.slice(0, charCount));
      }

      if (progress < 1) {
        revealRafRef.current = requestAnimationFrame(tick);
      } else {
        revealRafRef.current = null;
      }
    };

    revealRafRef.current = requestAnimationFrame(tick);

    return (flushFull: boolean) => {
      stopped = true;
      if (revealRafRef.current !== null) {
        cancelAnimationFrame(revealRafRef.current);
        revealRafRef.current = null;
      }
      if (flushFull && playbackSessionRef.current === sessionId) {
        if (!paintedOnce) {
          paintedOnce = true;
          onFirstPaint?.();
        }
        if (lastCharCount < text.length) {
          lastCharCount = text.length;
          onProgress(text);
        }
      }
    };
  };

  // Keep one persistent unlocked AudioContext alive across turns so subsequent
  // hands-free voice replies never hit browser autoplay restrictions.
  const ensureUnlockedAudioEngine = async (): Promise<{
    ctx: AudioContext;
    analyser: AnalyserNode;
  } | null> => {
    if (typeof window === "undefined") return null;
    try {
      let ctx = audioCtxRef.current;
      if (!ctx || ctx.state === "closed") {
        const AudioCtxCtor =
          window.AudioContext ||
          (window as Window & { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtxCtor) return null;
        ctx = new AudioCtxCtor();
        audioCtxRef.current = ctx;
      }

      let analyser = analyserRef.current;
      if (!analyser || analyser.context !== ctx) {
        analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.65;
        analyser.connect(ctx.destination);
        analyserRef.current = analyser;
      }

      if (ctx.state === "suspended") {
        await ctx.resume();
      }
      return { ctx, analyser };
    } catch {
      return null;
    }
  };

  const stopAudioEngine = () => {
    playbackSessionRef.current += 1;
    clearTextTimers();
    if (activeAbortRef.current) {
      activeAbortRef.current.abort();
      activeAbortRef.current = null;
    }
    if (introAudioElRef.current) {
      try {
        introAudioElRef.current.pause();
        introAudioElRef.current.currentTime = 0;
      } catch {
        // ignore
      }
    }
    if (activeSourceRef.current) {
      try {
        activeSourceRef.current.onended = null;
        activeSourceRef.current.stop();
        activeSourceRef.current.disconnect();
      } catch {
        // already stopped
      }
      activeSourceRef.current = null;
    }
    for (const src of activeSourcesRef.current) {
      try {
        src.onended = null;
        src.stop();
        src.disconnect();
      } catch {
        // already stopped
      }
    }
    activeSourcesRef.current.clear();
    nextStartTimeRef.current = 0;
    setIsPlayingIntro(false);
    setIsTalkingReply(false);
  };

  const scheduleAudioBuffer = (
    engine: { ctx: AudioContext; analyser: AnalyserNode },
    decoded: AudioBuffer,
    sessionId: number,
    onStart?: () => void
  ): { startAt: number; endAt: number; ended: Promise<void> } => {
    if (playbackSessionRef.current !== sessionId) {
      const now = engine.ctx.currentTime;
      return { startAt: now, endAt: now, ended: Promise.resolve() };
    }
    const now = engine.ctx.currentTime;
    const startAt = Math.max(now + 0.02, nextStartTimeRef.current);
    const endAt = startAt + decoded.duration;
    nextStartTimeRef.current = endAt;

    const source = engine.ctx.createBufferSource();
    source.buffer = decoded;
    source.connect(engine.analyser);
    activeSourcesRef.current.add(source);
    activeSourceRef.current = source;

    const ended = new Promise<void>((resolve) => {
      source.onended = () => {
        activeSourcesRef.current.delete(source);
        if (activeSourceRef.current === source) {
          activeSourceRef.current = null;
        }
        try {
          source.disconnect();
        } catch {
          // ignore
        }
        resolve();
      };
      setIsPlayingIntro(true);
      setIsTalkingReply(true);
      source.start(startAt);
      onStart?.();
    });

    return { startAt, endAt, ended };
  };

  const playPcmStream = async (
    body: ReadableStream<Uint8Array>,
    sampleRate: number,
    sessionId: number,
    onStart?: () => void,
    syncText?: { text: string; onProgress: (visible: string) => void }
  ): Promise<boolean> => {
    const engine = await ensureUnlockedAudioEngine();
    if (!engine || playbackSessionRef.current !== sessionId) return false;
    if (engine.ctx.state === "suspended") {
      await Promise.race([
        engine.ctx.resume().catch(() => {}),
        new Promise((r) => setTimeout(r, 250)),
      ]);
    }
    if (engine.ctx.state !== "running") {
      return false;
    }

    const reader = body.getReader();
    let carryByte: number | null = null;
    let playedAny = false;
    const pendingEnded: Promise<void>[] = [];
    let firstStartAt = 0;
    let scheduledEndAt = 0;
    let streamFinished = false;
    let stopSync: ((flushFull: boolean) => void) | null = null;

    try {
      while (playbackSessionRef.current === sessionId) {
        const { value, done } = await reader.read();
        if (done) break;
        if (!value || value.byteLength === 0) continue;

        let chunk: Uint8Array;
        if (carryByte !== null) {
          chunk = new Uint8Array(value.byteLength + 1);
          chunk[0] = carryByte;
          chunk.set(value, 1);
          carryByte = null;
        } else {
          chunk = value;
        }

        if (chunk.byteLength % 2 === 1) {
          carryByte = chunk[chunk.byteLength - 1];
          chunk = chunk.subarray(0, chunk.byteLength - 1);
        }
        if (chunk.byteLength < 2) continue;

        const sampleCount = chunk.byteLength / 2;
        const view = new DataView(chunk.buffer, chunk.byteOffset, chunk.byteLength);
        const audioBuf = engine.ctx.createBuffer(1, sampleCount, sampleRate);
        const ch = audioBuf.getChannelData(0);
        for (let i = 0; i < sampleCount; i++) {
          ch[i] = view.getInt16(i * 2, true) / 32768;
        }

        const scheduled = scheduleAudioBuffer(
          engine,
          audioBuf,
          sessionId,
          syncText ? undefined : onStart
        );
        if (!playedAny) {
          playedAny = true;
          firstStartAt = scheduled.startAt;
          scheduledEndAt = scheduled.endAt;
          if (syncText) {
            stopSync = startAudioTextSync({
              ctx: engine.ctx,
              sessionId,
              text: syncText.text,
              getTiming: () => ({
                startAt: firstStartAt,
                endAt: scheduledEndAt,
                streamFinished,
              }),
              onFirstPaint: onStart,
              onProgress: syncText.onProgress,
            });
          }
        } else {
          scheduledEndAt = scheduled.endAt;
        }
        pendingEnded.push(scheduled.ended);
      }
    } finally {
      reader.releaseLock();
      streamFinished = true;
    }

    if (pendingEnded.length > 0 && playbackSessionRef.current === sessionId) {
      await Promise.all(pendingEnded);
    }
    stopSync?.(playedAny);
    return playedAny;
  };

  const playAudioBuffer = async (
    rawBuffer: ArrayBuffer,
    sessionId: number,
    onStart?: () => void,
    onComplete?: () => void,
    syncText?: { text: string; onProgress: (visible: string) => void }
  ): Promise<boolean> => {
    const engine = await ensureUnlockedAudioEngine();
    if (!engine || playbackSessionRef.current !== sessionId) {
      return false;
    }

    const decoded = await engine.ctx.decodeAudioData(rawBuffer.slice(0));
    if (playbackSessionRef.current !== sessionId) {
      return false;
    }

    if (engine.ctx.state === "suspended") {
      await Promise.race([
        engine.ctx.resume().catch(() => {}),
        new Promise((r) => setTimeout(r, 250)),
      ]);
    }
    if (engine.ctx.state !== "running") {
      return false;
    }

    const source = engine.ctx.createBufferSource();
    source.buffer = decoded;
    source.connect(engine.analyser);

    const startAt = engine.ctx.currentTime + 0.01;
    const endAt = startAt + decoded.duration;
    const stopSync = syncText
      ? startAudioTextSync({
          ctx: engine.ctx,
          sessionId,
          text: syncText.text,
          getTiming: () => ({
            startAt,
            endAt,
            streamFinished: true,
          }),
          onFirstPaint: onStart,
          onProgress: syncText.onProgress,
        })
      : null;

    source.onended = () => {
      stopSync?.(true);
      if (activeSourceRef.current === source) {
        activeSourceRef.current = null;
      }
      try {
        source.disconnect();
      } catch {
        // ignore
      }
      if (playbackSessionRef.current === sessionId) {
        setIsPlayingIntro(false);
        setIsTalkingReply(false);
        onComplete?.();
      }
    };

    activeSourceRef.current = source;
    setIsPlayingIntro(true);
    source.start(startAt);
    if (!syncText) {
      onStart?.();
    }
    return true;
  };

  const startIntro = async (selectedLang: LangCode = lang): Promise<boolean> => {
    if (!soundEnabledRef.current) return false;
    stopAudioEngine();
    const sessionId = playbackSessionRef.current;
    try {
      if (!introAudioElRef.current) {
        const el = new Audio();
        el.crossOrigin = "anonymous";
        el.preload = "auto";
        introAudioElRef.current = el;
      }
      const el = introAudioElRef.current;
      el.volume = 1.0;

      // Resume AudioContext if present, and ONLY attach MediaElementSource once running
      // so a suspended context never silences the welcome intro (same pattern as CaseStudyCarousel3D).
      const ctx = audioCtxRef.current;
      if (ctx?.state === "suspended") {
        await Promise.race([
          ctx.resume().catch(() => {}),
          new Promise((r) => setTimeout(r, 200)),
        ]);
      }
      if (
        audioCtxRef.current &&
        analyserRef.current &&
        !introMediaSrcRef.current &&
        audioCtxRef.current.state === "running"
      ) {
        try {
          const srcNode = audioCtxRef.current.createMediaElementSource(el);
          srcNode.connect(analyserRef.current);
          introMediaSrcRef.current = srcNode;
        } catch {
          // ignore if already connected
        }
      }

      const src = `/sounds/intro_${selectedLang}.wav?v=clean2`;
      if (!el.src.endsWith(src)) {
        el.src = src;
      } else {
        el.currentTime = 0;
      }
      el.preservesPitch = true;
      el.playbackRate = 1.12;
      el.onended = () => {
        if (playbackSessionRef.current === sessionId) {
          setIsPlayingIntro(false);
        }
      };
      el.onerror = () => {
        if (playbackSessionRef.current === sessionId) {
          setIsPlayingIntro(false);
        }
      };

      await el.play();
      if (playbackSessionRef.current !== sessionId) {
        el.pause();
        return false;
      }
      // Now that we're inside a permitted playback state, ensure analyser is connected for lip-sync
      const engine = await ensureUnlockedAudioEngine();
      if (engine && engine.ctx.state === "running" && !introMediaSrcRef.current) {
        try {
          const srcNode = engine.ctx.createMediaElementSource(el);
          srcNode.connect(engine.analyser);
          introMediaSrcRef.current = srcNode;
        } catch {
          // ignore
        }
      }
      setIsPlayingIntro(true);
      return true;
    } catch {
      if (playbackSessionRef.current === sessionId) {
        stopAudioEngine();
      }
      return false;
    }
  };

  const playIntro = async (selectedLang: LangCode = lang) => {
    if (isPlayingIntro && selectedLang === lang) {
      stopAudioEngine();
      return;
    }
    await startIntro(selectedLang);
  };

  const fetchSentenceAudio = async (
    text: string,
    bcp47: string,
    sessionId: number,
    signal?: AbortSignal
  ): Promise<
    | { kind: "stream"; body: ReadableStream<Uint8Array>; sampleRate: number }
    | {
        kind: "buffer";
        engine: { ctx: AudioContext; analyser: AnalyserNode };
        decoded: AudioBuffer;
      }
    | null
  > => {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 90000);
      const onParentAbort = () => controller.abort();
      signal?.addEventListener("abort", onParentAbort, { once: true });

      const ttsRes = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, bcp47, stream: true }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      signal?.removeEventListener("abort", onParentAbort);

      if (ttsRes.status === 429) {
        markVoiceRateLimited();
        return null;
      }

      if (!ttsRes.ok || !soundEnabledRef.current || playbackSessionRef.current !== sessionId) {
        return null;
      }

      const contentType = ttsRes.headers.get("content-type") || "";
      if (contentType.includes("application/octet-stream") && ttsRes.body) {
        const sampleRate = Number(ttsRes.headers.get("x-sample-rate")) || 44100;
        return { kind: "stream", body: ttsRes.body, sampleRate };
      }

      const rawBuffer = await ttsRes.arrayBuffer();
      if (!soundEnabledRef.current || playbackSessionRef.current !== sessionId) {
        return null;
      }
      const engine = await ensureUnlockedAudioEngine();
      if (!engine || playbackSessionRef.current !== sessionId) {
        return null;
      }
      const decoded = await engine.ctx.decodeAudioData(rawBuffer.slice(0));
      if (playbackSessionRef.current !== sessionId) {
        return null;
      }
      return { kind: "buffer", engine, decoded };
    } catch {
      return null;
    }
  };

  const speakReply = async (
    text: string,
    bcp47: string,
    onSpeakStart: () => void,
    options?: {
      sessionId?: number;
      signal?: AbortSignal;
      keepAlive?: boolean;
      onTextProgress?: (visible: string) => void;
    }
  ): Promise<boolean> => {
    const sessionId = options?.sessionId ?? playbackSessionRef.current;
    const keepAlive = options?.keepAlive ?? false;
    const syncText = options?.onTextProgress
      ? { text, onProgress: options.onTextProgress }
      : undefined;
    let started = false;
    const triggerStart = () => {
      if (started) return;
      started = true;
      onSpeakStart();
    };

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 90000);
      const onParentAbort = () => controller.abort();
      options?.signal?.addEventListener("abort", onParentAbort, { once: true });

      const ttsRes = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, bcp47, stream: true }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      options?.signal?.removeEventListener("abort", onParentAbort);

      if (ttsRes.status === 429) {
        markVoiceRateLimited();
        triggerStart();
        return false;
      }

      if (!soundEnabledRef.current || playbackSessionRef.current !== sessionId) {
        triggerStart();
        return false;
      }

      if (ttsRes.ok) {
        const contentType = ttsRes.headers.get("content-type") || "";
        if (contentType.includes("application/octet-stream") && ttsRes.body) {
          const sampleRate = Number(ttsRes.headers.get("x-sample-rate")) || 44100;
          const played = await playPcmStream(
            ttsRes.body,
            sampleRate,
            sessionId,
            triggerStart,
            syncText
          );
          if (played) {
            if (!keepAlive && playbackSessionRef.current === sessionId) {
              setIsPlayingIntro(false);
              setIsTalkingReply(false);
              scheduleReplyAutoClose(sessionId);
            }
            triggerStart();
            return true;
          }
        }

        const rawBuffer = await ttsRes.arrayBuffer();
        if (!soundEnabledRef.current || playbackSessionRef.current !== sessionId) {
          triggerStart();
          return false;
        }
        if (keepAlive) {
          const engine = await ensureUnlockedAudioEngine();
          if (engine && playbackSessionRef.current === sessionId) {
            const decoded = await engine.ctx.decodeAudioData(rawBuffer.slice(0));
            const scheduled = scheduleAudioBuffer(
              engine,
              decoded,
              sessionId,
              syncText ? undefined : triggerStart
            );
            const stopSync = syncText
              ? startAudioTextSync({
                  ctx: engine.ctx,
                  sessionId,
                  text: syncText.text,
                  getTiming: () => ({
                    startAt: scheduled.startAt,
                    endAt: scheduled.endAt,
                    streamFinished: true,
                  }),
                  onFirstPaint: triggerStart,
                  onProgress: syncText.onProgress,
                })
              : null;
            await scheduled.ended;
            stopSync?.(true);
            triggerStart();
            return true;
          }
        } else {
          const played = await playAudioBuffer(
            rawBuffer,
            sessionId,
            triggerStart,
            () => {
              scheduleReplyAutoClose(sessionId);
            },
            syncText
          );
          if (played) {
            triggerStart();
            return true;
          }
        }
      }
    } catch {
      // Never fall back to the default robotic browser voice; reveal reply silently if cloned voice fails
    }

    triggerStart();
    return false;
  };

  const submitQuestion = async (rawQuestion: string) => {
    const q = rawQuestion.trim();
    if (!q) return;

    // Barge-in: cancel any active speech or in-flight LLM/TTS request immediately
    void ensureUnlockedAudioEngine();
    stopAudioEngine();
    const sessionId = playbackSessionRef.current;
    const abortController = new AbortController();
    activeAbortRef.current = abortController;

    setReply(null);
    setIsThinking(true);
    isThinkingRef.current = true;

    let streamBcp47 = "en-US";
    let streamedReply = "";
    let revealedPrefix = "";
    let spokeAnyAudio = false;
    let fetchChain: Promise<void> = Promise.resolve();
    let playChain: Promise<void> = Promise.resolve();
    const pendingPlays: Promise<void>[] = [];
    let queuedSentences = 0;

    const enqueueSentence = (sentence: string, bcp47: string) => {
      if (!soundEnabledRef.current || playbackSessionRef.current !== sessionId) {
        return;
      }
      const cleanSentence = sentence.trim();
      if (!cleanSentence) return;
      queuedSentences += 1;

      // For streaming PCM responses (sglang-omni TTFB ~0.35s, RTF < 1.0), wait until
      // the full stream finishes playing before advancing to the next clause so we never
      // overlap two live streams on the single GPU worker or drop trailing audio.
      fetchChain = fetchChain.then(async () => {
        if (playbackSessionRef.current !== sessionId) return;
        const result = await fetchSentenceAudio(
          cleanSentence,
          bcp47,
          sessionId,
          abortController.signal
        );
        if (playbackSessionRef.current !== sessionId) return;

        const playPromise = playChain.then(async () => {
          if (playbackSessionRef.current !== sessionId) return;
          setIsThinking(false);
          isThinkingRef.current = false;

          if (result?.kind === "stream") {
            const played = await playPcmStream(
              result.body,
              result.sampleRate,
              sessionId,
              undefined,
              {
                text: cleanSentence,
                onProgress: (visibleSentence) => {
                  const combined = revealedPrefix
                    ? `${revealedPrefix} ${visibleSentence}`
                    : visibleSentence;
                  setReplyIfVisible(sessionId, combined);
                },
              }
            );
            if (played) spokeAnyAudio = true;
          } else if (result?.kind === "buffer") {
            spokeAnyAudio = true;
            if (result.engine.ctx.state === "suspended") {
              await result.engine.ctx.resume();
            }
            const scheduled = scheduleAudioBuffer(
              result.engine,
              result.decoded,
              sessionId
            );
            const stopSync = startAudioTextSync({
              ctx: result.engine.ctx,
              sessionId,
              text: cleanSentence,
              getTiming: () => ({
                startAt: scheduled.startAt,
                endAt: scheduled.endAt,
                streamFinished: true,
              }),
              onProgress: (visibleSentence) => {
                const combined = revealedPrefix
                  ? `${revealedPrefix} ${visibleSentence}`
                  : visibleSentence;
                setReplyIfVisible(sessionId, combined);
              },
            });
            await scheduled.ended;
            stopSync(true);
          }

          if (playbackSessionRef.current !== sessionId) return;
          revealedPrefix = revealedPrefix
            ? `${revealedPrefix} ${cleanSentence}`
            : cleanSentence;
          setReplyIfVisible(sessionId, revealedPrefix);
        });
        playChain = playPromise;
        pendingPlays.push(playPromise);

        if (result?.kind === "stream") {
          await playPromise;
        }
      });
    };

    try {
      const res = await fetch("/api/talk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: q,
          history: historyRef.current.slice(-6),
          stream: true,
        }),
        signal: abortController.signal,
      });

      if (res.status === 429) {
        setIsRateLimited(true);
        setRateNoticeDismissed(false);
        setReply(t.avatar.rateLimitError);
        return;
      }

      const contentType = res.headers.get("content-type") || "";
      if (res.ok && contentType.includes("text/event-stream") && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (playbackSessionRef.current === sessionId) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const events = buffer.split("\n\n");
          buffer = events.pop() || "";

          for (const rawEvent of events) {
            let eventName = "message";
            let dataStr = "";
            for (const line of rawEvent.split("\n")) {
              if (line.startsWith("event:")) {
                eventName = line.slice(6).trim();
              } else if (line.startsWith("data:")) {
                dataStr += line.slice(5).trim();
              }
            }
            if (!dataStr) continue;
            let payload: {
              bcp47?: string;
              lang?: string;
              text?: string;
              reply?: string;
            };
            try {
              payload = JSON.parse(dataStr);
            } catch {
              continue;
            }

            if (eventName === "meta" && payload.bcp47) {
              streamBcp47 = payload.bcp47;
              const detectedLang: LangCode =
                payload.lang === "es" || payload.lang === "fr" ? payload.lang : "en";
              setLang(detectedLang);
            } else if (eventName === "delta" && payload.text) {
              streamedReply += payload.text;
              // When sound is muted, stream text immediately; when sound is on, paint in sync with speech
              if (!soundEnabledRef.current) {
                setReplyIfVisible(sessionId, streamedReply);
                setIsThinking(false);
                isThinkingRef.current = false;
              }
            } else if (eventName === "sentence" && payload.text) {
              enqueueSentence(payload.text, payload.bcp47 || streamBcp47);
            } else if (eventName === "done") {
              const finalText = (payload.reply || streamedReply).trim();
              if (finalText) {
                historyRef.current = [
                  ...historyRef.current.slice(-4),
                  { role: "user", content: q },
                  { role: "assistant", content: finalText },
                ];
                if (!soundEnabledRef.current || queuedSentences === 0) {
                  setReplyIfVisible(sessionId, finalText);
                  setIsThinking(false);
                  isThinkingRef.current = false;
                }
              }
            }
          }
        }

        if (queuedSentences > 0) {
          await fetchChain;
          await Promise.all(pendingPlays);
        }
        if (playbackSessionRef.current === sessionId) {
          setIsPlayingIntro(false);
          setIsTalkingReply(false);
          if (spokeAnyAudio) {
            scheduleReplyAutoClose(sessionId);
          }
        }
        return;
      }

      const data = await res.json();
      if (res.ok && data?.reply) {
        const detectedLang: LangCode =
          data.lang === "es" || data.lang === "fr" ? data.lang : "en";
        setLang(detectedLang);
        historyRef.current = [
          ...historyRef.current.slice(-4),
          { role: "user", content: q },
          { role: "assistant", content: data.reply },
        ];
        if (soundEnabledRef.current) {
          const played = await speakReply(
            data.reply,
            data.bcp47 || "en-US",
            () => {
              if (playbackSessionRef.current === sessionId) {
                setIsThinking(false);
                isThinkingRef.current = false;
              }
            },
            {
              sessionId,
              signal: abortController.signal,
              onTextProgress: (visible) => setReplyIfVisible(sessionId, visible),
            }
          );
          if (!played && playbackSessionRef.current === sessionId) {
            setReplyIfVisible(sessionId, data.reply);
          }
        } else {
          setReplyIfVisible(sessionId, data.reply);
        }
      } else {
        setReply(t.avatar.serviceError);
      }
    } catch (err) {
      if ((err as Error)?.name === "AbortError") {
        return;
      }
      setReply(t.avatar.connectionError);
    } finally {
      if (activeAbortRef.current === abortController) {
        activeAbortRef.current = null;
      }
      if (playbackSessionRef.current === sessionId) {
        setIsThinking(false);
        isThinkingRef.current = false;
      }
    }
  };

  const submitAudioQuestion = async (wavBase64: string) => {
    if (!wavBase64 || isThinkingRef.current || isRateLimited) return;

    stopAudioEngine();
    const sessionId = playbackSessionRef.current;
    setReply(null);
    setIsThinking(true);
    isThinkingRef.current = true;

    try {
      const res = await fetch("/api/talk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audioBase64: wavBase64,
          audioFormat: "wav",
          history: historyRef.current.slice(-6),
        }),
      });
      if (res.status === 429) {
        setIsRateLimited(true);
        setRateNoticeDismissed(false);
        setReply(t.avatar.rateLimitError);
        return;
      }
      let data: {
        ignored?: boolean;
        reply?: string;
        lang?: string;
        bcp47?: string;
        transcript?: string;
      } | null = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }
      if (res.ok && data?.ignored) {
        return;
      }
      if (res.ok && data?.reply) {
        const detectedLang: LangCode =
          data.lang === "es" || data.lang === "fr" ? data.lang : "en";
        setLang(detectedLang);
        historyRef.current = [
          ...historyRef.current.slice(-4),
          {
            role: "user",
            content:
              typeof data.transcript === "string" && data.transcript.trim()
                ? data.transcript.trim()
                : "(voice question)",
          },
          { role: "assistant", content: data.reply },
        ];
        if (soundEnabledRef.current) {
          const played = await speakReply(
            data.reply,
            data.bcp47 || "en-US",
            () => {
              if (playbackSessionRef.current === sessionId) {
                setIsThinking(false);
                isThinkingRef.current = false;
              }
            },
            {
              sessionId,
              onTextProgress: (visible) => setReplyIfVisible(sessionId, visible),
            }
          );
          if (!played && playbackSessionRef.current === sessionId) {
            setReplyIfVisible(sessionId, data.reply);
          }
        } else {
          setReplyIfVisible(sessionId, data.reply);
        }
      } else {
        setReply(t.avatar.serviceError);
      }
    } catch {
      setReply(t.avatar.connectionError);
    } finally {
      if (playbackSessionRef.current === sessionId) {
        setIsThinking(false);
        isThinkingRef.current = false;
      }
    }
  };

  const askAvatar = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = question.trim();
    if (!q || isThinkingRef.current) return;
    void ensureUnlockedAudioEngine();
    setQuestion("");
    await submitQuestion(q);
  };

  const submitAudioQuestionRef = useRef(submitAudioQuestion);
  submitAudioQuestionRef.current = submitAudioQuestion;

  const { startInterview, isListening } = useCameraInterview({
    isAvatarBusy:
      isThinking ||
      isPlayingIntro ||
      isTalkingReply ||
      isRateLimited,
    onAudioQuestion: (wavBase64) => {
      void submitAudioQuestionRef.current(wavBase64);
    },
  });

  const handleAcceptCamera = async () => {
    // Unlock the persistent AudioContext inside this click gesture so all
    // subsequent hands-free voice replies play with the recorded voice.
    void ensureUnlockedAudioEngine();
    soundEnabledRef.current = true;
    window.dispatchEvent(
      new CustomEvent("portfolio:set-sound", {
        detail: { enabled: true, playWelcome: false },
      })
    );
    await startInterview();
    setShowCameraModal(false);
  };

  const startIntroRef = useRef(startIntro);
  startIntroRef.current = startIntro;
  const welcomePlayedRef = useRef(false);
  const stopAudioEngineRef = useRef(stopAudioEngine);
  stopAudioEngineRef.current = stopAudioEngine;
  const ensureUnlockedAudioEngineRef = useRef(ensureUnlockedAudioEngine);
  ensureUnlockedAudioEngineRef.current = ensureUnlockedAudioEngine;

  // Auto-play pre-recorded welcome message immediately on arrival (Bento only),
  // matching CaseStudyCarousel3D's exact autoplay + first-gesture retry pattern.
  useEffect(() => {
    if (welcomePlayedRef.current || !minimal) return;
    let cancelled = false;
    let introStoppedByScene = false;

    const tryPlayWelcome = async () => {
      if (cancelled || introStoppedByScene || welcomePlayedRef.current || !soundEnabledRef.current) return;
      const played = await startIntroRef.current(langRef.current);
      if (played && !cancelled) {
        welcomePlayedRef.current = true;
        cleanupListeners();
      }
    };

    const onGesture = () => {
      void tryPlayWelcome();
    };

    const onStopIntro = () => {
      introStoppedByScene = true;
      welcomePlayedRef.current = true;
      stopAudioEngineRef.current();
      cleanupListeners();
    };

    const cleanupListeners = () => {
      window.removeEventListener("pointerdown", onGesture, true);
      window.removeEventListener("keydown", onGesture, true);
      window.removeEventListener("touchstart", onGesture, true);
      window.removeEventListener("click", onGesture, true);
    };

    const timer = setTimeout(() => {
      void tryPlayWelcome();
    }, 250);

    window.addEventListener("pointerdown", onGesture, { capture: true, passive: true });
    window.addEventListener("keydown", onGesture, { capture: true, passive: true });
    window.addEventListener("touchstart", onGesture, { capture: true, passive: true });
    window.addEventListener("click", onGesture, { capture: true, passive: true });
    window.addEventListener("story-stop-intro", onStopIntro);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      cleanupListeners();
      window.removeEventListener("story-stop-intro", onStopIntro);
    };
  }, [lang, minimal]);

  const playAudioBufferRef = useRef(playAudioBuffer);
  playAudioBufferRef.current = playAudioBuffer;

  // Allow case study "Listen" buttons to narrate through the main 3D avatar
  useEffect(() => {
    const onPresenterPlay = async (e: Event) => {
      const section = (e as CustomEvent<{ section?: string }>).detail?.section;
      if (!section) return;
      const src =
        section === "welcome"
          ? `/sounds/intro_${lang}.wav`
          : `/sounds/${section.replace(/^case-/, "case_")}_${lang}.wav`;
      stopAudioEngineRef.current();
      const sessionId = playbackSessionRef.current;
      try {
        await ensureUnlockedAudioEngineRef.current();
        const res = await fetch(src);
        if (!res.ok) return;
        const buf = await res.arrayBuffer();
        await playAudioBufferRef.current(buf, sessionId);
      } catch {
        // ignore playback errors
      }
    };
    window.addEventListener("presenter-play", onPresenterPlay);
    return () => window.removeEventListener("presenter-play", onPresenterPlay);
  }, [lang]);

  useEffect(() => {
    setIsSoftwareGl(detectSoftwareWebGL());
    const rawSound = (window as Window & { __portfolioSoundEnabled?: boolean }).__portfolioSoundEnabled;
    soundEnabledRef.current = rawSound === undefined ? true : Boolean(rawSound);

    const handleVisibility = () => setIsTabVisible(!document.hidden);
    document.addEventListener("visibilitychange", handleVisibility);

    let observer: IntersectionObserver | null = null;
    if (containerRef.current && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry) setIsInView(entry.isIntersecting);
        },
        { threshold: 0.05 }
      );
      observer.observe(containerRef.current);
    }

    const handleSoundToggled = (event: Event) => {
      const detail = (
        event as CustomEvent<{ enabled?: boolean; playWelcome?: boolean }>
      ).detail;
      const isEnabled = Boolean(detail?.enabled);
      soundEnabledRef.current = isEnabled;

      if (isEnabled) {
        void ensureUnlockedAudioEngineRef.current();
      }

      if (isEnabled && detail?.playWelcome) {
        void startIntroRef.current(langRef.current);
      } else if (!isEnabled) {
        stopAudioEngineRef.current();
      }
    };

    window.addEventListener("portfolio:sound-toggled", handleSoundToggled);

    const win = window as Window & { __portfolioVoiceRateLimited?: boolean };
    if (win.__portfolioVoiceRateLimited) {
      setVoiceRateLimited(true);
    }
    const handleVoiceRateLimited = () => {
      setVoiceRateLimited(true);
      setRateNoticeDismissed(false);
    };
    window.addEventListener("portfolio:voice-rate-limited", handleVoiceRateLimited);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      observer?.disconnect();
      window.removeEventListener("portfolio:sound-toggled", handleSoundToggled);
      window.removeEventListener("portfolio:voice-rate-limited", handleVoiceRateLimited);
      stopAudioEngineRef.current();
      if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
        audioCtxRef.current.close().catch(() => {});
      }
      audioCtxRef.current = null;
      analyserRef.current = null;
    };
  }, []);

  const shouldRenderLoop = isInView && isTabVisible;

  return (
    <div ref={containerRef} className="relative h-full w-full">
      <div className="h-full w-full opacity-100 scale-100">
        <Canvas
          frameloop={shouldRenderLoop ? "always" : "never"}
          dpr={isSoftwareGl ? 1 : [1, 1.5]}
          camera={{ position: [0, 0, 1.72], fov: 32, near: 0.05, far: 15 }}
          gl={{
            alpha: true,
            antialias: !isSoftwareGl,
            powerPreference: "high-performance",
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.12,
          }}
          className="h-full w-full"
        >
          {/* Warm forest-clearing diffuse lighting (no heavy PMREM Environment compile pass needed) */}
          <ambientLight intensity={0.95} />
          <hemisphereLight args={["#f4f8ee", "#355c47", 1.8]} />
          <directionalLight position={[2.8, 3.0, 1.0]} intensity={0.82} color="#fff0c4" />
          <directionalLight position={[-2.5, 1.2, 1.0]} intensity={0.48} color="#a4ecc0" />
          <directionalLight position={[0, 1.8, -2.2]} intensity={0.55} />
          <Suspense fallback={null}>
            <AvatarModel
              analyserRef={analyserRef}
              pointerRef={pointerRef}
              audioDriven={isPlayingIntro}
              isTalkingReply={isTalkingReply}
            />
          </Suspense>
        </Canvas>
      </div>

      {/* Voice / live listening / thinking badge (top-right, no backdrop-blur over WebGL) */}
      {!minimal && (
        <div className="absolute top-3 right-3 z-50 flex items-center gap-1.5 opacity-100">
        <button
          type="button"
          onClick={() => {
            if (!isListening && !isThinking) {
              void playIntro(lang);
            }
          }}
          title={
            isListening
              ? t.avatar.listening
              : isThinking
              ? t.avatar.thinkingPlaceholder
              : isPlayingIntro
              ? t.avatar.stopIntroTitle
              : t.avatar.playIntroTitle
          }
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 shadow-sm transition ${
            isListening
              ? "bg-[#153a28]/95 text-[#b9f4cd] ring-[#78c796]/45 cursor-default"
              : isThinking
              ? "bg-[#2b2612]/95 text-[#f7e2a0] ring-[#e8c468]/45 cursor-wait"
              : "bg-[#102119]/90 text-[#edf5ee] ring-[#a7d4b3]/22 hover:bg-[#1a3629] cursor-pointer"
          }`}
        >
          {isListening ? (
            <>
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#78c796] opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#78c796]" />
              </span>
              <Mic className="h-3 w-3 text-[#78c796]" />
              <span>{t.avatar.listening}</span>
            </>
          ) : isThinking ? (
            <>
              <Loader2 className="h-3 w-3 animate-spin text-[#e8c468]" />
              <span>{t.avatar.thinkingPlaceholder}</span>
            </>
          ) : isPlayingIntro ? (
            <>
              <Square className="h-3 w-3 text-[#e5857b] fill-[#e5857b]" />
              <span>{t.avatar.stop}</span>
            </>
          ) : (
            <>
              <Play className="h-3 w-3 text-[#e8c468] fill-[#e8c468]" />
              <span>{t.avatar.voice}</span>
            </>
          )}
        </button>
      </div>
      )}

      {/* Inline rate-limit notice inside the final interview section (never redirects or blanks screen) */}
      {!minimal && (isRateLimited || voiceRateLimited) && !rateNoticeDismissed && (
        <div
          role="alert"
          aria-live="polite"
          className="absolute top-14 right-3 sm:top-16 sm:right-5 z-50 max-w-xs sm:max-w-sm rounded-2xl bg-[#261f10]/95 px-3.5 py-2.5 text-[12px] leading-snug text-[#f9e7b2] ring-1 ring-[#e8c468]/45 shadow-[0_12px_32px_rgba(0,0,0,0.45)] flex items-start gap-2.5"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-[#e8c468] mt-0.5" aria-hidden="true" />
          <p className="flex-1 min-w-0 font-medium">
            {isRateLimited ? t.avatar.rateLimitError : t.avatar.voiceRateLimitError}
          </p>
          <button
            type="button"
            onClick={() => setRateNoticeDismissed(true)}
            aria-label={t.avatar.closeReplyAria}
            className="shrink-0 inline-flex size-5 items-center justify-center rounded-full text-[#e8c468]/75 hover:bg-[#e8c468]/15 hover:text-[#f9e7b2] transition cursor-pointer"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      {/* Reply bubble & OpenRouter Q&A bar (bottom-right, clear of stats pill on bottom-left) */}
      {!minimal && (
        <div className="absolute bottom-3 right-3 z-50 flex flex-col items-end gap-1.5 max-w-[65%] opacity-100">
        {reply && (
          <div className="relative rounded-2xl bg-[#0e1f17]/94 pl-3 pr-7 py-2 text-[11px] leading-snug text-[#edf5ee] ring-1 ring-[#a7d4b3]/20 shadow-sm">
            <button
              type="button"
              onClick={() => {
                replyDismissedSessionRef.current = playbackSessionRef.current;
                if (autoCloseTimerRef.current !== null) {
                  clearTimeout(autoCloseTimerRef.current);
                  autoCloseTimerRef.current = null;
                }
                setReply(null);
              }}
              aria-label={t.avatar.closeReplyAria}
              className="absolute top-1.5 right-1.5 inline-flex size-4 items-center justify-center rounded-full text-[#96b59f] hover:bg-[#a7d4b3]/15 hover:text-[#edf5ee] transition cursor-pointer"
            >
              <X className="h-2.5 w-2.5" />
            </button>
            {reply}
          </div>
        )}
        <form
          onSubmit={askAvatar}
          className="flex items-center gap-1 rounded-full bg-[#0e1f17]/92 pl-3 pr-1 py-1 ring-1 ring-[#a7d4b3]/22 shadow-sm w-44 md:w-56"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={
              isThinking
                ? t.avatar.thinkingPlaceholder
                : t.avatar.askPlaceholder
            }
            className="w-full bg-transparent text-[11px] text-[#edf5ee] placeholder:text-[#89aa92] focus:outline-none"
          />
          <button
            type="submit"
            disabled={isThinking || !question.trim()}
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#e8c468] text-[#0c1912] hover:bg-[#f2d47f] disabled:opacity-40 transition cursor-pointer"
            title={t.avatar.askButtonTitle}
          >
            <Send className="h-3 w-3" />
          </button>
        </form>
      </div>
      )}

      <CameraInterviewModal
        open={showCameraModal}
        lang={lang}
        onAccept={handleAcceptCamera}
        onDismiss={() => setShowCameraModal(false)}
      />
    </div>
  );
}
