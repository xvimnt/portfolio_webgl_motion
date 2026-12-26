"use client";

import React, { Suspense, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { ArrowDown } from "lucide-react";
import { useSiteLanguage } from "@/lib/i18n";

const MODEL_PATH = "/models/xavi_rigged.glb?v=xvi-smooth-v2";
const DRACO_PATH = "/draco/";

function FullBodyStoryAvatar({ progress }: { progress: number }) {
  const { scene } = useGLTF(MODEL_PATH, DRACO_PATH);
  const groupRef = useRef<THREE.Group>(null);

  const cloned = useMemo(() => {
    const copy = scene.clone(true);
    copy.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.visible = true;
      }
    });
    return copy;
  }, [scene]);

  useFrame((state) => {
    if (!groupRef.current) return;
    const t = state.clock.getElapsedTime();
    // Smooth showcase turn as the user scrolls from 0.45 -> 1.0
    const localP = Math.max(0, Math.min(1, (progress - 0.45) / 0.55));
    const targetRotY = (1 - localP) * -0.65 + Math.sin(t * 0.7) * 0.1;
    groupRef.current.rotation.y = THREE.MathUtils.lerp(
      groupRef.current.rotation.y,
      targetRotY,
      0.08
    );
    groupRef.current.position.y = -0.84 + Math.sin(t * 1.4) * 0.01;
  });

  return (
    <group ref={groupRef} position={[0, -0.84, 0]} scale={1}>
      <primitive object={cloned} />
    </group>
  );
}

export default function StorytellingReveal({ progress }: { progress: number }) {
  const { lang } = useSiteLanguage();
  // Fade in smoothly as Bento cards vanish (0.45 -> 0.78)
  const reveal = Math.max(0, Math.min(1, (progress - 0.45) / 0.33));
  const shouldRender = progress > 0.38;

  if (!shouldRender) return null;

  const caption =
    lang === "fr"
      ? "Ingénieur IA & Full-Stack · Paris (CET)"
      : lang === "es"
      ? "Ingeniero de IA & Full-Stack · París (CET)"
      : "AI & Full-Stack Engineer · Paris (CET)";

  const subtitle =
    lang === "fr"
      ? "Défilez pour découvrir mes études de cas en production."
      : lang === "es"
      ? "Haz scroll para explorar mis casos de estudio en producción."
      : "Scroll down to explore my production case studies.";

  return (
    <div
      className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center"
      style={{
        opacity: reveal,
        transform: `translateY(${(1 - reveal) * 32}px) scale(${0.94 + reveal * 0.06})`,
        transition: "opacity 120ms linear, transform 120ms linear",
      }}
    >
      <div className="relative h-[68vh] w-full max-w-[520px]">
        <Canvas
          dpr={[1, 1.5]}
          camera={{ position: [0, 0.02, 2.65], fov: 35 }}
          gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
          className="h-full w-full"
        >
          <ambientLight intensity={1.1} />
          <hemisphereLight args={["#ffffff", "#d8e2ec", 1.8]} />
          <directionalLight position={[2.4, 3.2, 2.0]} intensity={1.1} color="#fff9f0" />
          <directionalLight position={[-2.2, 1.4, -1.8]} intensity={0.65} color="#dbeafe" />
          <Suspense fallback={null}>
            <FullBodyStoryAvatar progress={progress} />
          </Suspense>
        </Canvas>
      </div>

      <div className="mt-2 flex flex-col items-center gap-1.5 text-center px-4">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/75 backdrop-blur-md px-3.5 py-1 text-xs font-semibold text-black ring-1 ring-black/10 shadow-sm">
          {caption}
        </span>
        <p className="text-xs sm:text-sm text-black/75 font-medium">{subtitle}</p>
        <button
          type="button"
          onClick={() =>
            window.dispatchEvent(new CustomEvent("story-jump", { detail: { progress: 0.45 } }))
          }
          className="pointer-events-auto mt-1 inline-flex items-center gap-1.5 rounded-full bg-black text-white px-4 py-1.5 text-xs font-semibold hover:bg-black/85 transition shadow-sm cursor-pointer"
        >
          {lang === "fr" ? "Voir les projets" : lang === "es" ? "Ver proyectos" : "View projects"}
          <ArrowDown className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
