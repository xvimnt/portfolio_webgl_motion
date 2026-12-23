import { NextResponse } from "next/server";
import { isModalWarm, pingModalTts, warmModalTts } from "@/lib/modalWarmup";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET() {
  return NextResponse.json({
    ok: true,
    warm: isModalWarm() || !process.env.MODAL_TTS_API_KEY,
  });
}

export async function POST(req: Request) {
  let isPing = new URL(req.url).searchParams.get("mode") === "ping";
  if (!isPing) {
    try {
      const text = await req.text();
      if (text) {
        const body = JSON.parse(text) as { mode?: string };
        isPing = body?.mode === "ping";
      }
    } catch {
      // Ignore empty/non-JSON bodies and proceed with standard warmup
    }
  }

  const result = isPing ? await pingModalTts() : await warmModalTts();
  return NextResponse.json(result, {
    status: result.rateLimited ? 429 : 200,
    headers: { "Cache-Control": "no-store" },
  });
}
