import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { universalSearch } from "@/lib/search.server";

const QuerySchema = z.object({ q: z.string().max(120).default("") });

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const parsed = QuerySchema.safeParse({ q: searchParams.get("q") ?? "" });

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid query" }, { status: 400 });
  }

  const hits = await universalSearch(parsed.data.q);
  return NextResponse.json({ hits });
}
