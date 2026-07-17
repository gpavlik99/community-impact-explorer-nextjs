"use client";

// Global command palette (⌘K / Ctrl+K) — fuzzy jump to towns, vendors,
// agencies, programs. Backed by the /api/search Route Handler.
import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import type { SearchHit } from "@/lib/search.server";
import { orgId, orgPath, programPath, townPath } from "@/lib/paths";

async function universalSearch(q: string): Promise<{ hits: SearchHit[] }> {
  const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
  if (!res.ok) throw new Error("Search failed");
  return res.json();
}

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const router = useRouter();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const { data, isFetching } = useQuery({
    queryKey: ["cmdk", q],
    queryFn: () => universalSearch(q),
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60,
    enabled: open,
  });
  const hits = data?.hits ?? [];

  const go = useCallback(
    (fn: () => void) => {
      setOpen(false);
      setQ("");
      fn();
    },
    [],
  );

  const towns = hits.filter((h) => h.type === "town");
  const vendors = hits.filter((h) => h.type === "vendor");
  const agencies = hits.filter((h) => h.type === "agency");
  const programs = hits.filter((h) => h.type === "program");

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput
        placeholder={isFetching ? "Searching…" : "Jump to a town, vendor, agency, or program… (⌘K)"}
        value={q}
        onValueChange={setQ}
      />
      <CommandList>
        <CommandEmpty>{q.length < 3 ? "Keep typing…" : "No matches."}</CommandEmpty>
        {towns.length > 0 && (
          <CommandGroup heading="Communities">
            {towns.map((h) => h.type === "town" && (
              <CommandItem
                key={`t-${h.slug}`}
                value={`town ${h.name}`}
                onSelect={() => go(() => router.push(townPath(h.slug)))}
              >
                <span className="font-medium">{h.name}</span>
                <span className="ml-2 text-xs text-muted-foreground">{h.subtitle}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {agencies.length > 0 && (
          <CommandGroup heading="Agencies">
            {agencies.map((h, i) => h.type === "agency" && (
              <CommandItem
                key={`a-${i}-${h.name}`}
                value={`agency ${h.name}`}
                onSelect={() => go(() => router.push(orgPath("agency", orgId(h.name), h.name)))}
              >
                <span className="font-medium">{h.name}</span>
                <span className="ml-2 text-xs text-muted-foreground">${(h.total / 1e6).toFixed(1)}M total</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {vendors.length > 0 && (
          <CommandGroup heading="Vendors">
            {vendors.map((h, i) => h.type === "vendor" && (
              <CommandItem
                key={`v-${i}-${h.name}`}
                value={`vendor ${h.name}`}
                onSelect={() => go(() => router.push(orgPath("vendor", orgId(h.name), h.name)))}
              >
                <span className="font-medium">{h.name}</span>
                <span className="ml-2 text-xs text-muted-foreground">${(h.total / 1e6).toFixed(1)}M total</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {programs.length > 0 && (
          <CommandGroup heading="Programs">
            {programs.map((h, i) => h.type === "program" && (
              <CommandItem
                key={`p-${i}-${h.name}`}
                value={`program ${h.name}`}
                onSelect={() => go(() => router.push(programPath(orgId(h.name), h.name)))}
              >
                <span className="font-medium">{h.name}</span>
                <span className="ml-2 text-xs text-muted-foreground">${(h.total / 1e6).toFixed(1)}M total</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
      </CommandList>
    </CommandDialog>
  );
}
