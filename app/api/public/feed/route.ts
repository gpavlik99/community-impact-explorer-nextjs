// Public JSON feed for saved searches. Same filters as /explore.
// Example: /api/public/feed?q=library&categoryKey=education&minAmount=100000
import { NextRequest } from "next/server";
import { z } from "zod";
import { fetchStatewidePayments } from "@/lib/datasets/cthru.server";

const filterSchema = z.object({
  town: z.string().max(80).optional(),
  year: z.string().max(10).optional(),
  agency: z.string().max(120).optional(),
  vendor: z.string().max(120).optional(),
  categoryKey: z.string().max(40).optional(),
  q: z.string().max(120).optional(),
  minAmount: z.coerce.number().min(0).max(1_000_000_000).optional(),
  limit: z.coerce.number().min(1).max(500).default(200),
});

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const raw: Record<string, string> = {};
  url.searchParams.forEach((v, k) => {
    if (v) raw[k] = v;
  });
  const parsed = filterSchema.safeParse(raw);
  if (!parsed.success) {
    return new Response(
      JSON.stringify({ error: "Invalid filters", issues: parsed.error.issues }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );
  }
  const { limit, ...filters } = parsed.data;
  const result = await fetchStatewidePayments(filters, limit);
  const body = {
    generated_at: new Date().toISOString(),
    source: "Massachusetts CTHRU statewide payments",
    query: filters,
    total_amount: result.totalAmount,
    row_count: result.rows.length,
    truncated: result.truncated,
    rows: result.rows,
  };
  return new Response(JSON.stringify(body, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
