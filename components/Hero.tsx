"use client";

import { useEffect, useRef } from "react";
import { animate, spring } from "@motionone/dom";
import ThreeScene from "@/components/ThreeScene";
import Header from "@/components/Header";
import { Button } from "@/components/ui/button";
import HeroGradientMesh from "@/components/HeroGradientMesh";

export default function Hero() {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const subtitleRef = useRef<HTMLParagraphElement>(null);
  const ctaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (titleRef.current) {
      animate(
        titleRef.current,
        { opacity: [0, 1], transform: ["translateY(12px)", "translateY(0px)"] },
        { duration: 0.6, easing: "ease-out", delay: 0.05 }
      );
    }
    if (subtitleRef.current) {
      animate(
        subtitleRef.current,
        { opacity: [0, 1], transform: ["translateY(8px)", "translateY(0px)"] },
        { duration: 0.6, easing: "ease-out", delay: 0.15 }
      );
    }
    if (ctaRef.current) {
      animate(
        ctaRef.current,
        { opacity: [0, 1], transform: ["translateY(8px)", "translateY(0px)"] },
        { duration: 0.6, easing: spring({ velocity: 0.2, mass: 0.5 }), delay: 0.25 }
      );
    }
  }, []);

  return (
    <section className="relative overflow-hidden min-h-[100svh] py-8 sm:py-10 flex items-start">
      <HeroGradientMesh />
      {/* Full-width 3D scene */}
      <div className="w-full h-full">
        <ThreeScene />
      </div>
      {/* Header inside the hero, over the canvas */}
      <div className="pointer-events-none absolute left-0 right-0 top-4 z-50">
        <div className="pointer-events-auto">
          <Header />
        </div>
      </div>
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(600px_circle_at_20%_20%,rgba(124,58,237,0.12),transparent_60%),radial-gradient(500px_circle_at_80%_30%,rgba(59,130,246,0.10),transparent_60%)]" />
    </section>
  );
}
