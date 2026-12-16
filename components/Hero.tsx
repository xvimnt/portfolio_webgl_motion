"use client";

import ThreeScene from "@/components/ThreeScene";
import Header from "@/components/Header";
import BentoGrids from "@/components/BentoGrids";

export default function Hero() {
  return (
    <section className="relative min-h-screen xl:h-[100dvh] flex flex-col overflow-x-hidden xl:overflow-hidden">
      {/* Full-width 3D gradient background */}
      <div className="fixed inset-0 w-full h-full pointer-events-none z-0">
        <ThreeScene />
      </div>
      {/* Header cleanly in flow above the bento grid */}
      <div className="relative z-50 w-full pt-2 sm:pt-4 shrink-0">
        <Header />
      </div>
      {/* Bento grids visible by default, filling remaining space */}
      <div className="relative z-40 flex-1 min-h-0 flex items-start xl:items-center justify-center w-full py-4 sm:py-5 md:py-6 xl:py-5">
        <BentoGrids />
      </div>
    </section>
  );
}
