import { NextResponse } from "next/server";
import { getAnalytics } from "@/lib/analytics.server";

export async function GET() {
  try {
    const data = await getAnalytics();
    return NextResponse.json(data);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to load analytics" },
      { status: 500 },
    );
  }
}
