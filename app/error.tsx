"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("App error boundary:", error);
  }, [error]);

  const isRateLimit = /429|rate|quota|limit/i.test(error?.message || "");

  return (
    <main className="min-h-screen w-full flex items-center justify-center bg-[#08130e] text-[#edf5ee] p-6">
      <div className="w-full max-w-md rounded-3xl bg-[#0f2118]/95 ring-1 ring-[#a7d4b3]/20 shadow-[0_24px_80px_rgba(0,0,0,0.55)] p-7 sm:p-8 flex flex-col items-center text-center gap-4">
        <div className="inline-flex size-12 items-center justify-center rounded-2xl bg-[#261f10] text-[#e8c468] ring-1 ring-[#e8c468]/30">
          <AlertTriangle className="size-6" aria-hidden="true" />
        </div>
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#edf5ee]">
          {isRateLimit
            ? "Rate limit exceeded"
            : "Something went wrong"}
        </h1>
        <p className="text-sm leading-relaxed text-[#b8d1be]">
          {isRateLimit
            ? "The voice model rate limit has been reached. Please try again later."
            : "An unexpected error occurred. Try reloading this view."}
        </p>
        <button
          type="button"
          onClick={() => reset()}
          className="mt-1 inline-flex items-center gap-2 rounded-full bg-[#e8c468] px-5 py-2.5 text-sm font-semibold text-[#0c1912] hover:bg-[#f2d47f] transition cursor-pointer"
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          Try again
        </button>
      </div>
    </main>
  );
}
