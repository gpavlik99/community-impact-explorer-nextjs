import {
  fetchTownSpending,
  fetchTownPayments,
  fetchStatewidePayments,
} from "@/lib/datasets/cthru.server";
import { supabaseAdmin } from "@/integrations/supabase/client.flexible.server";

export async function getTownProfile(slug: string) {
  const { data: town } = await supabaseAdmin
    .from("municipalities")
    .select("slug, name, kind, county, population")
    .eq("slug", slug)
    .maybeSingle();
  if (!town) return { town: null, spending: null };
  const spending = await fetchTownSpending(town.name);
  return { town, spending };
}

export type PaymentFilters = {
  year?: string;
  agency?: string;
  vendor?: string;
  categoryKey?: string;
  q?: string;
  minAmount?: number;
};

export async function getTownPayments(slug: string, filters: PaymentFilters) {
  const { data: town } = await supabaseAdmin
    .from("municipalities")
    .select("slug, name, kind, county, population")
    .eq("slug", slug)
    .maybeSingle();
  if (!town) return { town: null, payments: null };
  const payments = await fetchTownPayments(town.name, filters);
  return { town, payments };
}

export async function getStatewidePayments(filters: PaymentFilters & { town?: string }) {
  const payments = await fetchStatewidePayments(filters);
  return { payments };
}
