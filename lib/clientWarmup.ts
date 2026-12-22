interface WarmupApiResponse {
  ok?: boolean;
  warm?: boolean;
  pending?: boolean;
  retryable?: boolean;
  rateLimited?: boolean;
  skipped?: string;
}

const MAX_WARMUP_ATTEMPTS = 6;
const RETRY_DELAY_MS = 2_500;

let activeWarmupPromise: Promise<void> | null = null;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function notifyVoiceRateLimited(): void {
  if (typeof window === "undefined") return;
  (
    window as Window & { __portfolioVoiceRateLimited?: boolean }
  ).__portfolioVoiceRateLimited = true;
  window.dispatchEvent(new CustomEvent("portfolio:voice-rate-limited"));
}

async function runWarmupLoop(): Promise<void> {
  for (let attempt = 0; attempt < MAX_WARMUP_ATTEMPTS; attempt++) {
    try {
      const res = await fetch("/api/tts/warmup", {
        method: "POST",
        cache: "no-store",
      });

      if (res.status === 429) {
        notifyVoiceRateLimited();
        return;
      }

      if (!res.ok) {
        await wait(RETRY_DELAY_MS);
        continue;
      }

      const data = (await res.json()) as WarmupApiResponse;
      if (data.rateLimited) {
        notifyVoiceRateLimited();
        return;
      }
      if (data.warm) {
        return;
      }

      if (data.pending) {
        // Server still holds the single in-flight Modal "Hola." cold-start request.
        continue;
      }

      if (data.retryable) {
        await wait(RETRY_DELAY_MS);
        continue;
      }

      return;
    } catch {
      if (attempt < MAX_WARMUP_ATTEMPTS - 1) {
        await wait(RETRY_DELAY_MS);
      }
    }
  }
}

/**
 * Triggers Modal Fish Speech cold-start warmup with a real "Hola." request.
 * Deduplicates concurrent calls, re-polls while booting, and notifies the
 * interview section cleanly if the voice model is rate-limited.
 */
export function requestModalWarmup(): Promise<void> {
  if (activeWarmupPromise) {
    return activeWarmupPromise;
  }

  const task = runWarmupLoop().finally(() => {
    if (activeWarmupPromise === task) {
      activeWarmupPromise = null;
    }
  });
  activeWarmupPromise = task;
  return task;
}
