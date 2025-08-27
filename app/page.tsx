import Hero from "@/components/Hero";
import BackgroundAudio from "@/components/BackgroundAudio";

export default function Home() {
  return (
    <main className="h-screen overflow-y-scroll scroll-smooth overscroll-contain">
      {/* Tall wrapper to create scroll room while keeping Hero visible */}
      <section className="relative h-[300vh]">
        <div className="sticky top-0 h-screen">
          <Hero />
        </div>
      </section>
      {/* Background audio with user-controlled playback */}
      <BackgroundAudio />
    </main>
  );
}
