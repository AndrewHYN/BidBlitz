"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ChatBubble } from "./chat-bubble";
import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";

let alertSequence = 0;

/**
 * Foreground notifications: the message trigger writes a normal notifications row,
 * then Realtime wakes every signed-in tab without exposing a message body.
 * System alerts are handled separately by the opt-in background push pipeline.
 */
export function MarketplaceMessageAlerts({ userId }: { userId: string }) {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const supabase = createClient();
    let lastAttempt = 0;
    const heartbeat = () => {
      if (document.visibilityState !== "visible" || Date.now() - lastAttempt < 45_000) return;
      lastAttempt = Date.now();
      void Promise.resolve(supabase.rpc("touch_marketplace_presence", {})).catch(() => {});
    };
    heartbeat();
    const interval = window.setInterval(heartbeat, 60_000);
    document.addEventListener("visibilitychange", heartbeat);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", heartbeat);
    };
  }, [userId]);

  useEffect(() => {
    if (pathname !== "/messages") return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 30_000);
    return () => window.clearInterval(interval);
  }, [pathname, router]);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`marketplace-alerts:${userId}:${++alertSequence}`)
      .on("postgres_changes", {
        event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}`,
      }, ({ new: row }) => {
        if (row.type !== "NEW_MESSAGE") return;
        const data = row.payload;
        if (!data || typeof data !== "object" || !("listingChatId" in data)) return;
        const conversationId = data.listingChatId;
        if (typeof conversationId !== "string") return;
        const title = typeof data.title === "string" ? data.title : "your listing";
        const event = typeof data.event === "string" ? data.event : null;
        const update = event === "pickup_pending"
          ? { heading: "Pickup being arranged", detail: `Seller reserved ${title} while you arrange collection.` }
          : event === "pickup_cancelled"
            ? { heading: "Pickup arrangement cancelled", detail: `Seller released the reservation for ${title}.` }
            : event === "listing_sold"
              ? { heading: "Listing marked sold", detail: `${title} is no longer available. This is not a purchase confirmation.` }
              : { heading: "New marketplace message", detail: `New message about ${title}` };
        const url = `/messages/${conversationId}`;
        if (pathname !== url) {
          toast(
            <Link href={url} onClick={() => toast.dismiss(row.id)}
              className="flex items-center gap-3 rounded-lg p-1 focus-visible:ring-2">
              <MessageCircle aria-hidden className="size-5 shrink-0 text-blue-600 dark:text-blue-400" />
              <span><strong className="block">{update.heading}</strong>
                <span className="text-sm font-normal">{update.detail}</span></span>
            </Link>, { id: row.id }
          );
          // Background system notifications are delivered only by the opted-in
          // push pipeline. Realtime is reserved for the in-page toast so a
          // user who disables system alerts cannot receive a duplicate OS alert.
        }
        router.refresh();
      })
      .subscribe();
    const onFocus = () => router.refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
      void supabase.removeChannel(channel);
    };
  }, [userId, pathname, router]);

  return <ChatBubble userId={userId} />;
}
