// Centralized URL builders, replacing TanStack Router's typed
// `<Link to="/x/$y" params={{y}} search={{...}} />` API. Next's <Link> just
// takes a plain href string, so routes with dynamic segments or query
// params build their href through these helpers instead.

export function orgId(name: string) {
  return encodeURIComponent(name.toLowerCase().replace(/\s+/g, "-").slice(0, 80));
}

export function townPath(slug: string) {
  return `/town/${slug}`;
}

export function townExplorePath(slug: string, params: Record<string, string | number | undefined> = {}) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") qs.set(k, String(v));
  }
  const s = qs.toString();
  return `/town/${slug}/explore${s ? `?${s}` : ""}`;
}

export function townReportPath(slug: string) {
  return `/town/${slug}/report`;
}

export function townDashboardPath(slug: string) {
  return `/town/${slug}/dashboard`;
}

export function programPath(id: string, name: string) {
  return `/program/${id}?name=${encodeURIComponent(name)}`;
}

export function orgPath(type: string, id: string, name: string) {
  return `/org/${type}/${id}?name=${encodeURIComponent(name)}`;
}
