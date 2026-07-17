import { NextRequest, NextResponse } from "next/server";
import { searchTowns } from "@/lib/towns.server";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") ?? "";
  const data = await searchTowns(q);
  return NextResponse.json(data);
}
