"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasPermission } from "@/server/permissions";
import { audienceSchema, campaignSchema, hasMarketingConsent } from "@/lib/marketing/email-campaign";
import { dispatchEmailOutbox, queueEmail } from "@/server/email/sender";

async function authorized() {
  const supabase = await createClient();
  const {data:{user}} = await supabase.auth.getUser();
  if (!user || !await hasPermission(user.id,"admin.access")) return null;
  const grants = await Promise.all([hasPermission(user.id,"marketing.manage"),hasPermission(user.id,"settings.manage_marketplace")]);
  return grants.some(Boolean) ? user : null;
}
const LIMIT = 50;
type Audience = "all" | "recent" | "first_listing";
async function recipients(segment: Audience) {
  const admin = createAdminClient();
  const prefs = await admin.from("notification_preferences").select("user_id, marketplace_activity, marketing_opt_in_at, marketing_opt_out_at")
    .eq("marketplace_activity",true).not("marketing_opt_in_at","is",null).limit(501);
  if (prefs.error || !prefs.data || prefs.data.length > 500) throw new Error("Audience unavailable or exceeds safe lookup limit.");
  const ids = prefs.data.filter(hasMarketingConsent).map(p=>p.user_id as string);
  if (!ids.length) return [];
  let query = admin.from("profiles").select("id").in("id",ids).eq("email_verified",true).eq("is_banned",false);
  if (segment==="recent") query=query.gte("created_at",new Date(Date.now()-30*86400000).toISOString());
  const profiles=await query;
  if (profiles.error) throw new Error("Audience lookup failed.");
  let selected=(profiles.data ?? []).map(p=>p.id as string);
  if (segment==="first_listing" && selected.length) {
    const listings=await admin.from("auctions").select("seller_id").in("seller_id",selected).limit(1000);
    if (listings.error || !listings.data || listings.data.length>=1000) throw new Error("Listing audience lookup incomplete.");
    const sellers=new Set(listings.data.map(l=>l.seller_id));
    selected=selected.filter(id=>!sellers.has(id));
  }
  if (selected.length>LIMIT) throw new Error("Audience exceeds 50. Choose a smaller segment.");
  const result: {id:string;email:string}[]=[];
  for(let i=0;i<selected.length;i+=10) {
    const users=await Promise.all(selected.slice(i,i+10).map(id=>admin.auth.admin.getUserById(id)));
    for(const item of users) {
      if(item.error) throw new Error("Verified email lookup failed.");
      const u=item.data.user;
      if(u?.email && u.email_confirmed_at) result.push({id:u.id,email:u.email.toLowerCase()});
    }
  }
  return result;
}
export async function campaignAudienceAction(input: unknown) {
  const parsed=audienceSchema.safeParse(input);
  if(!parsed.success || !await authorized()) return {ok:false as const,message:"Marketing access required."};
  try {return {ok:true as const,count:(await recipients(parsed.data)).length};}
  catch(e){return {ok:false as const,message:e instanceof Error?e.message:"Audience unavailable."};}
}
export async function submitEmailCampaignAction(input: unknown, expectedCount: number, test: boolean) {
  const user=await authorized();
  const parsed=campaignSchema.safeParse(input);
  if(!user || !parsed.success || typeof test!=="boolean") return {ok:false as const,message:"Check campaign fields and permissions."};
  if(!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM || process.env.EMAIL_FROM.includes("@bidblitz.test")) return {ok:false as const,message:"Email sender is not configured."};
  const d=parsed.data;
  const payload={campaignId:d.id,subject:d.subject,headline:d.headline,body:d.body,cta:d.cta,destination:d.destination,audience:d.audience,actorId:user.id};
  try {
    if(test){
      if(!user.email || !user.email_confirmed_at) return {ok:false as const,message:"Verify your staff email first."};
      const id=await queueEmail({to:user.email,template:"marketing_campaign_test",data:{...payload,subject:"[TEST] "+d.subject,recipientId:user.id},idempotencyKey:"marketing-test:"+crypto.randomUUID()});
      if(!id) return {ok:false as const,message:"Test could not be queued."};
      const sent=await dispatchEmailOutbox(1,id);
      return {ok:true as const,count:1,message:sent.sent?"Test accepted by email provider.":"Test queued; provider acceptance is not confirmed."};
    }
    const admin=createAdminClient();
    const prefix="marketing:"+d.id+":";
    const existing=await admin.from("email_outbox").select("id",{count:"exact",head:true}).like("idempotency_key",prefix+"%");
    if(existing.error) throw new Error("Campaign history unavailable.");
    if(existing.count) return {ok:true as const,count:existing.count,message:"Campaign was already queued; no duplicate send."};
    const audience=await recipients(d.audience);
    if(!audience.length || audience.length!==expectedCount) return {ok:false as const,message:"Audience changed or is empty. Refresh the estimate and confirm again."};
    const rows=audience.map(r=>({idempotency_key:prefix+r.id,recipient:r.email,template_key:"marketing_campaign",payload:{...payload,recipientId:r.id}}));
    const queued=await admin.from("email_outbox").upsert(rows,{onConflict:"idempotency_key",ignoreDuplicates:true}).select("id");
    if(queued.error) throw new Error("Campaign queue could not be saved.");
    // Deliver up to three immediately; the existing daily retry sweep handles the remainder.
    let sent=0;
    for(const row of (queued.data ?? []).slice(0,3)){
      const result=await dispatchEmailOutbox(1,row.id);
      sent+=result.sent;
      if(result.held) break;
    }
    revalidatePath("/admin/marketing");
    return {ok:true as const,count:audience.length,message:`Campaign queued for ${audience.length}. ${sent} accepted immediately; remaining jobs use the email retry queue.`};
  } catch(e) {return {ok:false as const,message:e instanceof Error?e.message:"Campaign unavailable; retry with the same draft."};}
}
export async function emailCampaignHistoryAction() {
  if(!await authorized()) return {ok:false as const,rows:[]};
  try{
    const admin=createAdminClient();
    const res=await admin.from("email_outbox").select("payload,status,created_at").eq("template_key","marketing_campaign").order("created_at",{ascending:false}).limit(500);
    if(res.error) return {ok:false as const,rows:[]};
    const groups=new Map<string,{id:string;subject:string;date:string;queued:number;accepted:number;failed:number;skipped:number}>();
    for(const row of res.data ?? []){
      const p=row.payload as Record<string,string>;
      if(!p?.campaignId) continue;
      const group=groups.get(p.campaignId) ?? {id:p.campaignId,subject:p.subject,date:row.created_at,queued:0,accepted:0,failed:0,skipped:0};
      if(row.status==="SENT") group.accepted++;
      else if(row.status==="FAILED") group.failed++;
      else if(row.status==="SKIPPED") group.skipped++;
      else group.queued++;
      groups.set(p.campaignId,group);
    }
    return {ok:true as const,rows:[...groups.values()],limited:(res.data?.length??0)===500};
  }catch{return {ok:false as const,rows:[]};}
}
