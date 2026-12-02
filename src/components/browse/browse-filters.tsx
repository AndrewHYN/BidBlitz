"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MapPin, Search, SlidersHorizontal, X } from "lucide-react";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectGroup,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CONDITIONS, conditionLabels, SORTS } from "@/lib/validation";
import { categoryIcon } from "@/lib/category-icons";
import { groupedCategories } from "@/lib/category-taxonomy";
import { PUBLIC_AUCTIONS_ENABLED } from "@/lib/launch-features";
import { formatMoney, money, parseMoneyToMinor } from "@/lib/money";

/**
 * Filter bar for /browse. Every change builds a fresh, shareable URL and
 * `router.replace`s it (never `push`, so filtering doesn't bury the back
 * button). Changing a filter always drops `page` — page 1 is the only honest
 * landing after the result set changes.
 *
 * State is seeded from server props; the page re-keys this component whenever
 * the validated URL state changes (own navigation, browser back/forward, a
 * link from elsewhere), so the controls can never drift from the URL without
 * a synchronising effect.
 */

export type BrowseFilterValues = {
  kind: "" | "SALE" | "AUCTION" | "SERVICE";
  q: string;
  /** category slug, "" = all */
  category: string;
  /** condition value, "" = all */
  condition: string;
  min: string;
  max: string;
  sort: string;
  location?: string;
  recent?: boolean;
};

export type CategoryOption = {
  slug: string;
  name: string;
  emoji: string | null;
};

/** Radix Select items cannot hold an empty-string value; "all" is our sentinel. */
const ALL = "all";

export function buildBrowseUrl(values: BrowseFilterValues): string {
  const params = new URLSearchParams();
  if (values.kind) params.set("kind", values.kind);
  const q = values.q.trim();
  if (q) params.set("q", q);
  if (values.category) params.set("category", values.category);
  if (values.condition) params.set("condition", values.condition);
  const min = values.min.trim();
  if (min) params.set("min", min);
  const max = values.max.trim();
  if (max) params.set("max", max);
  if (values.location?.trim()) params.set("location", values.location.trim());
  if (values.recent) params.set("recent", "1");
  params.set("sort", values.sort || "newest");
  // No `page` here: any filter change resets to page 1 by construction.
  return `/browse?${params.toString()}`;
}

/**
 * The URL keeps whole minor units (the server contract), but the controls
 * speak dollars — customers should never have to know what a minor unit is.
 * `minorToDollars("1250") -> "12.50"`, `parseMoneyToMinor("12.50") -> 1250n`.
 */
function minorToDollars(minor: string): string {
  if (!minor) return "";
  try {
    return formatMoney(money(minor)).replace(/[^0-9.]/g, "");
  } catch {
    return "";
  }
}

export function BrowseFilters({
  initial,
  categories,
}: {
  initial: BrowseFilterValues;
  categories: CategoryOption[];
}) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [locationDraft, setLocationDraft] = useState(initial.location ?? "");
  const [locationOpen, setLocationOpen] = useState(false);
  // Price drafts live in dollars and only reach the URL when committed
  // (blur or submit), so typing never triggers a navigation per keystroke.
  const [minDraft, setMinDraft] = useState(() => minorToDollars(initial.min));
  const [maxDraft, setMaxDraft] = useState(() => minorToDollars(initial.max));
  const [priceError, setPriceError] = useState<string | null>(null);

  const PRICE_ERROR = "Enter a price in dollars, e.g. 25 or 12.50.";

  /** Fold whatever is typed into the price boxes into the next URL state. */
  function foldDrafts(next: BrowseFilterValues): {
    merged: BrowseFilterValues;
    invalid: boolean;
  } {
    const merged = { ...next };
    let invalid = false;
    const drafts = [
      ["min", minDraft] as const,
      ["max", maxDraft] as const,
    ];
    for (const [which, draft] of drafts) {
      const trimmed = draft.trim();
      if (trimmed === "") {
        // A cleared box means "no limit" — drop any committed value.
        if (merged[which] !== "") merged[which] = "";
        continue;
      }
      const minor = parseMoneyToMinor(trimmed);
      if (minor === null) {
        invalid = true;
        continue;
      }
      merged[which] = minor.toString();
    }
    return { merged, invalid };
  }

  function apply(next: BrowseFilterValues) {
    const { merged, invalid } = foldDrafts(next);
    setPriceError(invalid ? PRICE_ERROR : null);
    setValues(merged);
    router.replace(buildBrowseUrl(merged));
  }

  function patch(part: Partial<BrowseFilterValues>) {
    apply({ ...values, ...part });
  }

  function commitPrice(which: "min" | "max") {
    const draft = (which === "min" ? minDraft : maxDraft).trim();
    if (draft === "") {
      setPriceError(null);
      if (values[which] !== "") apply({ ...values, [which]: "" });
      return;
    }
    const minor = parseMoneyToMinor(draft);
    if (minor === null) {
      // Keep what was typed so it can be fixed — the message says how.
      setPriceError(PRICE_ERROR);
      return;
    }
    setPriceError(null);
    const asMinor = minor.toString();
    if (asMinor !== values[which]) apply({ ...values, [which]: asMinor });
  }

  function submitSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    apply({ ...values, q: values.q });
  }

  // Which of the secondary filters are actually set, so the collapsed panel
  // can say so instead of hiding the fact that results are narrowed.
  const [filtersOpen, setFiltersOpen] = useState(
    () => Boolean(initial.category || initial.condition || initial.min || initial.max || initial.sort !== "newest")
  );
  const activeFilterCount = [values.category, values.condition, values.min, values.max].filter(
    Boolean
  ).length;

  return (
    <section
      data-testid="browse-filters"
      aria-label="Filter listings"
      className="bidblitz-surface space-y-4 rounded-2xl border p-4 sm:p-5"
    >
      <div role="group" aria-label="Listing type" className={`grid ${PUBLIC_AUCTIONS_ENABLED ? "grid-cols-4" : "grid-cols-3"} gap-1 rounded-lg bg-muted p-1`}>
        {[
          { key: "" as const, label: "All" },
          { key: "SALE" as const, label: "Sales" },
          ...(PUBLIC_AUCTIONS_ENABLED ? [{ key: "AUCTION" as const, label: "Auctions" }] : []),
          { key: "SERVICE" as const, label: "Services" },
        ].map(({ key, label }) => (
          <button type="button" key={label} aria-pressed={values.kind === key}
            onClick={() => patch({ kind: key })}
            className={values.kind === key
              ? "min-h-11 rounded-md bg-background px-1 text-xs font-semibold text-foreground ring-1 ring-inset ring-primary/65 sm:text-sm"
              : "min-h-11 rounded-md px-1 text-xs font-medium text-muted-foreground hover:text-foreground sm:text-sm"}>
            {label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Dialog open={locationOpen} onOpenChange={(open) => {
          setLocationOpen(open);
          if (open) setLocationDraft(values.location ?? "");
        }}>
          <DialogTrigger asChild>
            <Button type="button" variant="outline" className="max-w-full">
              <MapPin aria-hidden />
              <span className="truncate">{values.location || "Nearby · Choose location"}</span>
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogTitle>Browse nearby</DialogTitle>
            <DialogDescription>Find items in a Zimbabwean town or suburb.</DialogDescription>
            <form method="get" className="space-y-3" onSubmit={(event) => {
              event.preventDefault();
              patch({ location: locationDraft.trim() });
              setLocationOpen(false);
            }}>
              <Label htmlFor="browse-location">Town or suburb</Label>
              <Input id="browse-location" name="location" list="browse-towns" maxLength={80}
                value={locationDraft} onChange={(event) => setLocationDraft(event.target.value)}
                placeholder="e.g. Harare or Avondale" />
              <datalist id="browse-towns">
                {["Harare", "Bulawayo", "Chitungwiza", "Gweru", "Mutare", "Masvingo", "Kwekwe", "Kadoma", "Marondera", "Victoria Falls"].map((town) => <option key={town} value={town} />)}
              </datalist>
              <div className="flex flex-wrap gap-2">
                <DialogClose asChild>
                  <Button type="button" variant="outline" onClick={() => patch({ location: "" })}>All Zimbabwe</Button>
                </DialogClose>
                <Button type="submit">Apply location</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
        <Button type="button" variant="outline" aria-expanded={filtersOpen} aria-controls="browse-advanced-filters"
          data-testid="browse-filters-toggle" onClick={() => setFiltersOpen(!filtersOpen)}>
          <SlidersHorizontal aria-hidden /> Filters{activeFilterCount > 0 && ` (${activeFilterCount})`}
        </Button>
        <Button type="button" variant={values.recent ? "default" : "outline"} aria-pressed={Boolean(values.recent)}
          onClick={() => patch({ recent: !values.recent, sort: "newest" })}>Just listed</Button>
      </div>
      <form
      onSubmit={submitSearch}
      /* GET, stated rather than defaulted. This is a genuine navigation form —
         a query string IS the correct result — and it carries no secrets, so
         unlike the action-driven forms it is safe to put in the URL. See
         login-form.tsx for why those must not default to GET. */
      method="get"
      className="space-y-4"
    >
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-0 flex-[1_1_14rem] space-y-1.5">
            <Label htmlFor="browse-q">Search</Label>
            <Input
              id="browse-q"
              name="q"
              type="search"
              data-testid="browse-search"
              value={values.q}
              onChange={(event) => setValues((v) => ({ ...v, q: event.target.value }))}
              placeholder="What are you looking for?"
              autoComplete="off"
            />
          </div>
          <Button type="submit">
            <Search aria-hidden />
            Search
          </Button>
        </div>

        <div
          id="browse-advanced-filters"
          data-testid="browse-advanced-filters"
          hidden={!filtersOpen}
        >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="browse-category">Category</Label>
            <Select
              value={values.category || ALL}
              onValueChange={(value) =>
                patch({ category: value === ALL ? "" : value })
              }
            >
              <SelectTrigger
                id="browse-category"
                type="button"
                data-testid="browse-category"
                className="w-full"
              >
                <SelectValue placeholder="All categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All categories</SelectItem>
                {[...groupedCategories(categories, "SALE"), ...groupedCategories(categories, "SERVICE")]
                  .map((section) => (
                    <SelectGroup key={section.label}>
                      <SelectLabel>{section.label}</SelectLabel>
                      {section.categories.map((category) => {
                        const Icon = categoryIcon(category.slug);
                        return (
                          <SelectItem key={category.slug} value={category.slug}>
                            <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                            {category.name}
                          </SelectItem>
                        );
                      })}
                    </SelectGroup>
                  ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="browse-condition">Condition</Label>
            <Select
              value={values.condition || ALL}
              onValueChange={(value) =>
                patch({ condition: value === ALL ? "" : value })
              }
            >
              <SelectTrigger
                id="browse-condition"
                type="button"
                data-testid="browse-condition"
                className="w-full"
              >
                <SelectValue placeholder="Any condition" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Any condition</SelectItem>
                {CONDITIONS.map((condition) => (
                  <SelectItem key={condition} value={condition}>
                    {conditionLabels[condition]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="browse-sort">Sort by</Label>
            <Select value={values.sort} onValueChange={(value) => patch({ sort: value })}>
              <SelectTrigger
                id="browse-sort"
                type="button"
                data-testid="browse-sort"
                className="w-full"
              >
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                {SORTS.filter(({ value }) => value !== "ending-soon" && value !== "most-bids").map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="browse-min">Min price</Label>
            <Input
              id="browse-min"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={minDraft}
              onChange={(event) => {
                setMinDraft(event.target.value);
                setPriceError(null);
              }}
              onBlur={() => commitPrice("min")}
              placeholder="From"
              aria-invalid={priceError ? true : undefined}
              aria-describedby={
                priceError ? "browse-price-hint browse-price-error" : "browse-price-hint"
              }
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="browse-max">Max price</Label>
            <Input
              id="browse-max"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={maxDraft}
              onChange={(event) => {
                setMaxDraft(event.target.value);
                setPriceError(null);
              }}
              onBlur={() => commitPrice("max")}
              placeholder="To"
              aria-invalid={priceError ? true : undefined}
              aria-describedby={
                priceError ? "browse-price-hint browse-price-error" : "browse-price-hint"
              }
            />
          </div>
        </div>
        </div>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
        <div className="space-y-1">
          <p id="browse-price-hint" className="text-xs text-muted-foreground">
            Prices in dollars, such as 25 or 12.50. Filters by each
            asking price.
          </p>
          {priceError && (
            <p
              id="browse-price-error"
              role="alert"
              className="text-xs font-medium text-destructive"
            >
              {priceError}
            </p>
          )}
        </div>
        <Button asChild variant="ghost" size="sm">
          <Link href="/browse" aria-label="Clear all filters">
            <X aria-hidden />
            Clear filters
          </Link>
        </Button>
      </div>
    </section>
  );
}
