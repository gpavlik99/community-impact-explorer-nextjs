// Next.js Route Handler auth guard.
//
// The original TanStack Start version of this file was a global
// `createMiddleware` that wrapped every server function. Next.js Route
// Handlers don't have that global-middleware concept, so this is now a
// plain function: call `requireSupabaseAuth(request)` at the top of any
// Route Handler that needs an authenticated user. It throws on failure —
// wrap the call in try/catch and return a 401 (see lib/api-auth.ts for a
// ready-made wrapper) or let a route-level try/catch handle it.
import { createClient } from '@supabase/supabase-js'
import type { Database } from './types'

export async function requireSupabaseAuth(request: Request) {
  const SUPABASE_URL = process.env.SUPABASE_URL;
  const SUPABASE_PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY;

  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
    const missing = [
      ...(!SUPABASE_URL ? ['SUPABASE_URL'] : []),
      ...(!SUPABASE_PUBLISHABLE_KEY ? ['SUPABASE_PUBLISHABLE_KEY'] : []),
    ];
    const message = `Missing Supabase environment variable(s): ${missing.join(', ')}.`;
    console.error(`[Supabase] ${message}`);
    throw new Error(message);
  }

  if (!request?.headers) {
    throw new Error('Unauthorized: No request headers available');
  }

  const authHeader = request.headers.get('authorization');

  if (!authHeader) {
    throw new Error('Unauthorized: No authorization header provided');
  }

  if (!authHeader.startsWith('Bearer ')) {
    throw new Error('Unauthorized: Only Bearer tokens are supported');
  }

  const token = authHeader.replace('Bearer ', '');
  if (!token) {
    throw new Error('Unauthorized: No token provided');
  }

  const supabase = createClient<Database>(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY,
    {
      global: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
      auth: {
        storage: undefined,
        persistSession: false,
        autoRefreshToken: false,
      },
    }
  );

  const { data, error } = await supabase.auth.getClaims(token);
  if (error || !data?.claims) {
    throw new Error('Unauthorized: Invalid token');
  }

  if (!data.claims.sub) {
    throw new Error('Unauthorized: No user ID found in token');
  }

  return {
    supabase,
    userId: data.claims.sub as string,
    claims: data.claims,
  };
}
