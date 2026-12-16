"use client";

import { Canvas } from "@react-three/fiber";
import ThreeGradientBackground from "@/components/ThreeGradientBackground";
import { Suspense } from "react";
import * as THREE from "three";

export default function ThreeScene() {
  return (
    <div className="w-full h-[100dvh] bg-white">
      <Canvas
        shadows={false}
        camera={{ position: [0, 0, 6], fov: 35 }}
        onCreated={({ gl }) => {
          gl.toneMappingExposure = 1.1;
          gl.setClearColor(new THREE.Color("#ffffff"), 1);
        }}
      >
        <Suspense fallback={null}>
          <ThreeGradientBackground />
        </Suspense>
      </Canvas>
    </div>
  );
}
