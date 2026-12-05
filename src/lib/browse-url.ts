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
