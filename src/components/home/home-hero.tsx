import Link from "next/link";
import { ArrowUpRight, LayoutGrid, Plus, Search, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function HomeHero({ locationPicker }: { locationPicker: React.ReactNode }) {
  return (
    <section data-testid="home-hero" className="bidblitz-surface space-y-4 rounded-2xl border p-4 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">Zimbabwe's local marketplace</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">Buy and sell locally in Zimbabwe</h1>
        </div>
        {locationPicker}
      </div>
      <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
        Discover real listings for phones, laptops, gaming gear, household items and local services.
        Compare prices, contact sellers directly, or post your own item for free.
      </p>
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto]">
        <form action="/browse" method="get" role="search" aria-label="Search the marketplace" className="relative">
          <label htmlFor="home-q" className="sr-only">Search listings</label>
          <Input id="home-q" name="q" type="search" data-testid="home-search" placeholder="What are you looking for?" autoComplete="off" className="h-12 pr-14" />
          <button type="submit" aria-label="Search" title="Search" className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-lg text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
            <Search className="size-5" aria-hidden />
          </button>
        </form>
        <div className="grid grid-cols-2 gap-2.5">
          <Button asChild variant="outline" className="home-action home-action-browse">
            <Link href="/browse"><LayoutGrid aria-hidden /> Browse listings</Link>
          </Button>
          <Button asChild className="home-action home-action-sell">
            <Link href="/sell"><Plus aria-hidden /> List for free</Link>
          </Button>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">Browse without an account. Sign in when you're ready to contact a seller or publish a listing.</p>
      <Link
        href="/finds/under-50"
        className="group flex min-h-16 items-center gap-3 rounded-xl border border-primary/25 bg-primary/[0.06] px-3 py-3 text-foreground shadow-sm transition-colors hover:border-primary/50 hover:bg-primary/[0.10] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-4"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <Tag className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold leading-5">Budget finds</span>
          <span className="block text-xs leading-5 text-muted-foreground">Great finds for US$50 or less</span>
        </span>
        <ArrowUpRight className="size-5 shrink-0 text-primary transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden />
      </Link>
    </section>
  );
}
