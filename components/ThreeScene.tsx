"use client";

import { Canvas } from "@react-three/fiber";
import { OrbitControls, Float, Environment } from "@react-three/drei";
import { Suspense } from "react";

function FloatingShape() {
  return (
    <Float speed={1.2} rotationIntensity={1.2} floatIntensity={1.6}>
      <mesh castShadow receiveShadow>
        <icosahedronGeometry args={[1.1, 1]} />
        <meshStandardMaterial color="#7c3aed" roughness={0.25} metalness={0.6} />
      </mesh>
    </Float>
  );
}

export default function ThreeScene() {
  return (
    <div className="h-[260px] w-[260px] md:h-[360px] md:w-[360px]">
      <Canvas shadows camera={{ position: [2.8, 2.8, 2.8], fov: 50 }}>
        <ambientLight intensity={0.4} />
        <directionalLight position={[5, 5, 5]} intensity={1.2} castShadow />
        <Suspense fallback={null}>
          <Environment preset="studio" />
          <FloatingShape />
        </Suspense>
        <OrbitControls enablePan={false} enableZoom={false} autoRotate autoRotateSpeed={0.8} />
      </Canvas>
    </div>
  );
}
