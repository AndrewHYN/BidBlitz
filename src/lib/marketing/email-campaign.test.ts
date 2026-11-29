import {describe,it,expect} from "vitest";
import {hasMarketingConsent,campaignContent,campaignSchema} from "./email-campaign";
describe("marketing email consent",()=>{
 it("fails closed on missing or revoked consent",()=>{
  expect(hasMarketingConsent(null)).toBe(false);
  expect(hasMarketingConsent({marketplace_activity:true})).toBe(false);
  expect(hasMarketingConsent({marketplace_activity:true,marketing_opt_in_at:"2026-01-01",marketing_opt_out_at:"2026-02-01"})).toBe(false);
  expect(hasMarketingConsent({marketplace_activity:false,marketing_opt_in_at:"2026-01-01"})).toBe(false);
  expect(hasMarketingConsent({marketplace_activity:true,marketing_opt_in_at:"2026-02-01",marketing_opt_out_at:"2026-01-01"})).toBe(true);
 });
 it("restricts links to marketplace destinations",()=>{
  const r=campaignContent({destination:"https://bad.example",campaignId:"test",subject:"Hi",headline:"Hello",body:"Some copy",cta:"Go"},"https://bidblitz.co.zw");
  expect(r.cta.href).toContain("https://bidblitz.co.zw/");
  expect(r.preferenceUrl).toBe("https://bidblitz.co.zw/settings#marketing-email");
  expect(campaignSchema.safeParse({destination:"https://bad.example"}).success).toBe(false);
 });
});
