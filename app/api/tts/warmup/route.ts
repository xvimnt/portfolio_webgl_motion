import { NextResponse } from "next/server";

export const runtime = "nodejs";

const RUNPOD_DEFAULT_FISH_ENDPOINT_ID = "vdaysajrqz8bpr";
const WARMUP_COOLDOWN_MS = 45_000;

let lastWarmupAt = 0;

export async function POST() {
  const apiKey = process.env.RUNPOD_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ ok: false, skipped: "missing_key" });
  }

  const now = Date.now();
  if (now - lastWarmupAt < WARMUP_COOLDOWN_MS) {
    return NextResponse.json({ ok: true, throttled: true });
  }
  lastWarmupAt = now;

  const endpointId =
    process.env.RUNPOD_FISH_ENDPOINT_ID || RUNPOD_DEFAULT_FISH_ENDPOINT_ID;

  try {
    await fetch(`https://api.runpod.ai/v2/${endpointId}/run`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ input: { warmup: true } }),
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false });
  }
}
