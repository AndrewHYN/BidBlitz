"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Bookmark, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { buildBrowseUrl, type BrowseFilterValues } from "@/lib/browse-url";

const KEY = "bidblitz:saved-searches:v1";
const CHANGE = "bidblitz-searches-changed";
const LIMIT = 5;
type Saved = { label: string; href: string };

function snapshot() {
  try { return localStorage.getItem(KEY) ?? ""; } catch { return ""; }
}

function entries(raw: string): Saved[] {
  try {
    const list: unknown = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return list.filter((item): item is Saved => typeof item?.label === "string" &&
      typeof item.href === "string" && item.href.startsWith("/browse?")).slice(0, LIMIT);
  } catch { return []; }
}

function subscribe(update: () => void) {
  window.addEventListener("storage", update);
  window.addEventListener(CHANGE, update);
  return () => {
    window.removeEventListener("storage", update);
    window.removeEventListener(CHANGE, update);
  };
}

function write(next: Saved[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(CHANGE));
    return true;
  } catch {
    toast.error("Your browser couldn’t save this search on this device.");
    return false;
  }
}

function searchLabel(v: BrowseFilterValues, categoryName?: string) {
  return [v.q, categoryName ?? v.category, v.location,
    v.kind === "SERVICE" ? "Services" : v.kind === "SALE" ? "Items for sale" : v.kind,
    v.condition, v.min && "From US$" + Number(v.min) / 100,
    v.max && "Up to US$" + Number(v.max) / 100, v.recent && "This week",
    v.sort === "price-asc" ? "Lowest price first" : v.sort === "price-desc" ? "Highest price first" : ""
  ].filter(Boolean).join(" · ") || "Latest listings";
}

export function SavedSearches({ filters, categoryName }: { filters?: BrowseFilterValues; categoryName?: string }) {
  const raw = useSyncExternalStore(subscribe, snapshot, () => "");
  const saved = entries(raw);
  const href = filters ? buildBrowseUrl(filters) : null;
  const selected = saved.some(item => item.href === href);
  if (!href && !saved.length) return null;

  function save() {
    if (!filters || !href) return;
    const current = entries(snapshot());
    if (current.some(item => item.href === href)) return;
    if (current.length >= LIMIT) { toast.info("Remove one saved search to make room for another."); return; }
    if (write([...current, { href, label: searchLabel(filters, categoryName) }])) toast.success("Search saved on this device");
  }

  return (
    <section aria-label="Saved searches" className="flex min-w-0 flex-wrap items-center gap-2">
      {href && <Button type="button" variant="outline" disabled={selected} onClick={save} className="min-h-11">
        <Bookmark aria-hidden /> {selected ? "Search saved" : "Save this search"}
      </Button>}
      {saved.length > 0 && <div className="w-full space-y-2">
        <h2 className="text-sm font-semibold">Your saved searches</h2>
        <ul className="flex flex-wrap gap-2">
          {saved.map(item => <li key={item.href} className="flex max-w-full items-center rounded-lg border bg-card">
            <Link href={item.href} prefetch={false} className="flex min-h-11 min-w-0 items-center break-words px-3 py-2 text-sm font-medium text-primary hover:underline">{item.label}</Link>
            <button type="button" className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-muted" aria-label={"Remove saved search " + item.label}
              onClick={() => { if (write(entries(snapshot()).filter(row => row.href !== item.href))) toast.success("Saved search removed"); }}><X className="size-4" aria-hidden /></button>
          </li>)}
        </ul>
      </div>}
    </section>
  );
}
