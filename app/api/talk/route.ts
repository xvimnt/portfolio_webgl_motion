import { NextRequest, NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";
import { consumeIpQuota, getClientIp, refundIpQuota } from "@/lib/rateLimit";

export const runtime = "nodejs";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

let cachedProfileContext: string | null = null;

async function getProfileContext(): Promise<string> {
  if (cachedProfileContext !== null) return cachedProfileContext;
  const profilePath = path.join(process.cwd(), "data", "profile.md");
  cachedProfileContext = await readFile(profilePath, "utf-8");
  return cachedProfileContext;
}

export async function POST(req: NextRequest) {
  let reservedIp: string | null = null;

  try {
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "OPENROUTER_API_KEY is not configured" },
        { status: 500 }
      );
    }

    const body = await req.json();
    const message =
      typeof body?.message === "string" ? body.message.trim().slice(0, 600) : "";

    if (!message) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 });
    }

    const clientIp = getClientIp(req);
    const quota = consumeIpQuota(clientIp);
    if (!quota.allowed) {
      return NextResponse.json(
        {
          error: "RATE_LIMIT_EXCEEDED",
          limit: quota.limit,
          remaining: 0,
          resetAt: quota.resetAt,
          retryAfterSeconds: quota.retryAfterSeconds,
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(quota.retryAfterSeconds),
            "X-RateLimit-Limit": String(quota.limit),
            "X-RateLimit-Remaining": "0",
            "X-RateLimit-Reset": String(Math.ceil(quota.resetAt / 1000)),
          },
        }
      );
    }
    reservedIp = clientIp;

    const history: ChatMessage[] = Array.isArray(body?.history)
      ? body.history
          .slice(-6)
          .filter(
            (m: unknown): m is ChatMessage =>
              Boolean(m) &&
              typeof m === "object" &&
              ((m as ChatMessage).role === "user" ||
                (m as ChatMessage).role === "assistant") &&
              typeof (m as ChatMessage).content === "string"
          )
          .map((m: ChatMessage) => ({
            role: m.role,
            content: m.content.trim().slice(0, 600),
          }))
      : [];

    const profileContext = await getProfileContext();

    const systemPrompt = `You are Javier Monterroso's interactive 3D portfolio avatar.
Answer questions naturally in the first person as Javier Monterroso. Use the factual profile below for any questions about your background, experience, skills, and projects, and answer general/conversational questions politely as Javier.
Detect the user's language (ANY language: Spanish, English, French, German, Portuguese, Italian, Japanese, etc.) and ALWAYS reply in that exact same language.
Keep your answer concise, natural, and conversational (1-2 short sentences unless asked for technical depth).
Respond ONLY as valid JSON with keys:
- "bcp47": the BCP-47 speech locale for the reply language (e.g. "es-ES", "en-US", "fr-FR", "de-DE", "pt-BR", "ja-JP")
- "reply": your response string

--- CANDIDATE PROFILE ---
${profileContext}`;

    const model = process.env.OPENROUTER_MODEL || "google/gemini-4-hydrogen";

    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.NEXT_PUBLIC_SITE_URL || "https://github.com/xvimnt/portfolio_webgl_motion",
        "X-Title": "Javier Monterroso Portfolio Avatar",
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          ...history,
          { role: "user", content: message },
        ],
        reasoning: {
          effort: "minimal",
          exclude: true,
        },
        response_format: { type: "json_object" },
        max_tokens: 280,
        temperature: 0.6,
      }),
    });

    if (!response.ok) {
      refundIpQuota(clientIp);
      reservedIp = null;
      return NextResponse.json(
        { error: "OpenRouter request failed" },
        { status: response.status }
      );
    }

    const data = await response.json();
    const raw = data?.choices?.[0]?.message?.content?.trim() || "";
    const rateHeaders = {
      "X-RateLimit-Limit": String(quota.limit),
      "X-RateLimit-Remaining": String(quota.remaining),
      "X-RateLimit-Reset": String(Math.ceil(quota.resetAt / 1000)),
    };

    try {
      const parsed = JSON.parse(raw);
      const bcp47 = typeof parsed.bcp47 === "string" ? parsed.bcp47 : "en-US";
      const shortLang = bcp47.toLowerCase().startsWith("es")
        ? "es"
        : bcp47.toLowerCase().startsWith("fr")
        ? "fr"
        : "en";
      return NextResponse.json(
        {
          reply: typeof parsed.reply === "string" ? parsed.reply : raw,
          bcp47,
          lang: shortLang,
          remaining: quota.remaining,
        },
        { headers: rateHeaders }
      );
    } catch {
      return NextResponse.json(
        { reply: raw, bcp47: "en-US", lang: "en", remaining: quota.remaining },
        { headers: rateHeaders }
      );
    }
  } catch (error) {
    if (reservedIp) {
      refundIpQuota(reservedIp);
    }
    console.error("/api/talk error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
