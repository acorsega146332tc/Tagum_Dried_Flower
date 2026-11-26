-- ============================================================================
-- ORDRI-BLOOM — account check & fix
-- Run this in the Supabase SQL Editor (SQL Editor runs as the database owner,
-- so it bypasses Row Level Security). Safe to run more than once.
-- ============================================================================

-- 1) DIAGNOSE — shows every account, its role, and whether a profile exists.
--    • 'NO PROFILE ROW'  -> the app can't load your profile ("Your profile is
--                          not ready" notice) and no Admin link will show.
--    • 'customer'        -> profile exists, but the account is not the owner
--                          yet, so the Admin link stays hidden.
--    • 'admin'           -> correct; the Admin link should appear after a
--                          hard refresh (Ctrl+Shift+R).
select u.email,
       u.id as user_uuid,
       coalesce(p.role, 'NO PROFILE ROW') as role,
       case when p.id is null then 'MISSING PROFILE' else 'ok' end as profile_status
from auth.users u
left join public.profiles p on p.id = u.id
order by u.created_at;

-- 2) FIX missing profile rows (for accounts created in the dashboard before
--    supabase/schema.sql was run). Idempotent — on conflict does nothing.
insert into public.profiles (id, full_name, mobile_number, facebook_url, role)
select u.id,
       coalesce(u.raw_user_meta_data->>'full_name', ''),
       u.raw_user_meta_data->>'mobile_number',
       u.raw_user_meta_data->>'facebook_url',
       'customer'
from auth.users u
left join public.profiles p on p.id = u.id
where p.id is null
on conflict (id) do nothing;

-- 3) PROMOTE the shop owner to admin.
--    >>> Replace the email below with the address you log in with, then run. <<<
update public.profiles p
set role = 'admin'
from auth.users u
where p.id = u.id
  and lower(u.email) = lower('CHANGE-ME@example.com')
  and p.role <> 'admin';

-- 4) CONFIRM — your login email must now show role = 'admin'.
select u.email, p.role
from auth.users u
join public.profiles p on p.id = u.id
order by u.email;

-- 5) Log out of the website, log back in (or hard-refresh Ctrl+Shift+R).
--    "Admin" then appears in the top navigation bar.
