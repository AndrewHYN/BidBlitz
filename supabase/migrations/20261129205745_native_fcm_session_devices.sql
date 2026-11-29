create table if not exists public.native_push_devices (
 session_id uuid primary key references auth.sessions(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 pair_hash text unique, pair_expires timestamptz, token text unique, device_hash text unique,
 updated_at timestamptz not null default now(),
 constraint native_push_token_length check (token is null or length(token) between 20 and 4096)
);
create index if not exists native_push_user_idx on public.native_push_devices(user_id);
alter table public.native_push_devices enable row level security;
revoke all on public.native_push_devices from public, anon, authenticated;
grant select, insert, update, delete on public.native_push_devices to service_role;
create or replace function private.queue_listing_chat_push() returns trigger language plpgsql security definer set search_path to '' as $function$
begin
 if exists(select 1 from public.chat_push_devices where user_id=new.user_id) or exists(select 1 from public.native_push_devices where user_id=new.user_id and token is not null) then
 perform net.http_post(url:='https://www.bidblitz.co.zw/api/chat-alerts/deliver',headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||(select encode(extensions.hmac(new.id::text,hook_token::text,'sha256'),'hex') from public.chat_push_config where id=1)),body:=jsonb_build_object('id',new.id),timeout_milliseconds:=15000);
 end if; return new;
exception when others then raise warning 'Could not queue BidBlitz push (%)', SQLSTATE; return new;
end; $function$;
revoke all on function private.queue_listing_chat_push() from public, anon, authenticated, service_role;
