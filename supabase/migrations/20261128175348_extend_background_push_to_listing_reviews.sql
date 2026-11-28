drop trigger if exists queue_listing_chat_push on public.notifications;
create trigger queue_listing_chat_push after insert on public.notifications for each row
when ((new.type = 'NEW_MESSAGE' and new.payload ? 'listingChatId') or new.type in ('REVIEW_APPROVED','REVIEW_REJECTED','REVIEW_CHANGES_REQUESTED','REVIEW_SUBMITTED','STAFF_REVIEW_REQUIRED'))
execute function private.queue_listing_chat_push();
