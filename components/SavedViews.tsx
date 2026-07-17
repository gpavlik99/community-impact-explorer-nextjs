"use client";

import { useEffect, useState } from "react";

type SavedView = { name: string; search: string; savedAt: number };

type Props = {
  /** Stable key per page (e.g. "explore", "explorer", "town:boston:explore"). */
  storageKey: string;
  /** Current URL search string (without leading "?"). */
  currentSearch: string;
  /** Called when user picks a saved view — receives the search string to apply. */
  onApply: (search: string) => void;
};

const PREFIX = "cie:savedViews:";

function read(key: string): SavedView[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function write(key: string, views: SavedView[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(PREFIX + key, JSON.stringify(views));
}

export function SavedViews({ storageKey, currentSearch, onApply }: Props) {
  const [views, setViews] = useState<SavedView[]>([]);
  const [name, setName] = useState("");
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setViews(read(storageKey));
  }, [storageKey]);

  const refresh = () => setViews(read(storageKey));

  const save = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const next: SavedView[] = [
      { name: trimmed, search: currentSearch, savedAt: Date.now() },
      ...read(storageKey).filter((v) => v.name !== trimmed),
    ].slice(0, 25);
    write(storageKey, next);
    setName("");
    refresh();
  };

  const remove = (n: string) => {
    write(
      storageKey,
      read(storageKey).filter((v) => v.name !== n),
    );
    refresh();
  };

  const copyLink = async () => {
    if (typeof window === "undefined") return;
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="border border-border bg-secondary/40">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs uppercase tracking-widest text-muted-foreground">
            My views
          </span>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="text-xs uppercase tracking-widest text-foreground hover:text-accent"
          >
            {open ? "Hide" : `${views.length} saved`}
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {currentSearch && (
            <a
              href={`/api/public/feed?${currentSearch}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 border border-border bg-background px-3 py-1.5 text-xs uppercase tracking-widest text-foreground hover:border-foreground"
              title="Open this filter as a JSON feed"
            >
              JSON feed
            </a>
          )}
          <button
            type="button"
            onClick={copyLink}
            className="inline-flex items-center gap-2 border border-border bg-background px-3 py-1.5 text-xs uppercase tracking-widest text-foreground hover:border-foreground"
          >
            {copied ? "Link copied" : "Copy link"}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-border px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Name this view (e.g. Housing in Boston)"
              className="flex-1 min-w-[12rem] border border-border bg-background px-3 py-1.5 text-sm text-foreground focus:border-foreground outline-none"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  save();
                }
              }}
            />
            <button
              type="button"
              onClick={save}
              disabled={!name.trim()}
              className="inline-flex items-center gap-2 bg-foreground px-4 py-1.5 text-xs uppercase tracking-widest text-background disabled:opacity-40"
            >
              Save current
            </button>
          </div>

          {views.length === 0 ? (
            <p className="mt-3 text-xs text-muted-foreground">
              No saved views yet. Configure the filters above, then save this view to come
              back to it from any device using the link, or from this browser using the list
              below.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-border border border-border bg-background">
              {views.map((v) => (
                <li
                  key={v.name}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                >
                  <button
                    type="button"
                    onClick={() => onApply(v.search)}
                    className="text-left text-sm text-foreground hover:text-accent"
                  >
                    {v.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(v.name)}
                    className="text-xs uppercase tracking-widest text-muted-foreground hover:text-accent"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
