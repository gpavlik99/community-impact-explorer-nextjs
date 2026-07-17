import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { supabaseAdmin } from "@/integrations/supabase/client.flexible.server";
import { fetchTownSpending } from "@/lib/datasets/cthru.server";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug: rawSlug } = await params;
  const slug = rawSlug.slice(0, 80);
  const { data: town } = await supabaseAdmin
    .from("municipalities")
    .select("slug, name, kind, county, population")
    .eq("slug", slug)
    .maybeSingle();
  if (!town) return new Response("Not found", { status: 404 });
  const spending = await fetchTownSpending(town.name);

  // Pull cached AI narrative if we have one — never block PDF on AI calls.
  const { data: cachedSummary } = await supabaseAdmin
    .from("ai_summary_cache")
    .select("summary")
    .eq("town_slug", slug)
    .maybeSingle();

  const pdf = await PDFDocument.create();
  let page = pdf.addPage([612, 792]);
  const serif = await pdf.embedFont(StandardFonts.TimesRoman);
  const serifBold = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const sans = await pdf.embedFont(StandardFonts.Helvetica);
  const navy = rgb(0.07, 0.12, 0.28);
  const ink = rgb(0.12, 0.12, 0.14);
  const muted = rgb(0.42, 0.42, 0.46);

  let y = 740;
  page.drawText("COMMUNITY IMPACT BRIEF", {
    x: 56, y, size: 9, font: sans, color: rgb(0.62, 0.3, 0.15),
  });
  y -= 28;
  page.drawText(town.name, { x: 56, y, size: 36, font: serifBold, color: navy });
  y -= 22;
  page.drawText(
    `${town.kind}${town.county ? " · " + town.county + " County" : ""}${
      town.population ? " · pop " + town.population.toLocaleString() : ""
    }`,
    { x: 56, y, size: 11, font: sans, color: muted },
  );

  y -= 40;
  page.drawText("Total visible state payments", { x: 56, y, size: 10, font: sans, color: muted });
  y -= 22;
  page.drawText(money(spending.total), { x: 56, y, size: 28, font: serifBold, color: ink });

  y -= 36;
  page.drawText("Top agencies", { x: 56, y, size: 13, font: serifBold, color: navy });
  y -= 18;
  for (const a of spending.byAgency.slice(0, 6)) {
    page.drawText(truncate(a.agency, 60), { x: 56, y, size: 11, font: serif, color: ink });
    page.drawText(money(a.amount), { x: 440, y, size: 11, font: sans, color: ink });
    y -= 16;
  }

  y -= 18;
  page.drawText("Top vendors & partners", { x: 56, y, size: 13, font: serifBold, color: navy });
  y -= 18;
  for (const v of spending.byVendor.slice(0, 6)) {
    page.drawText(truncate(v.vendor, 60), { x: 56, y, size: 11, font: serif, color: ink });
    page.drawText(money(v.amount), { x: 440, y, size: 11, font: sans, color: ink });
    y -= 16;
  }

  // ----- AI community summary -----
  const rawSummary = cachedSummary?.summary?.trim();
  let narrative = "";
  if (rawSummary) {
    try {
      const parsed = JSON.parse(rawSummary);
      const parts = [parsed.overview, parsed.insight, parsed.sources].filter(Boolean);
      narrative = parts.join("\n\n");
    } catch {
      narrative = rawSummary;
    }
  }
  if (narrative) {
    page = pdf.addPage([612, 792]);
    y = 740;
    page.drawText("COMMUNITY SUMMARY", { x: 56, y, size: 9, font: sans, color: rgb(0.62, 0.3, 0.15) });
    y -= 24;
    page.drawText("In plain language", { x: 56, y, size: 22, font: serifBold, color: navy });
    y -= 28;
    for (const para of narrative.split(/\n\n+/)) {
      const result = drawWrapped(page, para, { x: 56, y, maxWidth: 500, font: serif, size: 12, lineHeight: 16, color: ink });
      page = result.page ?? page;
      y = result.y - 10;
      if (y < 100) {
        page = pdf.addPage([612, 792]);
        y = 740;
      }
    }
  }

  // Footer on last page
  page.drawText(
    `Generated ${new Date().toLocaleDateString()} · Sources: data.mass.gov, CTHRU statewide payments, MA municipalities registry`,
    { x: 56, y: 56, size: 9, font: sans, color: muted },
  );

  const bytes = await pdf.save();
  return new Response(bytes as BlobPart as BodyInit, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${slug}-brief.pdf"`,
      "Cache-Control": "public, max-age=3600",
    },
  });
}

function money(n: number) {
  if (!isFinite(n)) return "—";
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}
function truncate(s: string, n: number) {
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}

/** Word-wrap helper for pdf-lib (which has no built-in text wrapping). */
function drawWrapped(
  page: PDFPage,
  text: string,
  opts: { x: number; y: number; maxWidth: number; font: PDFFont; size: number; lineHeight: number; color: ReturnType<typeof rgb> },
): { y: number; page: PDFPage | null } {
  const { x, maxWidth, font, size, lineHeight, color } = opts;
  let y = opts.y;
  const words = text.split(/\s+/);
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    const width = font.widthOfTextAtSize(test, size);
    if (width > maxWidth && line) {
      page.drawText(line, { x, y, size, font, color });
      y -= lineHeight;
      line = w;
    } else {
      line = test;
    }
  }
  if (line) {
    page.drawText(line, { x, y, size, font, color });
    y -= lineHeight;
  }
  return { y, page: null };
}
