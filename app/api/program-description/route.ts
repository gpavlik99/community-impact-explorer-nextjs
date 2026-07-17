import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getProgramDescription } from "@/lib/summary.server";

const BodySchema = z.object({
  name: z.string().min(1).max(200),
  category: z.string().max(80).optional(),
  topAgency: z.string().max(120).optional(),
  topVendor: z.string().max(120).optional(),
  townCount: z.number().int().min(0).optional(),
});

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  const result = await getProgramDescription(parsed.data);
  return NextResponse.json(result);
}
