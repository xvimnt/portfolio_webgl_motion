import { NextResponse } from "next/server";
import { isModalWarm, warmModalTts } from "@/lib/modalWarmup";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET() {
  return NextResponse.json({
    ok: true,
    warm: isModalWarm() || !process.env.MODAL_TTS_API_KEY,
  });
}

export async function POST() {
  const result = await warmModalTts();
  return NextResponse.json(result, {
    headers: { "Cache-Control": "no-store" },
  });
}
