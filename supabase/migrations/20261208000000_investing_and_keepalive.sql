-- Life app, update 2: the Investing tracker and the daily keep-alive ping. Safe to run more than once.

-- Allow rows for the new Investing tracker.
alter table public.entries drop constraint if exists entries_kind_check;
alter table public.entries add constraint entries_kind_check
  check (kind in ('gym','sport','sleep','work','finance','savings','invest','grocery','wish','trip','settings'));

-- A tiny function the app calls once a day, so the free Supabase plan sees activity and does not pause the project.
create or replace function public.keepalive()
returns timestamptz
language sql
stable
set search_path = ''
as $$ select now() $$;

revoke all on function public.keepalive() from public;
grant execute on function public.keepalive() to anon, authenticated;
