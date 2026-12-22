const MODAL_DEFAULT_TTS_URL =
  "https://jvmonteros98--fish-speech-xavi-fishspeechworker-web.us-east.modal.run/tts";
const WARM_TTL_MS = 110_000;
const MODAL_COLD_START_TIMEOUT_MS = 240_000;
const POLL_WINDOW_MS = 45_000;
const WARMUP_PHRASE = "Hola.";
const WARMUP_LANGUAGE = "es";

export interface WarmupResult {
  ok: boolean;
  warm: boolean;
  pending?: boolean;
  cached?: boolean;
  timedOut?: boolean;
  retryable?: boolean;
  rateLimited?: boolean;
  skipped?: string;
}

interface ModalWarmupState {
  warmUntil: number;
  inFlight: Promise<WarmupResult> | null;
}

const globalForWarmup = globalThis as typeof globalThis & {
  __modalTtsWarmupState?: ModalWarmupState;
};

function getState(): ModalWarmupState {
  if (!globalForWarmup.__modalTtsWarmupState) {
    globalForWarmup.__modalTtsWarmupState = {
      warmUntil: 0,
      inFlight: null,
    };
  }
  return globalForWarmup.__modalTtsWarmupState;
}

export function isModalWarm(): boolean {
  return Date.now() < getState().warmUntil;
}

export function markModalWarm(ttlMs = WARM_TTL_MS): void {
  const state = getState();
  state.warmUntil = Math.max(state.warmUntil, Date.now() + ttlMs);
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
