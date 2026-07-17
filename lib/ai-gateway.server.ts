// Unified AI chat-completions caller.
// Prefers Lovable AI Gateway when LOVABLE_API_KEY is present (Lovable hosting).
// Falls back to Google's OpenAI-compatible Generative Language API when only
// GEMINI_API_KEY is present (e.g. Vercel deployment where LOVABLE_API_KEY
// cannot be exported).
//
// Both endpoints accept the same OpenAI-style request body. The only thing we
// translate is the model id: Lovable uses "google/gemini-2.5-flash" while
// Google's API expects "gemini-2.5-flash".

const LOVABLE_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";

export function hasAiKey(): boolean {
  return Boolean(process.env.LOVABLE_API_KEY || process.env.GEMINI_API_KEY);
}

/** OpenAI-compatible chat completions, routed to whichever provider is configured. */
export async function aiChatCompletion(body: Record<string, unknown>): Promise<Response> {
  const lovableKey = process.env.LOVABLE_API_KEY;
  if (lovableKey) {
    return fetch(LOVABLE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${lovableKey}` },
      body: JSON.stringify(body),
    });
  }

  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey) {
    // Strip the "google/" provider prefix; Google's API uses bare model ids.
    const model = typeof body.model === "string" ? body.model.replace(/^google\//, "") : body.model;
    return fetch(GEMINI_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${geminiKey}` },
      body: JSON.stringify({ ...body, model }),
    });
  }

  // No key configured — return a synthetic 503 so callers can degrade gracefully.
  return new Response(JSON.stringify({ error: "No AI key configured" }), {
    status: 503,
    headers: { "Content-Type": "application/json" },
  });
}
