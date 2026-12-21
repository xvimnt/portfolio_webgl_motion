const MODAL_DEFAULT_TTS_URL =
  "https://jvmonteros98--fish-speech-xavi-fishspeechworker-web.us-east.modal.run/tts";
const WARM_TTL_MS = 180_000;
const WARMUP_TIMEOUT_MS = 55_000;

export interface WarmupResult {
  ok: boolean;
  warm: boolean;
  cached?: boolean;
  timedOut?: boolean;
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

export async function warmModalTts(): Promise<WarmupResult> {
  const apiKey = process.env.MODAL_TTS_API_KEY;
  if (!apiKey) {
    return { ok: true, warm: true, skipped: "missing_key" };
  }

  const state = getState();
  if (Date.now() < state.warmUntil) {
    return { ok: true, warm: true, cached: true };
  }

  if (state.inFlight) {
    return state.inFlight;
  }

  const url = process.env.MODAL_TTS_URL || MODAL_DEFAULT_TTS_URL;

  const task: Promise<WarmupResult> = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), WARMUP_TIMEOUT_MS);

    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ warmup: true }),
        signal: controller.signal,
      });

      if (res.ok) {
        markModalWarm();
        return { ok: true, warm: true };
      }

      return { ok: false, warm: false };
    } catch (err) {
      const isAbort =
        err instanceof Error &&
        (err.name === "AbortError" || err.message.includes("aborted"));
      return { ok: false, warm: false, timedOut: isAbort };
    } finally {
      clearTimeout(timer);
      state.inFlight = null;
    }
  })();

  state.inFlight = task;
  return task;
}
