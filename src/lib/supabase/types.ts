/**
 * Hand-written database types.
 *
 * Generated via `supabase gen types typescript` in a normal setup; written by
 * hand here because the Management API is the only available DDL path on this
 * project. bigint columns are typed as `number` at the row level because
 * PostgREST serialises them to JSON numbers — but application code converts to
 * `bigint` immediately when doing any arithmetic (see src/lib/money.ts).
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type AuctionStatus =
  | "DRAFT" | "SCHEDULED" | "LIVE" | "ENDED" | "SOLD" | "UNSOLD" | "CANCELLED" | "PAUSED" | "PENDING_REVIEW" | "LISTED" | "SOLD_DIRECT";

export type TransactionStatus =
  | "AWAITING_PAYMENT" | "PAID" | "SETTLED" | "REFUNDED" | "FAILED" | "EXPIRED";

/**
 * The seller fulfilment / payout operation. Deliberately NOT part of
 * `TransactionStatus`: PAID only ever means "Paynow confirmed the buyer's
 * payment", never "the seller has been paid".
 */
export type SellerPayoutStatus =
  | "WAITING_FOR_FULFILMENT" | "DELIVERY_CONFIRMED" | "PAYOUT_PENDING"
  | "PAYOUT_DUE" | "PAID_OUT" | "HELD" | "DISPUTED";

export type NotificationType =
  | "AUCTION_PUBLISHED" | "NEW_BID" | "OUTBID" | "ENDING_SOON"
  | "WON" | "SOLD" | "ENDED_UNSOLD" | "REVIEW_REQUEST" | "NEW_MESSAGE" | "PAYMENT_EXPIRED"
  | "STAFF_REVIEW_REQUIRED" | "PROMOTION_REQUESTED" | "PROMOTION_APPROVED" | "PROMOTION_REJECTED"
  | "DELIVERY_CONFIRMED" | "PAYOUT_SENT" | "PAYOUT_SETUP_REQUIRED" | "PAYOUT_ATTENTION"
  | "DISPUTE_OPENED" | "DISPUTE_MESSAGE" | "DISPUTE_STATUS_CHANGED"
  | "DISPUTE_STAFF_REQUIRED" | "DISPUTE_RESOLVED" | "MARKETPLACE_REMINDER";

export type DisputeStatus =
  | "OPEN" | "WAITING_FOR_BUYER" | "WAITING_FOR_SELLER" | "UNDER_REVIEW" | "RESOLVED";
export type DisputeReason =
  | "ITEM_NOT_RECEIVED" | "ITEM_NOT_AS_DESCRIBED" | "ITEM_DAMAGED"
  | "HANDOVER_SAFETY" | "PAYMENT_OR_PAYOUT" | "OTHER";
export type DisputeResolution =
  | "AGREEMENT_REACHED" | "SELLER_RESPONSIBLE" | "BUYER_RESPONSIBLE"
  | "INSUFFICIENT_EVIDENCE" | "CLOSED_NO_ACTION" | "OTHER";
export type DisputePayoutResolution = "RELEASE" | "HOLD" | "NONE";

export type Condition = "new" | "like_new" | "good" | "fair" | "poor";

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          username: string;
          display_name: string;
          /**
           * Storage KEY of this user's avatar inside the public `avatars`
           * bucket: `<auth uid>/avatar.<ext>`. Never a URL — the old free-text
           * `avatar_url` column was removed in migration 20260928000004 because
           * the UI rendered it as an image source, which let any user point
           * the site at a remote image of their choosing.
           */
          avatar_path: string | null;
          bio: string | null;
          location: string | null;
          rating_sum: number;
          rating_count: number;
          sales_count: number;
          purchases_count: number;
          email_verified: boolean;
          is_admin: boolean;
          is_banned: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["profiles"]["Row"]> & { id: string; username: string; display_name: string };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Row"]>;
      };
      categories: {
        Row: { id: number; slug: string; name: string; emoji: string | null; sort_order: number };
        Insert: { id?: number; slug: string; name: string; emoji?: string | null; sort_order?: number };
        Update: Partial<Database["public"]["Tables"]["categories"]["Row"]>;
      };
      auctions: {
        Row: {
          id: string;
          seller_id: string;
          title: string;
          description: string;
          category_id: number | null;
          condition: Condition;
          location: string;
          fulfilment_method: "COLLECTION" | "DELIVERY" | "BOTH" | null;
          fulfilment_notes: string | null;
          currency: string;
          is_direct: boolean;
          listing_kind: "SALE" | "SERVICE" | "AUCTION";
          service_availability: "AVAILABLE" | "BUSY" | "UNAVAILABLE";
          starting_bid_minor: number;
          bid_increment_minor: number;
          status: AuctionStatus;
          starts_at: string | null;
          ends_at: string | null;
          duration_seconds: number;
          anti_snipe_window_seconds: number;
          anti_snipe_extension_seconds: number;
          extension_count: number;
          current_bid_minor: number | null;
          current_bidder_id: string | null;
          bid_count: number;
          winner_id: string | null;
          winning_bid_minor: number | null;
          settled_at: string | null;
          archived_at: string | null;
          featured: boolean;
          featured_until: string | null;
          featured_by: string | null;
          business_id: string | null;
          image_count: number;
          listed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          seller_id: string;
          title: string;
          description: string;
          category_id?: number | null;
          condition: Condition;
          location: string;
          fulfilment_method?: "COLLECTION" | "DELIVERY" | "BOTH" | null;
          fulfilment_notes?: string | null;
          currency?: string;
          starting_bid_minor: number;
          bid_increment_minor: number;
          status?: AuctionStatus;
          archived_at?: string | null;
          business_id?: string | null;
          duration_seconds?: number;
          anti_snipe_window_seconds?: number;
          anti_snipe_extension_seconds?: number;
          image_count?: number;
        };
        Update: Partial<Database["public"]["Tables"]["auctions"]["Row"]>;
      };
      listing_contacts: {
        Row: { auction_id: string; phone_e164: string };
        Insert: never;
        Update: never;
      };
      auction_images: {
        Row: {
          id: string; auction_id: string; storage_path: string; position: number;
          width: number | null; height: number | null; bytes: number | null; created_at: string;
        };
        Insert: { id?: string; auction_id: string; storage_path: string; position?: number; width?: number | null; height?: number | null; bytes?: number | null };
        Update: Partial<Database["public"]["Tables"]["auction_images"]["Row"]>;
      };
      bids: {
        Row: {
          id: string; auction_id: string; bidder_id: string; amount_minor: number;
          currency: string; request_id: string; is_winning: boolean; created_at: string;
        };
        Insert: { id?: string; auction_id: string; bidder_id: string; amount_minor: number; currency: string; request_id: string; is_winning?: boolean };
        Update: Partial<Database["public"]["Tables"]["bids"]["Row"]>;
      };
      watchlist: {
        Row: { user_id: string; auction_id: string; created_at: string };
        Insert: { user_id: string; auction_id: string; created_at?: string };
        Update: { created_at?: string };
      };
      notifications: {
        Row: {
          id: string; user_id: string; type: NotificationType; auction_id: string | null;
          payload: Json; read_at: string | null; created_at: string;
        };
        Insert: { id?: string; user_id: string; type: NotificationType; auction_id?: string | null; payload?: Json; read_at?: string | null };
        Update: { read_at?: string | null };
      };
      notification_preferences: {
        Row: {
          user_id: string;
          updated_at: string;
          outbid: boolean;
          ending_soon: boolean;
          marketplace_activity: boolean;
          marketing_opt_in_at: string | null;
          marketing_opt_out_at: string | null;
          listing_message_alerts: boolean;
        };
        Insert: never;
        Update: never;
      };
      fee_settings: {
        Row: { id: number; fee_bps: number; min_fee_minor: number; currency: string; updated_at: string };
        Insert: never;
        Update: never;
      };
      payment_settings: {
        Row: {
          id: number;
          payment_window_seconds: number;
          payments_enabled: boolean;
          automatic_payouts_enabled: boolean;
          linkwa_payout_instructions_enabled: boolean;
          updated_at: string;
        };
        Insert: never;
        Update: never;
      };
      transactions: {
        Row: {
          id: string; auction_id: string; seller_id: string; buyer_id: string;
          currency: string; gross_minor: number; fee_bps: number; fee_minor: number;
          net_minor: number; status: TransactionStatus; provider: string | null;
          provider_reference: string | null; created_at: string; updated_at: string;
        };
        Insert: never;
        Update: never;
      };
      reviews: {
        Row: {
          id: string; transaction_id: string | null; auction_id: string; reviewer_id: string;
          reviewee_id: string; rating: number; comment: string | null; created_at: string;
        };
        Insert: { id?: string; transaction_id: string; auction_id: string; reviewer_id: string; reviewee_id: string; rating: number; comment?: string | null };
        Update: never;
      };
      reports: {
        Row: {
          id: string; reporter_id: string; target_type: "auction" | "user"; target_id: string;
          reason: string; status: "OPEN" | "REVIEWING" | "RESOLVED" | "DISMISSED";
          resolution: string | null; created_at: string; resolved_at: string | null;
        };
        Insert: { id?: string; reporter_id: string; target_type: "auction" | "user"; target_id: string; reason: string };
        Update: { status?: string; resolution?: string | null };
      };
      transaction_disputes: {
        Row: {
          id: string;
          transaction_id: string;
          opened_by: string;
          reason: DisputeReason;
          status: DisputeStatus;
          payout_status_at_open: string | null;
          payout_frozen: boolean;
          resolution: DisputeResolution | null;
          payout_resolution: DisputePayoutResolution | null;
          resolution_note: string | null;
          resolved_by: string | null;
          resolved_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: never;
        Update: never;
      };
      transaction_dispute_messages: {
        Row: {
          id: string;
          dispute_id: string;
          author_id: string;
          body: string;
          created_at: string;
        };
        Insert: never;
        Update: never;
      };
      transaction_dispute_evidence: {
        Row: {
          id: string;
          dispute_id: string;
          uploaded_by: string;
          storage_path: string;
          mime_type: string;
          size_bytes: number;
          created_at: string;
        };
        Insert: never;
        Update: never;
      };
      transaction_messages: {
        Row: {
          id: string; transaction_id: string; sender_id: string; body: string;
          read_at: string | null; created_at: string;
        };
        Insert: { id?: string; transaction_id: string; sender_id: string; body: string };
        // The recipient marks read; the history trigger freezes everything else.
        Update: { read_at?: string | null };
      };
      seller_payouts: {
        Row: {
          id: string;
          transaction_id: string;
          seller_id: string;
          amount_minor: number;
          currency: string;
          status: SellerPayoutStatus;
          payout_reference: string | null;
          paid_at: string | null;
          delivery_confirmed_at: string | null;
          internal_note: string | null;
          created_at: string;
          updated_at: string;
        };
        // No client write path exists: INSERT/UPDATE/DELETE are revoked from
        // anon and authenticated, and RLS grants SELECT to admins only. The
        // sole writer is admin_transition_seller_payout().
        Insert: never;
        Update: never;
      };
      seller_payout_recipients: {
        Row: {
          seller_id: string;
          provider: string;
          external_user_id: string | null;
          external_wallet_id: string | null;
          phone_e164: string | null;
          legal_first_name: string | null;
          legal_last_name: string | null;
          wallet_provider: string | null;
          setup_status: "UNLINKED" | "LINKING" | "READY" | "MANUAL_READY" | "NEEDS_WALLET" | "ERROR";
          setup_error: string | null;
          linked_at: string | null;
          created_at: string;
          updated_at: string;
        };
        // Server-side only: service role writes, admins read via RLS, the
        // browser never does either. The ids stay on the server by design.
        Insert: never;
        Update: never;
      };
      seller_payout_reconciliation_evidence: {
        Row: {
          id: string;
          payout_id: string;
          evidence_kind: "INVESTIGATION" | "PROVIDER_REFERENCE" | "SELLER_RECEIPT";
          provider_reference: string | null;
          evidence_note: string;
          seller_receipt_verified: boolean;
          recorded_by: string;
          recorded_at: string;
        };
        Insert: never;
        Update: never;
      };
      seller_payout_events: {
        Row: {
          id: string;
          payout_id: string;
          from_status: SellerPayoutStatus | null;
          to_status: SellerPayoutStatus;
          payout_reference: string | null;
          note: string | null;
          actor_id: string | null;
          created_at: string;
        };
        Insert: never;
        Update: never;
      };
      business_sellers: {
        Row: {
          id: string;
          owner_id: string;
          slug: string;
          display_name: string;
          description: string | null;
          location: string | null;
          logo_path: string | null;
          status: "ACTIVE" | "SUSPENDED";
          created_at: string;
          updated_at: string;
        };
        Insert: never;
        Update: never;
      };
      promotion_settings: {
        Row: {
          days: number;
          price_minor: number;
          currency: string;
          enabled: boolean;
          updated_at: string;
        };
        Insert: never;
        Update: never;
      };
      promotion_requests: {
        Row: {
          id: string;
          auction_id: string;
          seller_id: string;
          requested_days: number;
          quoted_price_minor: number;
          currency: string;
          status: "PENDING" | "APPROVED" | "REJECTED";
          requested_at: string;
          decided_at: string | null;
          decided_by: string | null;
          admin_note: string | null;
        };
        Insert: never;
        Update: never;
      };
      listing_pickup_reservations: {
        Row: { listing_id: string; conversation_id: string; seller_id: string; buyer_id: string; created_at: string };
        Insert: never; Update: never;
      };
      listing_chat_preferences: {
        Row: { conversation_id: string; user_id: string; pinned: boolean; archived: boolean;
          muted: boolean; manual_unread: boolean; hidden: boolean; cleared_at: string | null };
        Insert: never; Update: never;
      };
      listing_conversations: {
        Row: {
          id: string; listing_id: string; buyer_id: string; seller_id: string;
          created_at: string; last_message_at: string; left_by: string | null;
        };
        Insert: never;
        Update: never;
      };
      listing_messages: {
        Row: {
          id: string; conversation_id: string; sender_id: string; body: string;
          created_at: string; read_at: string | null; attachment_kind: "image" | "audio" | null;
        };
        Insert: never;
        Update: never;
      };
      listing_offers: {
        Row: { id: string; listing_id: string; conversation_id: string; buyer_id: string;
          seller_id: string; amount_minor: number; status: "PENDING" | "ACCEPTED" | "DECLINED";
          created_at: string; responded_at: string | null; };
        Insert: never; Update: never;
      };
      service_requests: {
        Row: { id: string; listing_id: string; conversation_id: string; client_id: string;
          provider_id: string; details: string;
          status: "REQUESTED" | "ACCEPTED" | "DECLINED" | "DELIVERED" | "COMPLETED" | "CANCELLED";
          created_at: string; updated_at: string; };
        Insert: never; Update: never;
      };
      service_reviews: {
        Row: { id: string; request_id: string; listing_id: string; provider_id: string;
          reviewer_id: string; rating: number; comment: string | null; created_at: string; };
        Insert: never; Update: never;
      };
      schema_migrations: {
        Row: { filename: string; applied_at: string };
        Insert: { filename: string; applied_at?: string };
        Update: never;
      };
    };
    Functions: {
      marketplace_activity_summary: { Args: Record<string, never>; Returns: unknown };
      chat_review_context: { Args: { p_peer: string }; Returns: { listing_id: string; already_reviewed: boolean }[] };
      submit_chat_review: { Args: { p_peer: string; p_rating: number; p_comment: string }; Returns: undefined };
      report_marketplace_content: { Args: { p_kind: string; p_target: string; p_reason: string }; Returns: undefined };
      marketplace_moderation_queue: { Args: Record<never, never>; Returns: { report_id: string; kind: string; reason: string; excerpt: string; username: string | null; created_at: string }[] };
      decide_marketplace_report: { Args: { p_report: string; p_decision: string }; Returns: undefined };
      reveal_listing_contact: {
        Args: { p_listing_id: string };
        Returns: string;
      };
      start_listing_conversation: {
        Args: { p_listing_id: string; p_body: string };
        Returns: string;
      };
      send_listing_message: {
        Args: { p_conversation_id: string; p_body: string };
        Returns: string;
      };
      touch_marketplace_presence: { Args: Record<string, never>; Returns: undefined };
      listing_chat_peer_presence: {
        Args: { p_conversation_ids: string[] };
        Returns: { conversation_id: string; last_seen_at: string }[];
      };
      listing_chat_inbox: {
        Args: { p_archived: boolean; p_offset: number };
        Returns: { id: string; listing_id: string; buyer_id: string; seller_id: string; left_by: string | null;
          pinned: boolean; muted: boolean; last_body: string | null; last_sender: string | null;
          last_at: string | null; last_read: string | null; manual_unread: boolean; unread_count: number }[];
      };
      set_listing_pickup: { Args: { p_listing_id: string; p_conversation_id: string | null }; Returns: "PENDING" | "AVAILABLE" };
      set_listing_chat_action: { Args: { p_conversation_id: string; p_action: string }; Returns: undefined };
      mark_listing_conversation_read: {
        Args: { p_conversation_id: string };
        Returns: number;
      };
      create_service_listing: {
        Args: { p_title: string; p_description: string; p_category_id: number;
          p_condition: Condition; p_location: string;
          p_fulfilment_method: "COLLECTION" | "DELIVERY" | "BOTH";
          p_fulfilment_notes: string | null; p_price_minor: number; p_phone: string; };
        Returns: string;
      };
      make_listing_offer: {
        Args: { p_listing_id: string; p_amount_minor: number }; Returns: string;
      };
      respond_listing_offer: {
        Args: { p_offer_id: string; p_accept: boolean }; Returns: string;
      };
      request_service_hire: {
        Args: { p_listing_id: string; p_details: string }; Returns: string;
      };
      set_service_availability: {
        Args: { p_listing_id: string; p_availability: "AVAILABLE" | "BUSY" | "UNAVAILABLE" };
        Returns: "AVAILABLE" | "BUSY" | "UNAVAILABLE";
      };
      respond_service_hire: {
        Args: { p_request_id: string; p_action: "ACCEPT" | "DECLINE" | "DELIVER" | "CONFIRM" | "CANCEL" }; Returns: string;
      };
      review_completed_service: {
        Args: { p_request_id: string; p_rating: number; p_comment: string }; Returns: string;
      };
      create_direct_listing: {
        Args: {
          p_title: string; p_description: string; p_category_id: number; p_condition: Condition;
          p_location: string; p_fulfilment_method: "COLLECTION" | "DELIVERY" | "BOTH";
          p_fulfilment_notes: string | null; p_price_minor: number; p_phone: string;
        };
        Returns: string;
      };
      update_listing_contact: {
        Args: { p_listing_id: string; p_phone: string; p_expected_phone: string };
        Returns: string;
      };
      edit_direct_listing: {
        Args: { p_auction_id: string; p_title: string; p_description: string; p_price_minor: number; p_expected_updated_at: string };
        Returns: "DRAFT" | "LISTED" | "PENDING_REVIEW";
      };
      close_direct_listing: {
        Args: { p_auction_id: string; p_sold: boolean };
        Returns: "SOLD_DIRECT" | "CANCELLED";
      };
      place_bid: {
        Args: { p_auction_id: string; p_amount_minor: number; p_request_id: string };
        Returns: Json;
      };
      publish_auction: {
        Args: { p_auction_id: string; p_starts_at?: string | null };
        Returns: Json;
      };
      set_auction_fulfilment: {
        Args: { p_auction_id: string; p_method: "COLLECTION" | "DELIVERY" | "BOTH"; p_notes?: string | null };
        Returns: Json;
      };
      request_auction_promotion: {
        Args: { p_auction_id: string; p_days: number };
        Returns: Json;
      };
      admin_decide_promotion: {
        Args: { p_request_id: string; p_approve: boolean; p_note?: string | null };
        Returns: Json;
      };
      admin_update_promotion_pricing: {
        Args: { p_days: number; p_price_minor: number; p_enabled: boolean };
        Returns: Json;
      };
      upsert_my_business: {
        Args: {
          p_display_name: string;
          p_description?: string | null;
          p_location?: string | null;
        };
        Returns: Database["public"]["Tables"]["business_sellers"]["Row"];
      };
      set_auction_business_identity: {
        Args: { p_auction_id: string; p_business_id?: string | null };
        Returns: Json;
      };
      cancel_auction: { Args: { p_auction_id: string }; Returns: Json };
      settle_auction: { Args: { p_auction_id: string }; Returns: Json };
      settle_due_auctions: { Args: { p_limit?: number }; Returns: number };
      admin_transition_seller_payout: {
        Args: {
          p_payout_id: string;
          p_to_status: SellerPayoutStatus;
          p_payout_reference?: string | null;
          p_internal_note?: string | null;
        };
        Returns: Json;
      };
      set_manual_payout_contact: {
        Args: { p_first_name: string; p_last_name: string; p_phone_e164: string };
        Returns: { ok: true; status: "MANUAL_READY"; masked_phone: string };
      };
      staff_record_payout_reconciliation: {
        Args: {
          p_payout_id: string;
          p_kind: "INVESTIGATION" | "PROVIDER_REFERENCE" | "SELLER_RECEIPT";
          p_reference: string | null;
          p_note: string;
          p_seller_receipt_verified: boolean;
        };
        Returns: Json;
      };
      my_payout_setup: {
        Args: Record<string, never>;
        Returns: {
          setup_status: string;
          masked_phone: string | null;
          wallet_provider: string | null;
          ready: boolean;
          linked_at: string | null;
        }[];
      };
      my_transaction_payout_states: {
        Args: Record<string, never>;
        Returns: {
          transaction_id: string;
          payout_status: SellerPayoutStatus;
          delivery_confirmed_at: string | null;
          paid_at: string | null;
        }[];
      };
      buyer_confirm_delivery: {
        Args: { p_transaction_id: string };
        Returns: Json;
      };
      open_transaction_dispute: {
        Args: { p_transaction_id: string; p_reason: DisputeReason; p_summary: string };
        Returns: string;
      };
      add_transaction_dispute_message: {
        Args: { p_dispute_id: string; p_body: string };
        Returns: string;
      };
      staff_update_transaction_dispute: {
        Args: {
          p_dispute_id: string;
          p_status: DisputeStatus;
          p_resolution?: DisputeResolution | null;
          p_payout_resolution?: DisputePayoutResolution | null;
          p_resolution_note?: string | null;
        };
        Returns: Json;
      };
      service_transition_seller_payout: {
        Args: {
          p_payout_id: string;
          p_to_status: SellerPayoutStatus;
          p_payout_reference?: string | null;
          p_internal_note?: string | null;
        };
        Returns: Json;
      };
      my_seller_payouts: {
        Args: Record<string, never>;
        Returns: {
          transaction_id: string;
          status: SellerPayoutStatus;
          amount_minor: number;
          currency: string;
          delivery_confirmed_at: string | null;
          paid_at: string | null;
          updated_at: string;
        }[];
      };
      admin_finance_snapshot: { Args: Record<string, never>; Returns: Json };
      server_now: { Args: Record<string, never>; Returns: string };
      // is_admin intentionally absent: the function lives in the `private`
      // schema (migration 000010) and has no PostgREST route. Admin UI reads
      // `profiles.is_admin` on the caller's own row instead.
      auction_effective_status: {
        Args: { p_status: AuctionStatus; p_starts_at: string; p_ends_at: string; p_now?: string };
        Returns: string;
      };
    };
    Views: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
