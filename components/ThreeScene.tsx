"use client";

import { Canvas } from "@react-three/fiber";
import { OrbitControls, Float, Environment } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

const SHAPES: Array<"icosa" | "torusKnot" | "dodeca" | "sphere"> = [
  "icosa",
  "torusKnot",
  "dodeca",
  "sphere",
];

function GlassMaterial() {
  const materialRef = useRef<THREE.MeshPhysicalMaterial>(null!);
  // tweak envMapIntensity based on theme if needed later
  return (
    // Glassy, translucent material
    <meshPhysicalMaterial
      ref={materialRef}
      transmission={1}
      thickness={1.2}
      roughness={0.1}
      metalness={0}
      reflectivity={0.6}
      clearcoat={0.6}
      clearcoatRoughness={0.2}
      ior={1.2}
      color="#ffffff"
      attenuationColor="#a78bfa" // violet tint
      attenuationDistance={2.5}
      envMapIntensity={1.2}
    />
  );
}

function GeometryByType({ type }: { type: (typeof SHAPES)[number] }) {
  switch (type) {
    case "torusKnot":
      return <torusKnotGeometry args={[0.9, 0.25, 200, 24]} />;
    case "dodeca":
      return <dodecahedronGeometry args={[1.05, 0]} />;
    case "sphere":
      return <sphereGeometry args={[1.05, 64, 64]} />;
    default:
      return <icosahedronGeometry args={[1.05, 0]} />;
  }
}

function FloatingGlass() {
  const [shapeIndex, setShapeIndex] = useState(0);
  const [scale, setScale] = useState(1);
  const targetScale = useRef(1);
  const key = useMemo(() => SHAPES[shapeIndex], [shapeIndex]);

  // Cycle shape every 4 seconds
  useEffect(() => {
    const id = setInterval(() => {
      // scale down a bit before swap, then back up
      targetScale.current = 0.85;
      setTimeout(() => {
        setShapeIndex((i) => (i + 1) % SHAPES.length);
        targetScale.current = 1;
      }, 200);
    }, 4000);
    return () => clearInterval(id);
  }, []);

  // Simple easing for scale without extra libs
  useEffect(() => {
    let raf = 0;
    const ease = () => {
      setScale((s) => {
        const next = s + (targetScale.current - s) * 0.12; // lerp
        return Math.abs(next - targetScale.current) < 0.002 ? targetScale.current : next;
      });
      raf = requestAnimationFrame(ease);
    };
    raf = requestAnimationFrame(ease);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <Float speed={1.1} rotationIntensity={1.1} floatIntensity={1.4}>
      <mesh key={key} castShadow receiveShadow scale={scale}>
        <GeometryByType type={SHAPES[shapeIndex]} />
        <GlassMaterial />
      </mesh>
    </Float>
  );
}

export default function ThreeScene() {
  return (
    <div className="h-[340px] w-[340px] md:h-[520px] md:w-[520px]">
      <Canvas shadows camera={{ position: [3.4, 3.2, 3.4], fov: 50 }}>
        <ambientLight intensity={0.3} />
        <directionalLight position={[5, 5, 5]} intensity={1} castShadow />
        <Suspense fallback={null}>
          <Environment preset="studio" />
          <FloatingGlass />
        </Suspense>
        <OrbitControls enablePan={false} enableZoom={false} autoRotate autoRotateSpeed={0.8} />
      </Canvas>
    </div>
  );
}
