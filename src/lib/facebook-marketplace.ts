// Sellers can cross-list an item by putting its public Marketplace URL on the
// last line of the description. The existing listing review covers the link.
export function marketplaceItemUrl(raw: string): string | null {
  try {
    const url = new URL(raw);
    const item = /^\/marketplace\/item\/([1-9]\d{0,29})\/?$/.exec(url.pathname);
    if (!item || url.protocol !== "https:" || url.username || url.password || url.port ||
        !["facebook.com", "www.facebook.com", "m.facebook.com"].includes(url.hostname)) return null;
    return `https://www.facebook.com/marketplace/item/${item[1]}/`;
  } catch {
    return null;
  }
}

export function readMarketplaceLink(description: string) {
  const lines = description.trimEnd().split("\n");
  const url = marketplaceItemUrl(lines.at(-1)?.trim() ?? "");
  // Preserve older listings whose entire description happened to be a URL.
  const body = lines.slice(0, -1).join("\n").trimEnd();
  return url && body ? { text: body, url } : { text: description, url: null };
}

export function listingDescriptionFromForm(form: FormData): { value: string } | { error: string } {
  const text = String(form.get("description") ?? "").trim();
  const raw = String(form.get("facebookItem") ?? "").trim();
  if (!raw) return { value: text };
  const url = marketplaceItemUrl(raw);
  if (!url) return { error: "Open the item on Facebook and paste its full facebook.com/marketplace/item/ link." };
  if (text.length < 10) return { error: "Describe the item in at least 10 characters." };
  const value = text + "\n\n" + url;
  return value.length <= 5000 ? { value } : { error: "Shorten the description so it fits with your Marketplace link." };
}
