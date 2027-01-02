-- Add a first-class seller marketplace reminder notification.
-- The campaign is promotional: senders must target only accounts with active
-- explicit marketplace_activity consent. Push delivery rechecks consent.
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type = any (array[
  'AUCTION_PUBLISHED','NEW_BID','OUTBID','ENDING_SOON','WON','SOLD','ENDED_UNSOLD','REVIEW_REQUEST',
  'LISTING_REMOVED','BID_CONFIRMED','REVIEW_SUBMITTED','REVIEW_APPROVED','REVIEW_REJECTED',
  'REVIEW_CHANGES_REQUESTED','CANCELLATION_REQUESTED','CANCELLATION_DECIDED','AUCTION_PAUSED',
  'AUCTION_RESUMED','AUCTION_CANCELLED','NEW_MESSAGE','PAYMENT_EXPIRED','STAFF_REVIEW_REQUIRED',
  'PROMOTION_REQUESTED','PROMOTION_APPROVED','PROMOTION_REJECTED','DELIVERY_CONFIRMED','PAYOUT_SENT',
  'PAYOUT_SETUP_REQUIRED','PAYOUT_ATTENTION','DISPUTE_OPENED','DISPUTE_MESSAGE','DISPUTE_STATUS_CHANGED',
  'DISPUTE_STAFF_REQUIRED','DISPUTE_RESOLVED','MARKETPLACE_REMINDER'
]::text[]));

create or replace function private.queue_marketplace_reminder_push()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.chat_push_devices where user_id = new.user_id
  ) or exists (
    select 1 from public.native_push_devices
    where user_id = new.user_id and token is not null
  ) then
    perform net.http_post(
      url := 'https://www.bidblitz.co.zw/api/chat-alerts/deliver',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || (
          select encode(extensions.hmac(new.id::text, hook_token::text, 'sha256'), 'hex')
          from public.chat_push_config where id = 1
        )
      ),
      body := jsonb_build_object('id', new.id),
      timeout_milliseconds := 15000
    );
  end if;
  return new;
exception when others then
  raise warning 'Could not queue BidBlitz marketplace reminder push (%)', SQLSTATE;
  return new;
end
$$;

revoke all on function private.queue_marketplace_reminder_push() from public, anon, authenticated, service_role;
drop trigger if exists queue_marketplace_reminder_push on public.notifications;
create trigger queue_marketplace_reminder_push
after insert on public.notifications
for each row
when (new.type = 'MARKETPLACE_REMINDER')
execute function private.queue_marketplace_reminder_push();
