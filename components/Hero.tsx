"use client";

import { useEffect, useRef } from "react";
import { animate, spring } from "@motionone/dom";
import ThreeScene from "@/components/ThreeScene";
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
    <section className="relative overflow-hidden min-h-[100svh] py-16 sm:py-24 flex items-center">
      <HeroGradientMesh />
      <div className="mx-auto max-w-6xl px-4 sm:px-6 grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
        <div>
          <h1 ref={titleRef} className="text-4xl sm:text-5xl font-bold tracking-tight">
            Frontend Developer & UI/UX Designer
          </h1>
          <p ref={subtitleRef} className="mt-4 text-lg text-foreground/80">
            I build delightful, high-performance interfaces with motion and 3D. Next.js, Tailwind, Motion One, and React Three Fiber.
          </p>
          <div ref={ctaRef} className="mt-8 flex flex-wrap items-center gap-3">
            <Button asChild>
              <a href="#projects">View Projects</a>
            </Button>
            <Button variant="outline" asChild>
              <a href="#contact">Contact Me</a>
            </Button>
          </div>
        </div>
        <div className="flex justify-center md:justify-end">
          <ThreeScene />
        </div>
      </div>
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(600px_circle_at_20%_20%,rgba(124,58,237,0.12),transparent_60%),radial-gradient(500px_circle_at_80%_30%,rgba(59,130,246,0.10),transparent_60%)]" />
    </section>
  );
}
