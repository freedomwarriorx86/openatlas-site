-- Logbook sync: one row per account, readable and writable only by that account.
create table if not exists public.logbooks (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null check (octet_length(data::text) < 4000000),
  rev bigint not null default 1,
  updated_at timestamptz not null default now()
);
alter table public.logbooks enable row level security;
revoke all on public.logbooks from anon, authenticated;
grant select, insert, update, delete on public.logbooks to authenticated;
drop policy if exists "own logbook" on public.logbooks;
create policy "own logbook" on public.logbooks for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
