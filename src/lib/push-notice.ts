const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type PushNotice = { title: string; body: string; url: string; tag: string; actionLabel: string };
export function describePush(n: { id: string; type: string; payload: unknown; auction_id?: string | null }): PushNotice | null {
  const p = n.payload && typeof n.payload === "object" ? n.payload as Record<string, unknown> : {};
  const chat = typeof p.listingChatId === "string" && UUID.test(p.listingChatId) ? p.listingChatId : null;
  const listing = typeof n.auction_id === "string" && UUID.test(n.auction_id) ? n.auction_id : null;
  const notice = (title: string, body: string, url: string, actionLabel: string, tag = "bidblitz-" + n.id): PushNotice =>
    ({ title, body, url, actionLabel, tag });
  if (n.type === "NEW_MESSAGE" && chat) {
    const update = p.event === "pickup_pending" ? ["Pickup being arranged", "Open your conversation to arrange collection."]
      : p.event === "pickup_cancelled" ? ["Pickup cancelled", "Open the conversation to see the update."]
      : p.event === "listing_sold" ? ["Listing sold", "The seller marked the item as sold."]
      : ["New marketplace message", "You have a new message. Tap to reply."];
    return notice(update[0], update[1], "/messages/" + chat, "Open chat", "listing-chat-" + chat);
  }
  switch (n.type) {
    case "MARKETPLACE_REMINDER":
      return notice(
        typeof p.title === "string" ? p.title : "Ready to make another sale?",
        typeof p.message === "string"
          ? p.message
          : "List something new or check that your current listings are up to date.",
        "/dashboard/selling",
        "Review listings",
        "marketplace-reminder-" + n.id
      );
    case "REVIEW_APPROVED": return notice("Listing approved", "Your listing has been approved. Tap to view it.", listing ? "/listing/" + listing : "/notifications", "View listing");
    case "REVIEW_REJECTED": return notice("Listing not approved", "Review the decision and make any required changes.", listing ? "/sell/" + listing : "/notifications", "Review decision");
    case "REVIEW_CHANGES_REQUESTED": return notice("Changes requested", "Your listing needs changes before approval.", listing ? "/sell/" + listing : "/notifications", "Edit listing");
    case "REVIEW_SUBMITTED": return notice("Listing under review", "Your listing was submitted for review.", listing ? "/sell/" + listing : "/notifications", "View status");
    case "STAFF_REVIEW_REQUIRED": return notice("Listing review needed", "A listing requires staff attention.", "/admin/listings", "Review listing");
    default: return null;
  }
}
