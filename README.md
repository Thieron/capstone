Download instructions: 
On windows run 
winget install OpenJS.NodeJS.LTS

Then to test the app run 

npm install
npx expo start
## Lost report persistence

Before running the updated app, apply
`supabase/migrations/202609230001_lost_reports.sql` in the **SQL Editor of the
Supabase project configured by EXPO_PUBLIC_SUPABASE_URL**. Run it once. It creates
`public.lost_reports`, ownership policies, and the `report-photos` storage bucket.
The app's publishable key cannot create these database objects; do not put a
service-role key or database password in the app.

Reports and photos are readable by guests, matching the public feed. Only signed-in
users can post, and only the report owner can resolve or extend a report. My Reports
and profile report counts are filtered by account ID. Photos support JPEG, PNG, and
WebP up to 10 MB. Posting errors preserve the form for retry. Reports reload when
the app starts or the signed-in account changes.

Existing reports that were held only in memory cannot be recovered. Search join
requests and custom profile edits still use local state; this change persists lost
reports, their status/expiration, and their photos.

Validation:
- `npx tsc --noEmit`
- `node --test tests/reports.test.cjs`
- Run `psql -d <empty-disposable-database> -f tests/reports-database.sql` against a
  local PostgreSQL server as an administrator. **Do not run this test on Supabase
  or an existing database**: it creates mock auth/storage schemas and roles.
- In the app, sign in, post with a photo, reload, and verify My Reports. Sign out
  and use a second account: the report should remain in the feed but should not
  appear in the second account's My Reports. Sign back into the first account
  and verify resolve/extend changes survive a reload.

## Report submitter names

Run `supabase/migrations/202610210001_report_owner_names.sql` once in the shared
Supabase SQL Editor, then reload the app. This adds “Posted by” to report cards,
backfills existing reports from their owners' account metadata, and automatically
captures the name for new reports. It prefers `full_name`, then `name`, then
`username`; missing names display “Unknown user” without exposing email addresses.
The name is a snapshot at posting time. Local profile-name edits are not persisted
and do not change this snapshot. Profile navigation is not implemented; `owner_id`
is retained for future profile links. Until the migration is applied, cards safely
show “Unknown user”.

## Search requests

Run `supabase/migrations/202610210002_search_requests.sql` once in the shared
Supabase SQL Editor, then reload the app. Requests now persist with the requester's
account ID and account display-name snapshot. Only the requester and report owner
can read a request; only the owner can approve/decline a pending request. Duplicate
requests, joining your own report, and joining expired/resolved searches are blocked.
The detail screen refreshes on focus and every 10 seconds while open. Approved
requests show Message buttons for both participants, opening the shared chat screen.

For local SQL checks, run `tests/search-requests.sql` after `tests/reports-database.sql`
and `tests/report-owner-names.sql` on a fresh disposable test database. Test with two
accounts in separate browsers/devices: request as the non-owner, approve/decline as
the owner, and confirm that the requester sees the decision within 10 seconds.


## Chat (Supabase Realtime)

Run `supabase/migrations/202610260001_chat_messages.sql` once in the shared
Supabase SQL Editor after the search-request migration. It creates private message
storage, a participant-only profile lookup, and adds `chat_messages` to the
`supabase_realtime` publication. Reload the app after applying it.

Each approved request is one conversation. Both Message buttons open `/chat/<request-id>`.
Messages persist in Postgres; INSERT notifications update the screen live. History
is reconciled on opening, reconnecting, and returning to the foreground. Duplicate
send responses/events are merged, and retries reuse a client message ID.

The header shows the other participant's account name and Google/auth profile
photo (initials if unavailable). Locally edited profile photos are not uploaded
by this feature. Only the owner and approved requester can read/send. Chat remains
available after a report is resolved, provided its request remains approved.
No inbox, attachments, push notifications, typing indicators, or read receipts.

Validation: `node --test tests/*.test.cjs` and `npx tsc --noEmit`.
On a disposable local database, run `tests/chat-database.sql` after the report,
owner-name, and search-request SQL tests. This checks permissions and persistence;
it does not emulate the hosted Supabase Realtime service.

Live acceptance check: open the same approved request with two accounts in separate
browsers/devices, tap Message on both sides, and send in both directions. Verify
left/right alignment, live arrival without refresh, saved history after reload,
recovery after disconnecting, and denial of the chat URL for a third account.

## Delete reports

Apply `supabase/migrations/202611110001_delete_reports.sql` once in the shared
Supabase SQL Editor. Owners can delete searching or recovered reports from My
Reports after confirming. Database policies prevent other accounts from deleting.
Deletion is permanent and cascades to search requests, chat messages, and linked
report notifications. The client also attempts to remove the report photo from
Storage after deleting the database row; failed photo cleanup is logged and does
not undo deletion. No live data was deleted during development tests.

Local database verification: run `tests/delete-reports.sql` after the existing
report, owner-name, search-request, and chat SQL tests on a disposable database.

## Ready for pickup

Apply `supabase/migrations/202611110002_ready_for_pickup.sql` once after the chat
migration. Confirming “I've dropped it off” records Newcomb Hall First-Floor
Information Desk and changes the report to `ready_for_pickup`. Only approved non-owner searchers can do this. Status and chat notices commit atomically, and
retries while already ready do not duplicate notices. Existing plain-text return
messages are not automatically treated as confirmed drop-offs.

Ready reports leave active feed/map results and appear in My Reports under Ready
for pickup. Owners can mark recovered, delete, or reopen for 24 hours. Reopening
clears the pickup details. Owners cannot notify themselves of a return; they can mark their item recovered. Existing chats
remain usable, and new join requests are blocked while ready. Feed/map/My Reports
refresh on focus; pull-to-refresh is also available on the feed.

Run `tests/ready-for-pickup.sql` after the existing chat database test on a disposable
local database to check transitions, authorization, retry behavior and join blocking.


### Searcher-only return notification correction

Apply `202611110003_searcher_only_dropoff.sql` after the ready-for-pickup migration.
It disallows owner drop-off confirmations at the database level. Notify return is
shown only for approved non-owner searchers, never in My Reports (including expired
reports). Approved searchers may still report a real drop-off after search expiry.
