import { NextRequest } from "next/server";
import { supabaseAdmin } from "@/integrations/supabase/client.flexible.server";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      session_id?: string;
      path?: string;
      referrer?: string;
    };
    if (!body.session_id || !body.path) {
      return new Response("bad request", { status: 400 });
    }

    const h = request.headers;
    // Cloudflare-populated geo headers (available on the Workers runtime)
    const country = h.get("cf-ipcountry") || h.get("x-vercel-ip-country") || null;
    const region = h.get("cf-region") || h.get("x-vercel-ip-country-region") || null;
    const city = h.get("cf-ipcity") || h.get("x-vercel-ip-city") || null;
    const user_agent = h.get("user-agent")?.slice(0, 500) ?? null;

    await supabaseAdmin.from("analytics_events").insert({
      session_id: body.session_id.slice(0, 64),
      path: body.path.slice(0, 500),
      referrer: body.referrer?.slice(0, 500) || null,
      country,
      region,
      city: city ? decodeURIComponent(city) : null,
      user_agent,
    });

    return new Response("ok", {
      status: 200,
      headers: { "cache-control": "no-store" },
    });
  } catch (e) {
    console.error("track error", e);
    return new Response("error", { status: 500 });
  }
}
