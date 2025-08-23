"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Html, RoundedBox, Edges } from "@react-three/drei";
import { Suspense, useEffect, useRef } from "react";
import * as THREE from "three";

function GlassMaterial() {
  const materialRef = useRef<THREE.MeshPhysicalMaterial>(null!);
  // tweak envMapIntensity based on theme if needed later
  return (
    // Glassy, translucent material
    <meshPhysicalMaterial
      ref={materialRef}
      transmission={0.9}
      thickness={1.4}
      roughness={0.2}
      metalness={0}
      reflectivity={0.6}
      clearcoat={0.6}
      clearcoatRoughness={0.2}
      ior={1.2}
      color="#ffffff"
      attenuationColor="#a78bfa" // violet tint
      attenuationDistance={1.5}
      envMapIntensity={1.2}
    />
  );
}

function CardGroup() {
  const groupRef = useRef<THREE.Group>(null);
  const target = useRef({ rx: 0, ry: 0, tz: 0 });

  useEffect(() => {
    const main = document.querySelector("main");
    const scroller: HTMLElement | Window = (main as HTMLElement) || window;
    const onScroll = () => {
      const h = (scroller instanceof Window)
        ? window.innerHeight || 1
        : (scroller as HTMLElement).clientHeight || 1;
      const y = (scroller instanceof Window)
        ? window.scrollY
        : (scroller as HTMLElement).scrollTop;
      const p = Math.max(0, Math.min(1.5, y / h));
      target.current.ry = p * 0.35;
      target.current.rx = -p * 0.12;
      target.current.tz = -p * 0.25;
    };
    onScroll();
    scroller.addEventListener("scroll", onScroll as any, { passive: true } as any);
    return () => scroller.removeEventListener("scroll", onScroll as any);
  }, []);

  useFrame((_, delta) => {
    const g = groupRef.current;
    if (!g) return;
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, target.current.ry, 4, delta);
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, target.current.rx, 4, delta);
    g.position.z = THREE.MathUtils.damp(g.position.z, target.current.tz, 4, delta);
  });

  return (
    <group ref={groupRef}>
      <RoundedBox args={[3.2, 1.9, 0.12]} radius={0.16} smoothness={6} castShadow receiveShadow>
        <GlassMaterial />
        <Edges scale={1.002} threshold={15} color="#ffffff" />
      </RoundedBox>
      <Html center transform distanceFactor={1.7}>
        <div className="pointer-events-none select-none text-center max-w-[520px] px-6">
          <div className="mx-auto mb-4 h-20 w-20 md:h-24 md:w-24 rounded-full ring-2 ring-white/60 shadow-sm overflow-hidden">
            <img
              src="/photos/1.jpeg"
              alt="Profile photo"
              className="h-full w-full object-cover"
              draggable={false}
            />
          </div>
          <h2 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight">
            Frontend Developer & UI/UX Designer
          </h2>
          <p className="mt-3 text-sm md:text-base text-foreground/80">
            I build delightful, high-performance interfaces with motion and 3D. Next.js, Tailwind, Motion One, and React Three Fiber.
          </p>
        </div>
      </Html>
    </group>
  );
}

export default function ThreeScene() {
  return (
    <div className="h-[420px] w-[420px] md:h-[680px] md:w-[680px]">
      <Canvas shadows camera={{ position: [0, 0, 6], fov: 35 }}>
        <ambientLight intensity={0.6} />
        <directionalLight position={[5, 5, 5]} intensity={0.8} castShadow />
        <Suspense fallback={null}>
          <Environment preset="studio" />
          <CardGroup />
        </Suspense>
        {/* Controls removed to make card static (no dragging) */}
      </Canvas>
    </div>
  );
}
