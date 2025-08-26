"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

function makeRadialTexture(color: string, size = 256) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  const r = size / 2;
  const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
  // Center strong color, fade to transparent at edges
  grad.addColorStop(0, `${color}`);
  // Keep strong color through most of the radius for visibility on white
  grad.addColorStop(0.6, `${color}`);
  // Use transparent white at the edge to blend cleanly on white backgrounds
  grad.addColorStop(1, "rgba(255,255,255,0)");

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export default function ThreeGradientBackground() {
  const sprites = useRef<THREE.Sprite[]>([]);

  const materials = useMemo(() => {
    // Colors inspired by previous mesh: violet, blue, warm light
    const colors = [
      "rgba(63, 33, 150, 0.98)", // violet (stronger)
      "rgba(32, 83, 142, 0.95)",  // light blue (stronger)
      "rgba(192, 128, 64, 0.9)", // peach (stronger)
      "rgba(145, 45, 97, 0.85)", // pink
      "rgba(145, 45, 97, 0.85)", // pink
      "rgba(145, 45, 97, 0.85)", // pink
      "rgba(145, 45, 97, 0.85)", // pink
      "rgba(201, 106, 69, 0.7)", // amber
    ];
    return colors.map((c) =>
      new THREE.SpriteMaterial({
        map: makeRadialTexture(c, 256),
        depthWrite: false,
        depthTest: false,
        blending: THREE.NormalBlending,
        transparent: true,
        toneMapped: false,
      })
    );
  }, []);

  // Initialize sprites once
  const groupRef = useRef<THREE.Group>(null);

  useMemo(() => {
    if (!groupRef.current) return;
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    sprites.current.forEach((s, i) => {
      // Gentle drifting
      const speed = 0.06 + i * 0.02;
      const amp = 4.2 + i * 1.2;
      s.position.x = Math.sin(t * speed + i) * amp + (i === 0 ? -6 : i === 1 ? 6 : 3);
      s.position.y = Math.cos(t * (speed * 0.9) + i * 1.3) * (amp * 0.5) + (i === 2 ? -3 : i === 1 ? 3.5 : 4.0);
      // Optional subtle pulse
      const base = 6 + i * 1.2;
      const pulse = 1 + Math.sin(t * (0.18 + i * 0.06)) * 0.05;
      s.scale.setScalar(base * pulse);
    });
  });

  return (
    <group ref={groupRef} position={[0, 0, -7]} renderOrder={-20}>
      {materials.map((mat, i) => (
        <sprite
          key={i}
          ref={(el) => {
            if (el) sprites.current[i] = el;
          }}
          material={mat}
          scale={[14 + i * 3.0, 14 + i * 3.0, 1]}
          position={[
            i === 0 ? -8 : i === 1 ? 8 : 3.5,
            i === 2 ? -2.5 : i === 1 ? 3 : 4,
            0,
          ]}
        />
      ))}
    </group>
  );
}
