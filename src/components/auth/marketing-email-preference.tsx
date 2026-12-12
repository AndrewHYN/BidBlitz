"use client";
import {useState,useTransition} from "react";
import {setMarketingConsentAction} from "@/server/actions/preferences";
import {Switch} from "@/components/ui/switch";
export function MarketingEmailPreference({initial}:{initial:boolean}){
 const [on,setOn]=useState(initial),[pending,start]=useTransition(),[message,setMessage]=useState("");
 return <section id="marketing-email" className="scroll-mt-24 rounded-xl border bg-card p-4"><div className="flex items-center justify-between gap-3"><div><h2 className="font-semibold">Marketing emails</h2><p className="mt-1 text-sm text-muted-foreground">Optional BidBlitz offers, selling tips and marketplace news. Separate from private message alerts. Turn off anytime.</p></div><Switch checked={on} disabled={pending} aria-label="Marketing emails" onCheckedChange={next=>start(async()=>{try{const r=await setMarketingConsentAction(next);if(r.ok){setOn(next);setMessage("Saved.");}else setMessage(r.message);}catch{setMessage("Could not save. Try again.");}})}/></div>{message&&<p role="status" className="mt-2 text-xs">{message}</p>}</section>;
}
