import { z } from "zod";
export const audienceSchema = z.enum(["all", "recent", "first_listing"]);
export const campaignSchema = z.object({
  id: z.string().uuid(), audience: audienceSchema,
  subject: z.string().trim().min(3).max(120).refine(s => !/[\r\n]/.test(s)),
  headline: z.string().trim().min(3).max(120),
  body: z.string().trim().min(10).max(2000),
  cta: z.string().trim().min(2).max(40),
  destination: z.enum(["sell","browse","home"]),
});
export type Campaign = z.infer<typeof campaignSchema>;
export function hasMarketingConsent(row: { marketplace_activity?: boolean | null; marketing_opt_in_at?: string | null; marketing_opt_out_at?: string | null } | null) {
  const optIn = Date.parse(row?.marketing_opt_in_at ?? "");
  const optOut = Date.parse(row?.marketing_opt_out_at ?? "");
  return row?.marketplace_activity === true && Number.isFinite(optIn) &&
    (!row.marketing_opt_out_at || (Number.isFinite(optOut) && optIn > optOut));
}
export function campaignContent(d: Record<string,string>, origin: string) {
  const base = origin.replace(/\/$/, "");
  const path = d.destination === "sell" ? "/sell" : d.destination === "browse" ? "/browse" : "/";
  const link = new URL(base + path);
  link.searchParams.set("utm_source","bidblitz");
  link.searchParams.set("utm_medium","email");
  link.searchParams.set("utm_campaign",d.campaignId || "test");
  return { subject:d.subject, headline:d.headline, name:null, paragraphs:d.body.split(/\n+/).filter(Boolean),
    cta:{label:d.cta,href:link.toString()}, preferenceUrl:base + "/settings#marketing-email" };
}
