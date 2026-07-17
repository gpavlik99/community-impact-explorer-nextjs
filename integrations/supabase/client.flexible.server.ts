// Server-side Supabase client that prefers the service role key (bypasses RLS)
// but falls back to the publishable key when the service role isn't available
// (e.g. on Vercel where the managed Lovable Cloud service role isn't exposed).
//
// When falling back to the publishable key, RLS applies. Reads against tables
// with public SELECT policies still work; writes to admin-only tables will
// silently fail (and are caught by upstream try/catch).
import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';

function jwtRole(token: string | undefined): string | null {
  if (!token) return null;
  const payload = token.split('.')[1];
  if (!payload) return null;

  try {
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
    const decoded = JSON.parse(atob(padded)) as { role?: unknown };
    return typeof decoded.role === 'string' ? decoded.role : null;
  } catch {
    return null;
  }
}

function createFlexibleClient() {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const configuredServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const serviceKey = jwtRole(configuredServiceKey) === 'service_role' ? configuredServiceKey : undefined;
  const publishableKey =
    process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  const key = serviceKey ?? publishableKey;

  if (!url || !key) {
    const missing = [
      ...(!url ? ['SUPABASE_URL'] : []),
      ...(!key ? ['SUPABASE_SERVICE_ROLE_KEY or SUPABASE_PUBLISHABLE_KEY'] : []),
    ];
    throw new Error(`Missing Supabase environment variable(s): ${missing.join(', ')}`);
  }

  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });
}

let _client: ReturnType<typeof createFlexibleClient> | undefined;

// Drop-in replacement for `supabaseAdmin`. Use this for server-side queries
// that should run with admin privileges where available, but degrade
// gracefully (public read, no writes) when the service role is missing.
export const supabaseAdmin = new Proxy({} as ReturnType<typeof createFlexibleClient>, {
  get(_, prop, receiver) {
    if (!_client) _client = createFlexibleClient();
    return Reflect.get(_client, prop, receiver);
  },
});

export function hasServiceRole(): boolean {
  return jwtRole(process.env.SUPABASE_SERVICE_ROLE_KEY) === 'service_role';
}
