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
const KEEPALIVE_INTERVAL_MS = 25_000;
const VISIBILITY_PING_GAP_MS = 20_000;
const MAX_SESSION_WARMUP_MS = 10 * 60 * 1000;

let activeWarmupPromise: Promise<void> | null = null;
let keepAliveSubscribers = 0;
let keepAliveTimer: ReturnType<typeof setInterval> | null = null;
let sessionStopTimer: ReturnType<typeof setTimeout> | null = null;
let sessionStartedAt = 0;
let keepAliveStopped = false;
let lastSuccessfulBeatAt = 0;
let visibilityListener: (() => void) | null = null;
let pingInFlight = false;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function stopKeepAliveLoop(): void {
  if (keepAliveTimer !== null) {
    clearInterval(keepAliveTimer);
    keepAliveTimer = null;
  }
  if (sessionStopTimer !== null) {
    clearTimeout(sessionStopTimer);
    sessionStopTimer = null;
  }
  if (visibilityListener && typeof document !== "undefined") {
    document.removeEventListener("visibilitychange", visibilityListener);
    visibilityListener = null;
  }
}

function expireWarmupSessionIfNeeded(): boolean {
  if (keepAliveStopped) return true;
  if (sessionStartedAt === 0) {
    sessionStartedAt = Date.now();
    return false;
  }
  if (Date.now() - sessionStartedAt >= MAX_SESSION_WARMUP_MS) {
    keepAliveStopped = true;
    stopKeepAliveLoop();
    return true;
  }
  return false;
}

function scheduleSessionExpiry(): void {
  if (sessionStopTimer !== null || keepAliveStopped) return;
  if (sessionStartedAt === 0) sessionStartedAt = Date.now();
  const remainingMs = Math.max(0, MAX_SESSION_WARMUP_MS - (Date.now() - sessionStartedAt));
  sessionStopTimer = setTimeout(() => {
    sessionStopTimer = null;
    keepAliveStopped = true;
    stopKeepAliveLoop();
  }, remainingMs);
}

function notifyVoiceRateLimited(): void {
  keepAliveStopped = true;
  stopKeepAliveLoop();
  if (typeof window === "undefined") return;
  (
    window as Window & { __portfolioVoiceRateLimited?: boolean }
  ).__portfolioVoiceRateLimited = true;
  window.dispatchEvent(new CustomEvent("portfolio:voice-rate-limited"));
}

async function runWarmupLoop(): Promise<void> {
  for (let attempt = 0; attempt < MAX_WARMUP_ATTEMPTS; attempt++) {
    if (expireWarmupSessionIfNeeded()) return;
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
        lastSuccessfulBeatAt = Date.now();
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

async function sendKeepAlivePing(): Promise<void> {
  if (expireWarmupSessionIfNeeded() || activeWarmupPromise || pingInFlight) return;
  pingInFlight = true;
  try {
    const res = await fetch("/api/tts/warmup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "ping" }),
      cache: "no-store",
    });

    if (res.status === 429) {
      notifyVoiceRateLimited();
      return;
    }

    if (!res.ok) {
      void requestModalWarmup();
      return;
    }

    const data = (await res.json()) as WarmupApiResponse;
    if (data.rateLimited) {
      notifyVoiceRateLimited();
      return;
    }
    if (data.pending) {
      return;
    }
    if (data.warm) {
      lastSuccessfulBeatAt = Date.now();
      return;
    }

    // If the container cooled down unexpectedly, re-warm it immediately
    void requestModalWarmup();
  } catch {
    // Transient network drop; next heartbeat interval will retry
  } finally {
    pingInFlight = false;
  }
}

/**
 * Triggers Modal Fish Speech cold-start warmup with a real "Hola." request.
 * Deduplicates concurrent calls, re-polls while booting, and notifies the
 * interview section cleanly if the voice model is rate-limited.
 */
export function requestModalWarmup(): Promise<void> {
  if (expireWarmupSessionIfNeeded()) {
    return Promise.resolve();
  }
  scheduleSessionExpiry();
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

/**
 * Keeps the Modal pod continuously warm while the visitor stays on the page:
 * runs the initial "Hola." cold-start warmup right away, then sends a
 * lightweight keep-alive ping every 25s (inside Modal's 60s scaledown window)
 * and immediately upon returning to a backgrounded tab.
 */
export function startModalKeepAlive(): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  if (
    (window as Window & { __portfolioVoiceRateLimited?: boolean })
      .__portfolioVoiceRateLimited
  ) {
    keepAliveStopped = true;
    return () => {};
  }

  if (expireWarmupSessionIfNeeded()) {
    return () => {};
  }

  scheduleSessionExpiry();
  keepAliveSubscribers += 1;
  void requestModalWarmup();

  if (keepAliveTimer === null && !keepAliveStopped) {
    keepAliveTimer = setInterval(() => {
      void sendKeepAlivePing();
    }, KEEPALIVE_INTERVAL_MS);

    visibilityListener = () => {
      if (document.visibilityState !== "visible" || expireWarmupSessionIfNeeded()) return;
      if (Date.now() - lastSuccessfulBeatAt >= VISIBILITY_PING_GAP_MS) {
        void sendKeepAlivePing();
      }
    };
    document.addEventListener("visibilitychange", visibilityListener);
  }

  let released = false;
  return () => {
    if (released) return;
    released = true;
    keepAliveSubscribers = Math.max(0, keepAliveSubscribers - 1);
    if (keepAliveSubscribers === 0) {
      stopKeepAliveLoop();
    }
  };
}
