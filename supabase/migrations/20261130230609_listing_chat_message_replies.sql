alter table public.listing_messages add column if not exists reply_to_id uuid references public.listing_messages(id) on delete set null;
create index if not exists listing_messages_reply_idx on public.listing_messages(reply_to_id) where reply_to_id is not null;
create or replace function public.send_listing_reply(p_conversation_id uuid,p_body text,p_reply_to_id uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
 if auth.uid() is null or not exists(select 1 from public.listing_conversations where id=p_conversation_id and auth.uid() in (buyer_id,seller_id) and left_by is null) then raise exception 'conversation_unavailable'; end if;
 if not exists(select 1 from public.listing_messages where id=p_reply_to_id and conversation_id=p_conversation_id) then raise exception 'invalid_reply'; end if;
 v_id:=public.send_listing_message(p_conversation_id,p_body);
 update public.listing_messages set reply_to_id=p_reply_to_id where id=v_id and conversation_id=p_conversation_id;
 return v_id;
end; $$;
revoke all on function public.send_listing_reply(uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.send_listing_reply(uuid,text,uuid) to authenticated;
create or replace function public.send_listing_chat_attachment_reply(p_conversation_id uuid,p_sender_id uuid,p_message_id uuid,p_kind text,p_reply_to_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.listing_conversations where id=p_conversation_id and p_sender_id in (buyer_id,seller_id) and left_by is null) then raise exception 'conversation_unavailable'; end if;
 if not exists(select 1 from public.listing_messages where id=p_reply_to_id and conversation_id=p_conversation_id) then raise exception 'invalid_reply'; end if;
 perform public.send_listing_chat_attachment(p_conversation_id,p_sender_id,p_message_id,p_kind);
 update public.listing_messages set reply_to_id=p_reply_to_id where id=p_message_id and conversation_id=p_conversation_id;
end; $$;
revoke all on function public.send_listing_chat_attachment_reply(uuid,uuid,uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.send_listing_chat_attachment_reply(uuid,uuid,uuid,text,uuid) to service_role;
