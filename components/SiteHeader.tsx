import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="border-b border-border bg-background">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Link href="/" className="flex items-baseline gap-3">
          <span className="font-serif text-2xl text-foreground">Community Impact Explorer</span>
          <span className="hidden text-xs uppercase tracking-widest text-muted-foreground sm:inline">
            Massachusetts
          </span>
        </Link>
        <nav className="flex items-center gap-6 text-sm">
          <Link href="/explore" className="text-foreground hover:text-accent">
            Explore Spending
          </Link>
          <Link href="/dashboard" className="text-foreground hover:text-accent">
            Dashboard
          </Link>
          <Link href="/compare?scope=town&items=" className="text-foreground hover:text-accent">
            Compare
          </Link>
          <Link href="/explorer" className="text-foreground hover:text-accent">
            Communities
          </Link>
          <Link href="/sources" className="text-foreground hover:text-accent">
            Data Sources
          </Link>
          <span className="hidden text-xs text-muted-foreground lg:inline" aria-hidden="true">
            ⌘K to search
          </span>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-border bg-secondary/40">
      <div className="mx-auto max-w-6xl px-6 py-10 text-sm text-muted-foreground">
        <p className="font-serif text-base text-foreground">
          A public transparency tool. Not affiliated with the Commonwealth of Massachusetts.
        </p>
        <p className="mt-2">
          Data is drawn from public state datasets and reflects only what has been published.
          See <Link href="/sources" className="underline">Data Sources</Link> for details.
        </p>
      </div>
    </footer>
  );
}
