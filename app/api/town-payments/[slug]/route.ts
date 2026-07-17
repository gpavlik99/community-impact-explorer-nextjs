import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getTownPayments } from "@/lib/funding.server";

const QuerySchema = z.object({
  year: z.string().max(10).optional(),
  agency: z.string().max(120).optional(),
  vendor: z.string().max(120).optional(),
  categoryKey: z.string().max(40).optional(),
  q: z.string().max(120).optional(),
  minAmount: z.coerce.number().min(0).max(1_000_000_000).optional(),
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const { searchParams } = new URL(request.url);
  const raw: Record<string, string> = {};
  searchParams.forEach((v, k) => {
    if (v) raw[k] = v;
  });
  const parsed = QuerySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid filters" }, { status: 400 });
  }
  const data = await getTownPayments(slug, parsed.data);
  return NextResponse.json(data);
}
