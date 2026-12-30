-- Create public.links table for Link saver tool.

create table public.links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  url text not null check (url ~* '^https?://\S+$'),
  title text not null default '',
  description text not null default '',
  tags text[] not null default '{}',
  is_favorite boolean not null default false,
  is_read boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index links_user_created_idx on public.links (user_id, created_at desc);
create index links_user_url_idx on public.links (user_id, url);

create trigger set_links_updated_at
  before update on public.links
  for each row execute function public.set_updated_at();

alter table public.links enable row level security;
revoke all on table public.links from anon, authenticated;
grant select, insert, update, delete on table public.links to authenticated;

create policy "Users can view their own links"
  on public.links for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own links"
  on public.links for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own links"
  on public.links for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own links"
  on public.links for delete
  to authenticated
  using ((select auth.uid()) = user_id);
