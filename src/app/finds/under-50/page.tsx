import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { AuctionGrid } from "@/components/auction/auction-card";
import { Button } from "@/components/ui/button";
import { canonicalUrl } from "@/lib/site-url";
import { browseListings } from "@/server/queries";

const path = "/finds/under-50";
const title = "Zimbabwe marketplace finds for US$50 or less";
const description = "Browse available items from Zimbabwean sellers asking US$50 or less. Compare prices and collection areas, or share the latest finds on WhatsApp.";
const getFinds = cache(() => browseListings({ kind: "SALE", max: 5000, sort: "newest" }));

export async function generateMetadata(): Promise<Metadata> {
  const { total, error } = await getFinds();
  return { title, description, alternates: { canonical: path },
    openGraph: { title, description, url: path, type: "website" },
    twitter: { card: "summary", title, description },
    ...(!error && total === 0 ? { robots: { index: false, follow: true } } : {}) };
}

export default async function BudgetFindsPage() {
  const { items, total, error } = await getFinds();
  const share = "https://wa.me/?text=" + encodeURIComponent("See what’s on BidBlitz for US$50 or less in Zimbabwe: " + canonicalUrl(path));
  return <div className="page-container space-y-6 py-6 sm:py-10">
    <header className="space-y-3 border-b pb-5">
      <Link href="/browse" className="text-sm font-semibold text-primary underline">Browse all listings</Link>
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">US$50 and under</h1>
      <p className="max-w-2xl text-muted-foreground">See what US$50 can buy in Zimbabwe today. The newest items appear first. Open a listing to check its condition and collection area.</p>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline"><a href={share} target="_blank" rel="noopener noreferrer">Share on WhatsApp</a></Button>
        <Button asChild variant="outline"><Link href="/browse?kind=SALE&amp;max=5000">Filter these finds</Link></Button>
      </div>
    </header>
    {error ? <p role="alert">We couldn’t load these listings. <Link href={path} className="underline">Try again</Link></p>
      : items.length ? <>
        <p className="text-sm font-medium">{total} available {total === 1 ? "item" : "items"}</p>
        <AuctionGrid items={items} headingLevel="h2" />
        {total > items.length && <Link href="/browse?kind=SALE&amp;max=5000&amp;page=2" className="font-semibold text-primary underline">More finds</Link>}
      </> : <p>No items at this price today. <Link href="/browse" className="underline">Explore all listings</Link> or <Link href="/sell" className="underline">list an item</Link>.</p>}
  </div>;
}
