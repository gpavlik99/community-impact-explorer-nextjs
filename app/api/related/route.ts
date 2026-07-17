import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { fetchRelated } from "@/lib/related.server";

const QuerySchema = z.object({
  kind: z.enum(["vendor", "agency", "program"]),
  name: z.string().min(1).max(200),
});

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const parsed = QuerySchema.safeParse({
    kind: searchParams.get("kind"),
    name: searchParams.get("name"),
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid query" }, { status: 400 });
  }
  const data = await fetchRelated(parsed.data.kind, parsed.data.name);
  return NextResponse.json(data);
}
