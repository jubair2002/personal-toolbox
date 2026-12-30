-- Phase 2: accounts, categories, transactions, and account_balances view
-- Follows composite owner FKs, strict RLS, explicit grants, and security_invoker view.

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) > 0),
  type text not null default 'cash' check (type in ('cash', 'bank', 'mobile_wallet', 'card', 'savings')),
  opening_balance numeric(14,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create index accounts_user_id_idx on public.accounts (user_id);

create trigger set_accounts_updated_at
  before update on public.accounts
  for each row execute function public.set_updated_at();

alter table public.accounts enable row level security;
revoke all on table public.accounts from anon, authenticated;
grant select, insert, update, delete on table public.accounts to authenticated;

create policy "Users can view their own accounts"
  on public.accounts for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own accounts"
  on public.accounts for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own accounts"
  on public.accounts for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own accounts"
  on public.accounts for delete
  to authenticated
  using ((select auth.uid()) = user_id);

--------------------------------------------------------------------------------

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) > 0),
  kind text not null check (kind in ('income', 'expense')),
  monthly_budget numeric(14,2) check (monthly_budget is null or monthly_budget >= 0),
  icon text not null default 'pricetag-outline',
  color text not null default '#0F766E',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create index categories_user_id_kind_idx on public.categories (user_id, kind);

create trigger set_categories_updated_at
  before update on public.categories
  for each row execute function public.set_updated_at();

alter table public.categories enable row level security;
revoke all on table public.categories from anon, authenticated;
grant select, insert, update, delete on table public.categories to authenticated;

create policy "Users can view their own categories"
  on public.categories for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own categories"
  on public.categories for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own categories"
  on public.categories for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own categories"
  on public.categories for delete
  to authenticated
  using ((select auth.uid()) = user_id);

--------------------------------------------------------------------------------

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  account_id uuid not null,
  to_account_id uuid,
  category_id uuid,
  type text not null check (type in ('income', 'expense', 'transfer')),
  amount numeric(14,2) not null check (amount > 0),
  note text not null default '',
  happened_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint transactions_account_owner_fk
    foreign key (account_id, user_id) references public.accounts (id, user_id) on delete cascade,
  constraint transactions_to_account_owner_fk
    foreign key (to_account_id, user_id) references public.accounts (id, user_id) on delete cascade,
  constraint transactions_category_owner_fk
    foreign key (category_id, user_id) references public.categories (id, user_id) on delete set null (category_id),
  constraint transactions_transfer_shape_chk check (
    (type = 'transfer' and to_account_id is not null and to_account_id <> account_id and category_id is null)
    or
    (type in ('income', 'expense') and to_account_id is null)
  )
);

create index transactions_user_happened_idx on public.transactions (user_id, happened_at desc);
create index transactions_account_id_idx on public.transactions (account_id);
create index transactions_to_account_id_idx on public.transactions (to_account_id) where to_account_id is not null;
create index transactions_category_id_idx on public.transactions (category_id) where category_id is not null;

create trigger set_transactions_updated_at
  before update on public.transactions
  for each row execute function public.set_updated_at();

alter table public.transactions enable row level security;
revoke all on table public.transactions from anon, authenticated;
grant select, insert, update, delete on table public.transactions to authenticated;

create policy "Users can view their own transactions"
  on public.transactions for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own transactions"
  on public.transactions for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own transactions"
  on public.transactions for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own transactions"
  on public.transactions for delete
  to authenticated
  using ((select auth.uid()) = user_id);

--------------------------------------------------------------------------------

create view public.account_balances
with (security_invoker = true) as
select
  a.id,
  a.user_id,
  a.name,
  a.type,
  a.opening_balance,
  coalesce(tx.delta, 0)::numeric(14,2) as transaction_delta,
  (a.opening_balance + coalesce(tx.delta, 0))::numeric(14,2) as current_balance,
  a.created_at,
  a.updated_at
from public.accounts a
left join (
  select
    account_id,
    user_id,
    sum(change_amount) as delta
  from (
    select
      t.account_id,
      t.user_id,
      case
        when t.type = 'income' then t.amount
        when t.type = 'expense' then -t.amount
        when t.type = 'transfer' then -t.amount
        else 0
      end as change_amount
    from public.transactions t
    union all
    select
      t.to_account_id as account_id,
      t.user_id,
      t.amount as change_amount
    from public.transactions t
    where t.type = 'transfer' and t.to_account_id is not null
  ) movements
  group by account_id, user_id
) tx on tx.account_id = a.id and tx.user_id = a.user_id;

revoke all on public.account_balances from anon, authenticated;
grant select on public.account_balances to authenticated;
