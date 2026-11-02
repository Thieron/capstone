-- Run after search-requests.sql on the disposable test database only.
\set ON_ERROR_STOP on
\ir ../supabase/migrations/202610260001_chat_messages.sql
select id as conversation from public.search_requests where status = 'approved' limit 1 \gset
select id as declined from public.search_requests where status = 'declined' limit 1 \gset
set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
insert into public.chat_messages(request_id, sender_id, client_id, body) values (:'conversation', auth.uid(), 'owner-1', 'Hello from owner');
select set_config('test.conversation', :'conversation', false);
select set_config('test.declined', :'declined', false);
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
insert into public.chat_messages(request_id, sender_id, client_id, body) values (:'conversation', auth.uid(), 'requester-1', 'Hello back');
do $$ begin
  if (select count(*) from public.chat_messages) <> 2 then raise exception 'Not a shared conversation'; end if;
  if (select count(*) from public.chat_partner(current_setting('test.conversation')::uuid)) <> 1 then raise exception 'Partner unavailable'; end if;
  begin
    insert into public.chat_messages(request_id,sender_id,client_id,body)
    values (current_setting('test.conversation')::uuid,auth.uid(),'requester-1','Duplicate');
    raise exception 'Retry duplicated message';
  exception when unique_violation then null; end;
  begin
    insert into public.chat_messages(request_id,sender_id,client_id,body)
    values (current_setting('test.conversation')::uuid,'11111111-1111-1111-1111-111111111111','spoof','Spoof');
    raise exception 'Sender spoof allowed';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.chat_messages(request_id,sender_id,client_id,body)
    values (current_setting('test.conversation')::uuid,auth.uid(),'empty','  ');
    raise exception 'Blank message allowed';
  exception when check_violation then null; end;
end $$;
set request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
do $$ begin
  if exists (select 1 from public.chat_messages) then raise exception 'Third party reads chat'; end if;
  if exists (select 1 from public.chat_partner(current_setting('test.conversation')::uuid)) then raise exception 'Third party reads partner'; end if;
  begin
    insert into public.chat_messages(request_id,sender_id,client_id,body)
    values (current_setting('test.conversation')::uuid,auth.uid(),'intruder','Intruder');
    raise exception 'Third party sends chat';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.chat_messages(request_id,sender_id,client_id,body)
    values (current_setting('test.declined')::uuid,auth.uid(),'declined','Not approved');
    raise exception 'Declined requester sends chat';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select 'Shared chat, private partner lookup, identity, retries and permissions passed' as result;
