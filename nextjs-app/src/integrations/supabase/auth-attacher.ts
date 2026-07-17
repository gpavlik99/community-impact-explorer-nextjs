import { supabase } from './client'

// Next.js Route Handlers are called via plain `fetch`, not RPC-style server
// functions, so there's no global client middleware to attach auth headers.
// Use `authFetch` in place of `fetch` from client components/hooks whenever
// the target Route Handler requires `requireSupabaseAuth`.
export async function authFetch(input: RequestInfo | URL, init: RequestInit = {}) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;

  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);

  return fetch(input, { ...init, headers });
}
