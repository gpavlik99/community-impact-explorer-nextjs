import { NextRequest, NextResponse } from "next/server";
import { getSimilarTowns } from "@/lib/towns.server";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get("slug");
  if (!slug) return NextResponse.json({ error: "Missing slug" }, { status: 400 });
  const data = await getSimilarTowns(slug);
  return NextResponse.json(data);
}
