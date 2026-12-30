-- Phase 2 follow-up: covering composite indexes matching owner foreign keys

drop index if exists public.transactions_account_id_idx;
drop index if exists public.transactions_to_account_id_idx;
drop index if exists public.transactions_category_id_idx;

create index transactions_account_owner_idx
  on public.transactions (account_id, user_id);

create index transactions_to_account_owner_idx
  on public.transactions (to_account_id, user_id)
  where to_account_id is not null;

create index transactions_category_owner_idx
  on public.transactions (category_id, user_id)
  where category_id is not null;
