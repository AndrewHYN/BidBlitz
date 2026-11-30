"use client";
import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { preparePhoto } from "@/lib/prepare-photo";
type Edges = {left:number;right:number;top:number;bottom:number};
const zero: Edges = {left:0,right:0,top:0,bottom:0};
export function ChatPhotoCrop({file, onClose, onCrop}: {file:File; onClose:()=>void; onCrop:(next:File)=>void}) {
 const [url,setUrl]=useState("");
 const [edges,setEdges]=useState<Edges>(zero);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 useEffect(()=>{ const object=URL.createObjectURL(file); const timer=window.setTimeout(()=>setUrl(object),0); return()=>{window.clearTimeout(timer); URL.revokeObjectURL(object);};},[file]);
 async function apply(){
   setBusy(true); setError("");
   try {
     const image = new Image(); image.src=url; await image.decode();
     const w=image.naturalWidth,h=image.naturalHeight;
     if(w*h>60_000_000) throw new Error("Image too large");
     const x=Math.round(w*edges.left/100),y=Math.round(h*edges.top/100);
     const cw=Math.max(1,Math.round(w*(100-edges.left-edges.right)/100)),ch=Math.max(1,Math.round(h*(100-edges.top-edges.bottom)/100));
     const ratio=Math.min(1,1280/Math.max(cw,ch));const canvas=document.createElement("canvas");
     canvas.width=Math.max(1,Math.round(cw*ratio));canvas.height=Math.max(1,Math.round(ch*ratio));
     const ctx=canvas.getContext("2d"); if(!ctx) throw new Error("Crop unavailable");
     ctx.drawImage(image,x,y,cw,ch,0,0,canvas.width,canvas.height);
     const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/jpeg",0.9));
     if(!blob) throw new Error("Crop unavailable");
     onCrop(await preparePhoto(new File([blob],"cropped-photo.jpg",{type:"image/jpeg"}),"chat"));onClose();
   } catch {setError("Could not crop the photo. Try again or keep the original.");}
   finally{setBusy(false);}
 }
 return <Dialog open onOpenChange={open=>{if(!open&&!busy)onClose();}}><DialogContent>
 <DialogTitle>Crop photo</DialogTitle><DialogDescription>Adjust the edges. Only the highlighted area will be sent.</DialogDescription>
 {url && <div className="mx-auto relative max-w-full overflow-hidden rounded-lg bg-black">
 {/* eslint-disable-next-line @next/next/no-img-element */}
 <img src={url} alt="Crop preview" className="block max-h-[32dvh] max-w-full object-contain" />
 <div className="pointer-events-none absolute border-2 border-white shadow-[0_0_0_1000px_rgba(0,0,0,0.60)]" style={{left:edges.left+"%",right:edges.right+"%",top:edges.top+"%",bottom:edges.bottom+"%"}}/>
 </div>}
 <div className="grid grid-cols-2 gap-3">{(["left","right","top","bottom"] as const).map(edge=><label key={edge} className="text-xs capitalize">{edge} · {edges[edge]}%<input type="range" aria-label={"Crop "+edge} min={0} max={45} value={edges[edge]} onChange={e=>setEdges(prev=>({...prev,[edge]:Number(e.target.value)}))} className="block w-full accent-orange-600" /></label>)}</div>
 {error&&<p role="alert" className="text-destructive text-sm">{error}</p>}
 <div className="flex gap-2"><Button variant="outline" disabled={busy} onClick={()=>setEdges(zero)}>Reset</Button><Button variant="ghost" disabled={busy} onClick={onClose}>Cancel</Button><Button className="flex-1" disabled={busy||!url} onClick={()=>void apply()}>{busy?"Cropping…":"Apply crop"}</Button></div>
 </DialogContent></Dialog>;
}
