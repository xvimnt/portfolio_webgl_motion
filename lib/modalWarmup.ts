const MODAL_DEFAULT_TTS_URL =
  "https://jvmonteros98--fish-speech-xavi-fishspeechworker-web.us-east.modal.run/tts";
const WARM_TTL_MS = 55_000;
const MIN_PING_INTERVAL_MS = 15_000;
const PING_TIMEOUT_MS = 30_000;
const MODAL_COLD_START_TIMEOUT_MS = 240_000;
const POLL_WINDOW_MS = 45_000;
const WARMUP_PHRASE = "Hola.";
const WARMUP_LANGUAGE = "es";

export interface WarmupResult {
  ok: boolean;
  warm: boolean;
  pending?: boolean;
  cached?: boolean;
  pinged?: boolean;
  timedOut?: boolean;
  retryable?: boolean;
  rateLimited?: boolean;
  skipped?: string;
}

interface ModalWarmupState {
  warmUntil: number;
  lastActivityAt: number;
  inFlight: Promise<WarmupResult> | null;
  pingInFlight: Promise<WarmupResult> | null;
}

const globalForWarmup = globalThis as typeof globalThis & {
  __modalTtsWarmupState?: ModalWarmupState;
};

function getState(): ModalWarmupState {
  if (!globalForWarmup.__modalTtsWarmupState) {
    globalForWarmup.__modalTtsWarmupState = {
      warmUntil: 0,
      lastActivityAt: 0,
      inFlight: null,
      pingInFlight: null,
    };
  }
  return globalForWarmup.__modalTtsWarmupState;
}

export function isModalWarm(): boolean {
  return Date.now() < getState().warmUntil;
}

export function markModalWarm(ttlMs = WARM_TTL_MS): void {
  const now = Date.now();
  const state = getState();
  state.lastActivityAt = now;
  state.warmUntil = Math.max(state.warmUntil, now + ttlMs);
}

async function consumeAudioResponse(res: Response): Promise<number> {
  if (!res.body) {
    const buf = await res.arrayBuffer();
    return buf.byteLength;
  }
  const reader = res.body.getReader();
  let totalBytes = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) totalBytes += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
  return totalBytes;
}

async function probeModalSynthesis(
  url: string,
  apiKey: string,
  signal: AbortSignal
): Promise<{ ok: boolean; status: number; bytes: number }> {
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ text: WARMUP_PHRASE, language: WARMUP_LANGUAGE }),
    signal,
  });

  if (!res.ok) {
    return { ok: false, status: res.status, bytes: 0 };
  }

  const contentType = res.headers.get("content-type") || "";
  const isAudioPayload =
    contentType.includes("application/octet-stream") ||
    contentType.includes("audio/");
  const bytes = await consumeAudioResponse(res);

  return {
    ok: isAudioPayload && bytes > 0,
    status: res.status,
    bytes,
  };
}

function startWarmupTask(apiKey: string): Promise<WarmupResult> {
  const state = getState();
  if (state.inFlight) {
    return state.inFlight;
  }

  const baseUrl = process.env.MODAL_TTS_URL || MODAL_DEFAULT_TTS_URL;
  const streamUrl =
    process.env.MODAL_TTS_STREAM_URL ||
    baseUrl.replace(/\/tts\/?$/, "/tts-stream");

  const taskRef: { current: Promise<WarmupResult> | null } = { current: null };
  const task: Promise<WarmupResult> = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(),
      MODAL_COLD_START_TIMEOUT_MS
    );

    try {
      // Send a real "Hola." synthesis request to /tts-stream first so Modal boots,
      // loads Fish Speech weights, compiles GPU kernels, and returns actual audio.
      const streamProbe = await probeModalSynthesis(
        streamUrl,
        apiKey,
        controller.signal
      );
      if (streamProbe.ok) {
        markModalWarm();
        return { ok: true, warm: true };
      }
      if (streamProbe.status === 429) {
        return { ok: false, warm: false, rateLimited: true, retryable: false };
      }

      // If /tts-stream is unavailable on this deployment, fall back to buffered /tts
      if (
        streamUrl !== baseUrl &&
        (streamProbe.status === 404 || streamProbe.status === 405)
      ) {
        const bufferedProbe = await probeModalSynthesis(
          baseUrl,
          apiKey,
          controller.signal
        );
        if (bufferedProbe.ok) {
          markModalWarm();
          return { ok: true, warm: true };
        }
        if (bufferedProbe.status === 429) {
          return { ok: false, warm: false, rateLimited: true, retryable: false };
        }
      }

      return { ok: false, warm: false, retryable: true };
    } catch (err) {
      const isAbort =
        err instanceof Error &&
        (err.name === "AbortError" || err.message.includes("aborted"));
      return {
        ok: false,
        warm: false,
        timedOut: isAbort,
        retryable: true,
      };
    } finally {
      clearTimeout(timer);
      if (state.inFlight === taskRef.current) {
        state.inFlight = null;
      }
    }
  })();

  taskRef.current = task;
  state.inFlight = task;
  return task;
}

export async function warmModalTts(): Promise<WarmupResult> {
  const apiKey = process.env.MODAL_TTS_API_KEY;
  if (!apiKey) {
    return { ok: true, warm: true, skipped: "missing_key" };
  }

  const state = getState();
  if (Date.now() < state.warmUntil) {
    return { ok: true, warm: true, cached: true };
  }

  const task = startWarmupTask(apiKey);

  // Wait up to POLL_WINDOW_MS per HTTP request without aborting the single in-flight
  // Modal cold-start synthesis; if still running, client immediately re-polls and attaches.
  let pollTimer: ReturnType<typeof setTimeout> | null = null;
  const pollTimeout = new Promise<WarmupResult>((resolve) => {
    pollTimer = setTimeout(() => {
      resolve({ ok: true, warm: false, pending: true });
    }, POLL_WINDOW_MS);
  });

  try {
    return await Promise.race([task, pollTimeout]);
  } finally {
    if (pollTimer !== null) {
      clearTimeout(pollTimer);
    }
  }
}

/**
 * Lightweight keep-alive ping to keep the Modal container inside its
 * scaledown_window (60s) without running Fish Speech inference.
 * Hits GET /health first, falling back to POST /tts-stream { warmup: true }.
 */
export async function pingModalTts(): Promise<WarmupResult> {
  const apiKey = process.env.MODAL_TTS_API_KEY;
  if (!apiKey) {
    return { ok: true, warm: true, skipped: "missing_key" };
  }

  const state = getState();
  // A full cold-start warmup is already hitting Modal right now
  if (state.inFlight) {
    return { ok: true, warm: false, pending: true };
  }
  // Deduplicate concurrent keep-alive pings
  if (state.pingInFlight) {
    return state.pingInFlight;
  }
  // Avoid hammering Modal if a ping or real TTS call succeeded moments ago
  if (Date.now() - state.lastActivityAt < MIN_PING_INTERVAL_MS) {
    return { ok: true, warm: isModalWarm(), cached: true };
  }

  const baseUrl = process.env.MODAL_TTS_URL || MODAL_DEFAULT_TTS_URL;
  const healthUrl = baseUrl.replace(/\/(tts|tts-stream)\/?$/, "/health");
  const streamUrl =
    process.env.MODAL_TTS_STREAM_URL ||
    baseUrl.replace(/\/tts\/?$/, "/tts-stream");

  const taskRef: { current: Promise<WarmupResult> | null } = { current: null };
  const task: Promise<WarmupResult> = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), PING_TIMEOUT_MS);

    try {
      const healthRes = await fetch(healthUrl, {
        method: "GET",
        cache: "no-store",
        signal: controller.signal,
      });

      if (healthRes.ok) {
        markModalWarm();
        return { ok: true, warm: true, pinged: true };
      }
      if (healthRes.status === 429) {
        return { ok: false, warm: false, rateLimited: true, retryable: false };
      }

      if (healthRes.status === 404 || healthRes.status === 405) {
        const warmupRes = await fetch(streamUrl, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ warmup: true }),
          cache: "no-store",
          signal: controller.signal,
        });

        if (warmupRes.ok) {
          markModalWarm();
          return { ok: true, warm: true, pinged: true };
        }
        if (warmupRes.status === 429) {
          return { ok: false, warm: false, rateLimited: true, retryable: false };
        }
      }

      // Container may have scaled down or errored; let the client re-warm
      state.warmUntil = 0;
      return { ok: false, warm: false, retryable: true };
    } catch (err) {
      const isAbort =
        err instanceof Error &&
        (err.name === "AbortError" || err.message.includes("aborted"));
      state.warmUntil = 0;
      return {
        ok: false,
        warm: false,
        timedOut: isAbort,
        retryable: true,
      };
    } finally {
      clearTimeout(timer);
      if (state.pingInFlight === taskRef.current) {
        state.pingInFlight = null;
      }
    }
  })();

  taskRef.current = task;
  state.pingInFlight = task;
  return task;
}
