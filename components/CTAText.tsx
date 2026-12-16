"use client";

type Props = { show?: boolean };

export default function CTAText({ show = false }: Props) {
  return (
    <div
      className="hidden md:flex pointer-events-none absolute inset-0 z-40 items-center justify-center"
      style={{
        opacity: show ? 1 : 0,
        transform: `translateY(${show ? 0 : 20}px)`,
        transition: "opacity 420ms cubic-bezier(0.22,1,0.36,1), transform 420ms cubic-bezier(0.22,1,0.36,1)",
      }}
      aria-hidden={!show}
    >
      <div className="text-center px-4">
        <h2 className="text-3xl md:text-5xl font-semibold text-black">Let’s build something great</h2>
        <p className="mt-2 text-sm md:text-base text-black/60">
          High-impact apps, AI tools, and delightful experiences.
        </p>
      </div>
    </div>
  );
}