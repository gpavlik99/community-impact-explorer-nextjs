import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCommunitySummary } from "@/lib/summary.server";

const BodySchema = z.object({ slug: z.string().min(1).max(80) });

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  try {
    const result = await getCommunitySummary(parsed.data.slug);
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Unknown error" }, { status: 500 });
  }
}
