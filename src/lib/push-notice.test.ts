import { describe, expect, it } from "vitest";
import { describePush } from "./push-notice";
const id = "00000000-0000-4000-8000-000000000001";
const chat = "00000000-0000-4000-8000-000000000002";
describe("push notice", () => {
  it("opens the correct conversation without exposing message text", () => {
    const result = describePush({ id, type: "NEW_MESSAGE", payload: { listingChatId: chat, body: "private text" } });
    expect(result?.url).toBe("/messages/" + chat);
    expect(result?.actionLabel).toBe("Open chat");
    expect(JSON.stringify(result)).not.toContain("private text");
  });
  it("routes listing review notices to their actionable screen", () => {
    expect(describePush({ id, type: "REVIEW_APPROVED", auction_id: chat, payload: {} })?.url).toBe("/listing/" + chat);
    expect(describePush({ id, type: "REVIEW_CHANGES_REQUESTED", auction_id: chat, payload: {} })?.url).toBe("/sell/" + chat);
    expect(describePush({ id, type: "STAFF_REVIEW_REQUIRED", payload: {} })?.url).toBe("/admin/listings");
    expect(describePush({ id, type: "REVIEW_REJECTED", auction_id: "https://evil.example", payload: {} })?.url).toBe("/notifications");
  });
  it("routes marketplace reminders to seller listing management", () => {
    const result = describePush({
      id,
      type: "MARKETPLACE_REMINDER",
      payload: { title: "Ready to make another sale?", message: "Check your listings." },
    });
    expect(result?.url).toBe("/dashboard/selling");
    expect(result?.title).toBe("Ready to make another sale?");
    expect(result?.body).toBe("Check your listings.");
    expect(result?.actionLabel).toBe("Review listings");
  });
  it("rejects invalid chat routes and unsupported events", () => {
    expect(describePush({ id, type: "NEW_MESSAGE", payload: { listingChatId: "//evil.example" } })).toBeNull();
    expect(describePush({ id, type: "UNKNOWN", payload: {} })).toBeNull();
  });
});
