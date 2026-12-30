-- Phase 4: website monitor, push tokens, profile avatars bucket, and retention cleanup

-- 1. Profile avatar column + private avatars storage bucket
alter table public.profiles
  add column if not exists avatar_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  false,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

create policy "Users can view own avatar"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can upload own avatar"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can update own avatar"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can delete own avatar"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

--------------------------------------------------------------------------------
-- 2. Monitors (max 10 per user, http/https only)
create table public.monitors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) > 0),
  url text not null check (url ~* '^https?://[^[:space:]]+$'),
  active boolean not null default true,
  last_status text not null default 'pending' check (last_status in ('pending', 'up', 'down')),
  last_status_code int,
  last_response_ms int,
  last_checked_at timestamptz,
  fail_count int not null default 0 check (fail_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create index monitors_user_id_idx on public.monitors (user_id);

create trigger set_monitors_updated_at
  before update on public.monitors
  for each row execute function public.set_updated_at();

create or replace function public.enforce_monitor_limit()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_count int;
begin
  select count(*) into v_count
  from public.monitors
  where user_id = new.user_id;

  if v_count >= 10 then
    raise exception 'Monitor limit reached (maximum 10 sites per user)';
  end if;

  return new;
end;
$$;

revoke execute on function public.enforce_monitor_limit() from public, anon;
grant execute on function public.enforce_monitor_limit() to authenticated;

create trigger check_monitor_limit_before_insert
  before insert on public.monitors
  for each row execute function public.enforce_monitor_limit();

alter table public.monitors enable row level security;
revoke all on table public.monitors from anon, authenticated;
grant select, insert, update, delete on table public.monitors to authenticated;

create policy "Users can view their own monitors"
  on public.monitors for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own monitors"
  on public.monitors for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own monitors"
  on public.monitors for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own monitors"
  on public.monitors for delete
  to authenticated
  using ((select auth.uid()) = user_id);

--------------------------------------------------------------------------------
-- 3. Monitor checks (read-only for authenticated; server writes)
create table public.monitor_checks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  monitor_id uuid not null,
  is_up boolean not null,
  status_code int,
  response_ms int,
  checked_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint monitor_checks_monitor_owner_fk
    foreign key (monitor_id, user_id) references public.monitors (id, user_id) on delete cascade
);

create index monitor_checks_monitor_owner_idx on public.monitor_checks (monitor_id, user_id);
create index monitor_checks_user_checked_idx on public.monitor_checks (user_id, checked_at desc);
create index monitor_checks_checked_at_idx on public.monitor_checks (checked_at);

alter table public.monitor_checks enable row level security;
revoke all on table public.monitor_checks from anon, authenticated;
grant select on table public.monitor_checks to authenticated;

create policy "Users can view their own monitor checks"
  on public.monitor_checks for select
  to authenticated
  using ((select auth.uid()) = user_id);

--------------------------------------------------------------------------------
-- 4. Incidents (read-only for authenticated; server writes)
create table public.incidents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  monitor_id uuid not null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  reason text not null default '',
  created_at timestamptz not null default now(),
  constraint incidents_monitor_owner_fk
    foreign key (monitor_id, user_id) references public.monitors (id, user_id) on delete cascade
);

create index incidents_monitor_owner_idx on public.incidents (monitor_id, user_id);
create index incidents_user_started_idx on public.incidents (user_id, started_at desc);

alter table public.incidents enable row level security;
revoke all on table public.incidents from anon, authenticated;
grant select on table public.incidents to authenticated;

create policy "Users can view their own incidents"
  on public.incidents for select
  to authenticated
  using ((select auth.uid()) = user_id);

--------------------------------------------------------------------------------
-- 5. Push tokens (Expo Push + Firebase FCM V1)
create table public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  token text not null check (char_length(btrim(token)) > 0),
  device_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, token)
);

create index push_tokens_user_id_idx on public.push_tokens (user_id);

create trigger set_push_tokens_updated_at
  before update on public.push_tokens
  for each row execute function public.set_updated_at();

alter table public.push_tokens enable row level security;
revoke all on table public.push_tokens from anon, authenticated;
grant select, insert, update, delete on table public.push_tokens to authenticated;

create policy "Users can view their own push tokens"
  on public.push_tokens for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own push tokens"
  on public.push_tokens for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own push tokens"
  on public.push_tokens for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own push tokens"
  on public.push_tokens for delete
  to authenticated
  using ((select auth.uid()) = user_id);

--------------------------------------------------------------------------------
-- 6. Extensions for scheduled checks & daily cleanup
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

select cron.schedule(
  'cleanup-monitor-checks',
  '0 3 * * *',
  $$delete from public.monitor_checks where checked_at < now() - interval '7 days';$$
);
