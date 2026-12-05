import { describe, expect, it } from "vitest";
import { listingDescriptionFromForm, marketplaceItemUrl, readMarketplaceLink } from "./facebook-marketplace";

const url = "https://www.facebook.com/marketplace/item/1234/";
describe("seller-submitted Marketplace links", () => {
  it("canonicalizes item links and drops tracking parameters", () => {
    expect(marketplaceItemUrl("https://m.facebook.com/marketplace/item/1234?ref=share")).toBe(url);
  });
  it.each(["https://www.facebook.com.evil.example/marketplace/item/1234", "https://facebook.com/profile/1234",
    "https://user@facebook.com/marketplace/item/1234", "http://facebook.com/marketplace/item/1234",
    "javascript:alert(1)", "https://facebook.com/share/unknown"])("rejects %s", input => {
    expect(marketplaceItemUrl(input)).toBeNull();
  });
  it("round-trips the editable body and leaves previous prose intact", () => {
    const form = new FormData();
    form.set("description", "Desk with two drawers.");
    form.set("facebookItem", url);
    const saved = listingDescriptionFromForm(form);
    expect(saved).toEqual({ value: "Desk with two drawers.\n\n" + url });
    expect(readMarketplaceLink("Desk with two drawers.\n\n" + url)).toEqual({ text: "Desk with two drawers.", url });
    expect(readMarketplaceLink("See the second photograph.")).toEqual({ text: "See the second photograph.", url: null });
  });
});
