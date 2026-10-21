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
