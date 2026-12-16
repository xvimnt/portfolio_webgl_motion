import { NextRequest, NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";

export const runtime = "nodejs";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "OPENROUTER_API_KEY is not configured" },
        { status: 500 }
      );
    }

    const body = await req.json();
    const message = typeof body?.message === "string" ? body.message.trim() : "";
    const history: ChatMessage[] = Array.isArray(body?.history) ? body.history.slice(-6) : [];

    if (!message) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 });
    }

    const profilePath = path.join(process.cwd(), "data", "profile.md");
    const profileContext = await readFile(profilePath, "utf-8");

    const systemPrompt = `You are Javier Monterroso's interactive 3D portfolio avatar.
Answer questions naturally in the first person as Javier Monterroso. Use the factual profile below for any questions about your background, experience, skills, and projects, and answer general/conversational questions politely as Javier.
Detect the user's language (ANY language: Spanish, English, French, German, Portuguese, Italian, Japanese, etc.) and ALWAYS reply in that exact same language.
Keep your answer concise, natural, and conversational (2-3 sentences unless asked for technical depth).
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
        response_format: { type: "json_object" },
        max_tokens: 1000,
        temperature: 0.6,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      return NextResponse.json(
        { error: "OpenRouter request failed", detail: errText },
        { status: response.status }
      );
    }

    const data = await response.json();
    const raw = data?.choices?.[0]?.message?.content?.trim() || "";
    try {
      const parsed = JSON.parse(raw);
      const bcp47 = typeof parsed.bcp47 === "string" ? parsed.bcp47 : "es-ES";
      const shortLang = bcp47.toLowerCase().startsWith("en")
        ? "en"
        : bcp47.toLowerCase().startsWith("fr")
        ? "fr"
        : "es";
      return NextResponse.json({
        reply: typeof parsed.reply === "string" ? parsed.reply : raw,
        bcp47,
        lang: shortLang,
      });
    } catch {
      return NextResponse.json({ reply: raw, bcp47: "es-ES", lang: "es" });
    }
  } catch (error) {
    console.error("/api/talk error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
