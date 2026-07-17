# Community Impact Explorer — Next.js port

Converted from the original Lovable app (TanStack Start + Vite) to **Next.js 16, App Router**.

## Setup

```bash
npm install
cp .env.example .env.local   # fill in your Supabase + AI keys
npm run dev
```

Then `npm run build` to verify a production build before deploying.

## What changed, architecturally

- **Routing**: TanStack file routes (`routes/town.$slug.tsx`) → Next App Router
  (`app/town/[slug]/page.tsx`). Pathless-layout routes like `town_.$slug.explore.tsx`
  became their own nested route folders (`app/town/[slug]/explore/page.tsx`).
- **Data loading**: Routes that used `ensureQueryData` (SSR-blocking) are now plain
  **Server Components** that call the server-only `lib/*.server.ts` functions directly
  — no API round-trip needed. Routes that used lazy/client-side `useQuery` (AI summaries,
  "similar towns", etc.) became **Client Components** hitting small Route Handlers under
  `app/api/*`.
- **Server functions → Route Handlers**: every `createServerFn` in `lib/*.functions.ts`
  became a Next Route Handler in `app/api/*/route.ts`. The actual business logic in
  `lib/*.server.ts` was framework-agnostic already and ported unchanged; a couple of
  `.functions.ts` files that had inline logic (`summary`, `funding`, `towns`, `analytics`)
  were split into new `lib/*.server.ts` modules.
- **Auth**: the global TanStack `functionMiddleware` pattern doesn't exist in Next, so:
  - `integrations/supabase/auth-middleware.ts` is now a plain `requireSupabaseAuth(request)`
    helper called at the top of any Route Handler that needs an authenticated user.
  - `integrations/supabase/auth-attacher.ts` is now `authFetch()`, a `fetch` wrapper that
    attaches the Supabase bearer token — use it instead of raw `fetch` when calling a
    protected Route Handler from a client component.
- **Env vars**: `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY` → `NEXT_PUBLIC_SUPABASE_URL`
  / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Everything else (`SUPABASE_SERVICE_ROLE_KEY`,
  `LOVABLE_API_KEY`, `SOCRATA_APP_TOKEN`, ...) is unchanged.
- **Error handling**: TanStack's `errorComponent`/`notFoundComponent` → Next's
  `app/error.tsx` / `app/not-found.tsx`. The low-level h3/Nitro error-recovery workaround
  (`lib/error-capture.ts`, the custom `server.ts` SSR wrapper) doesn't apply to Next and
  was dropped in favor of `app/global-error.tsx`.
- **Fonts**: kept as the original `<link>`-tag Google Fonts approach rather than
  `next/font/google`, since Zilla Slab isn't published in weight 900 on Google Fonts (the
  original app already relied on the browser's synthetic bold for that weight).
- **UI components**: all shadcn/Radix primitives and the app's own interactive components
  are marked `"use client"` — this app is UI-heavy and largely client-interactive, so
  Server/Client boundaries were kept simple rather than over-optimized.

## Known follow-ups

- I couldn't fully exercise the app end-to-end here (no live Supabase project, no
  outbound network to Supabase/Socrata/the AI gateway from this sandbox) — the build is
  clean and type-checked, but give it a real smoke test against your data once deployed.
- Tailwind's dynamic `md:col-span-${n}` classes in a couple of dashboard forms won't be
  picked up by Tailwind's content scanner (this bug already existed in the original Vite
  app — not introduced by the migration).
- `vercel.json` / `components.json` from the original repo weren't carried over; Next's
  own build output works on Vercel with zero config, and shadcn's `components.json` isn't
  needed unless you plan to keep using the shadcn CLI to add components.
