# Supabase migrations

Apply order is the filename prefix:

| File | Purpose |
| --- | --- |
| `20260924000001_init_schema.sql` | Tables, checks, constraints, access-path indexes |
| `20260924000002_rls.sql` | RLS policies, helpers, function grants |
| `20260924000003_auction_engine.sql` | `place_bid`, `settle_auction`, publish/cancel, triggers |
| `20260924000004_storage_realtime.sql` | Storage bucket + policies, realtime publication, column grants |
| `20260924000005_indexes.sql` | Discovery/search indexes |
| `20260924000006_fix_protect_trigger.sql` | Make `auctions_protect_state` invoker-scoped and stop it blocking `bid_count` (no bid could be recorded before this) |
| `20260924000007_notifications_selfservice.sql` | Restore the UPDATE grant behind `notifications_mark_read` (mark-as-read 403'd) |
| `20270102000000_marketplace_reminder_notifications.sql` | Add a consent-gated seller reminder notification and background push delivery. |
| `20260924000008_image_count_derived.sql` | `image_count` derived from `auction_images` by trigger; clients lose the write (publish was impossible before this) |
| `20260924000009_seed_categories.sql` | Seed the 10-row category taxonomy — the table was created empty, so the sell form had nothing to pick |
| `20260924000010_release_security_hardening.sql` | Pre-launch advisor pass: internal functions moved to a non-exposed `private` schema, `search_path = ''` on every function we own, least-privilege EXECUTE grants, `(select auth.uid())` in all policies, admin-policy merge, four FK indexes, duplicate index dropped, `pg_trgm` → `extensions` (see ADR-010) |

Each file opens with an honest "why this migration exists" changelog; rows
6–9 are fixes for defects found by running the product, not planned work.
Row 10 is planned pre-launch hardening and ends with a guard that aborts if
any function of ours is left without a fixed `search_path`.

## How they are applied

```powershell
$env:SUPABASE_ACCESS_TOKEN = "sbp_..."
npm run db:migrate
```

`scripts/db/migrate.mjs` sends each file through the Supabase Management API
(`POST /v1/projects/{ref}/database/query`) and records the filename in a
`public.schema_migrations` table so re-runs are idempotent.

## Two migration ledgers

Applying SQL through the Supabase dashboard or the Supabase CLI writes to
**`supabase_migrations.schema_migrations`**, which is keyed by
`version` + `name` (for example `20261005175832` /
`seller_payout_recipients_20261005`) and is *not* readable through PostgREST.
`npm run db:migrate` writes to **`public.schema_migrations`**, keyed by
filename. A file applied through the dashboard/CLI therefore lands in the live
database while the repo ledger still lists it as pending, and the two histories
disagree about the name of the same change.

Reconcile by **renaming the repo file to `<version>_<name>.sql`** —
`20261005000001_seller_payout_recipients.sql` became
`20261005175832_seller_payout_recipients_20261005.sql` — then verifying the
live schema and recording that filename in `public.schema_migrations`. Never
add a second file for a change that is already applied, and never delete a
migration to make the histories match.

## Key invariants enforced by the database

- Money is `bigint` minor units + `text currency`. No floats anywhere.
- `place_bid()` is the **only** writer of `bids` and of the auction bid
  projection. It takes `SELECT ... FOR UPDATE` on the auction row, so concurrent
  bids serialize in Postgres rather than in JavaScript.
- Idempotency: unique `(bidder_id, request_id)`; a replay returns the original
  bid instead of creating a second one.
- Anti-sniping mutates `ends_at` inside the same lock, then the caller emits
  `auction.extended`.
- `settle_auction()` is idempotent and uses `FOR UPDATE SKIP LOCKED` in the
  sweep, so an auction closes exactly once even under parallel workers.
- `fee_settings.fee_bps` is read only by server functions; clients cannot
  write it (no RLS policy + `REVOKE`).


## 2026-10-07 seller payout release

| File | Purpose |
| --- | --- |
| `20261007000004_seller_payout_onboarding_and_release.sql` | Adds the runtime payment kill switch, private seller payout onboarding, payout-readiness publish guard, buyer-confirmed handover, and service-only seller payout transitions. |
| `20261007000005_harden_payout_rpc_surface.sql` | Moves privileged payout helpers into the unexposed `private` schema and leaves authenticated public RPCs as security-invoker wrappers. |

These migrations deliberately shipped with `payment_settings.payments_enabled = false`.
Enable that switch only after the matching application release has passed the
full quality/build gate and production deployment is confirmed.
