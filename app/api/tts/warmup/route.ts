import { NextResponse } from "next/server";

export const runtime = "nodejs";

const MODAL_DEFAULT_TTS_URL =
  "https://jvmonteros98--fish-speech-xavi-fishspeechworker-web.us-east.modal.run/tts";
const WARMUP_COOLDOWN_MS = 45_000;

let lastWarmupAt = 0;

export async function POST() {
  const apiKey = process.env.MODAL_TTS_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ ok: false, skipped: "missing_key" });
  }

  const now = Date.now();
  if (now - lastWarmupAt < WARMUP_COOLDOWN_MS) {
    return NextResponse.json({ ok: true, throttled: true });
  }
  lastWarmupAt = now;

  const url = process.env.MODAL_TTS_URL || MODAL_DEFAULT_TTS_URL;

  try {
    // Fire warmup with a short wait so serverless function returns quickly while Modal boots
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3_000);
    await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ warmup: true }),
      signal: controller.signal,
    }).catch(() => {});
    clearTimeout(timer);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false });
  }
}
