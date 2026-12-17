"use client";

export default function ThreeScene() {
  return (
    <div
      aria-hidden
      className="relative w-full h-[100dvh] bg-white overflow-hidden select-none"
    >
      {/* Pre-softened radial gradients animated via GPU translate3d (zero WebGL context & zero CSS filter blur cost) */}
      <div
        className="ambient-blob-a absolute -left-[18%] -top-[18%] w-[70vmax] h-[70vmax] rounded-full opacity-55"
        style={{
          background:
            "radial-gradient(circle, rgba(51,98,119,0.9) 0%, rgba(51,98,119,0.45) 38%, rgba(255,255,255,0) 70%)",
        }}
      />
      <div
        className="ambient-blob-b absolute -right-[16%] -top-[10%] w-[72vmax] h-[72vmax] rounded-full opacity-75"
        style={{
          background:
            "radial-gradient(circle, rgba(142,216,212,0.95) 0%, rgba(142,216,212,0.5) 42%, rgba(255,255,255,0) 72%)",
        }}
      />
      <div
        className="ambient-blob-c absolute left-[24%] -bottom-[22%] w-[68vmax] h-[68vmax] rounded-full opacity-45"
        style={{
          background:
            "radial-gradient(circle, rgba(28,54,63,0.75) 0%, rgba(103,164,161,0.45) 40%, rgba(255,255,255,0) 70%)",
        }}
      />
      <div
        className="ambient-blob-b absolute left-[8%] top-[18%] w-[78vmax] h-[78vmax] rounded-full opacity-80"
        style={{
          background:
            "radial-gradient(circle, rgba(212,247,251,0.95) 0%, rgba(212,247,251,0.5) 45%, rgba(255,255,255,0) 74%)",
        }}
      />
      <div
        className="ambient-blob-a absolute right-[6%] bottom-[4%] w-[62vmax] h-[62vmax] rounded-full opacity-65"
        style={{
          background:
            "radial-gradient(circle, rgba(103,164,161,0.85) 0%, rgba(212,247,251,0.45) 44%, rgba(255,255,255,0) 72%)",
        }}
      />
    </div>
  );
}
