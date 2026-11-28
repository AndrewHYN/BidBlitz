-- Reconstructed from the already-applied 20261122170615 production schema.
-- Hook token is generated per database; no deployed secrets are copied.
create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_net with schema extensions;
create schema if not exists private;
create table if not exists public.chat_push_config (
  id integer primary key check (id = 1),
  hook_token uuid not null default gen_random_uuid(),
  public_key text,
  private_key text
);
create table if not exists public.chat_push_devices (
  endpoint text primary key check (length(endpoint) between 1 and 2048),
  device_key text not null unique,
  user_id uuid not null references auth.users(id) on delete cascade,
  p256dh text not null,
  auth_secret text not null
);
create index if not exists chat_push_devices_user_idx on public.chat_push_devices(user_id);
alter table public.chat_push_config enable row level security;
alter table public.chat_push_devices enable row level security;
revoke all on public.chat_push_config, public.chat_push_devices from public, anon, authenticated;
grant all on public.chat_push_config, public.chat_push_devices to service_role;
insert into public.chat_push_config(id) values (1) on conflict (id) do nothing;
create or replace function private.queue_listing_chat_push()
returns trigger language plpgsql security definer set search_path to ''
as $function$
begin
  if exists(select 1 from public.chat_push_devices where user_id=new.user_id) then
    perform net.http_post(url:='https://www.bidblitz.co.zw/api/chat-alerts/deliver',
      headers:=jsonb_build_object('Content-Type','application/json','Authorization',
        'Bearer '||(select encode(extensions.hmac(new.id::text,hook_token::text,'sha256'),'hex') from public.chat_push_config where id=1)),
      body:=jsonb_build_object('id',new.id),timeout_milliseconds:=15000);
  end if;
  return new;
exception when others then
  raise warning 'Could not queue BidBlitz chat push (%)', SQLSTATE;
  return new;
end;
$function$;
revoke all on function private.queue_listing_chat_push() from public, anon, authenticated, service_role;
drop trigger if exists queue_listing_chat_push on public.notifications;
create trigger queue_listing_chat_push after insert on public.notifications for each row
when (new.type = 'NEW_MESSAGE' and new.payload ? 'listingChatId')
execute function private.queue_listing_chat_push();
