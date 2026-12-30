-- Phase 5 & 6: notes, loans, loan_payments, loan_balances view, habits, habit_logs, documents & private storage bucket

-- 1. Notes
create table public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) > 0),
  body text not null default '',
  tags text[] not null default '{}',
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index notes_user_pinned_updated_idx on public.notes (user_id, pinned desc, updated_at desc);

create trigger set_notes_updated_at
  before update on public.notes
  for each row execute function public.set_updated_at();

alter table public.notes enable row level security;
revoke all on table public.notes from anon, authenticated;
grant select, insert, update, delete on table public.notes to authenticated;

create policy "Users can view their own notes"
  on public.notes for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can insert their own notes"
  on public.notes for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update their own notes"
  on public.notes for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can delete their own notes"
  on public.notes for delete to authenticated using ((select auth.uid()) = user_id);

--------------------------------------------------------------------------------
-- 2. Loans & loan_payments
create table public.loans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  person text not null check (char_length(btrim(person)) > 0),
  direction text not null check (direction in ('lent', 'borrowed')),
  amount numeric(14,2) not null check (amount > 0),
  loan_date date not null default current_date,
  due_date date,
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create index loans_user_id_idx on public.loans (user_id);

create trigger set_loans_updated_at
  before update on public.loans
  for each row execute function public.set_updated_at();

alter table public.loans enable row level security;
revoke all on table public.loans from anon, authenticated;
grant select, insert, update, delete on table public.loans to authenticated;

create policy "Users can view their own loans"
  on public.loans for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can insert their own loans"
  on public.loans for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update their own loans"
  on public.loans for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can delete their own loans"
  on public.loans for delete to authenticated using ((select auth.uid()) = user_id);

create table public.loan_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  loan_id uuid not null,
  account_id uuid,
  amount numeric(14,2) not null check (amount > 0),
  paid_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint loan_payments_loan_owner_fk
    foreign key (loan_id, user_id) references public.loans (id, user_id) on delete cascade,
  constraint loan_payments_account_owner_fk
    foreign key (account_id, user_id) references public.accounts (id, user_id) on delete set null (account_id)
);

create index loan_payments_loan_owner_idx on public.loan_payments (loan_id, user_id);
create index loan_payments_account_owner_idx on public.loan_payments (account_id, user_id) where account_id is not null;

create trigger set_loan_payments_updated_at
  before update on public.loan_payments
  for each row execute function public.set_updated_at();

alter table public.loan_payments enable row level security;
revoke all on table public.loan_payments from anon, authenticated;
grant select, insert, update, delete on table public.loan_payments to authenticated;

create policy "Users can view their own loan payments"
  on public.loan_payments for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can insert their own loan payments"
  on public.loan_payments for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update their own loan payments"
  on public.loan_payments for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can delete their own loan payments"
  on public.loan_payments for delete to authenticated using ((select auth.uid()) = user_id);

create view public.loan_balances
with (security_invoker = true) as
select
  l.id,
  l.user_id,
  l.person,
  l.direction,
  l.amount,
  l.loan_date,
  l.due_date,
  l.note,
  coalesce(p.paid_total, 0)::numeric(14,2) as paid_total,
  greatest(0, l.amount - coalesce(p.paid_total, 0))::numeric(14,2) as remaining_amount,
  l.created_at,
  l.updated_at
from public.loans l
left join (
  select loan_id, user_id, sum(amount) as paid_total
  from public.loan_payments
  group by loan_id, user_id
) p on p.loan_id = l.id and p.user_id = l.user_id;

revoke all on public.loan_balances from anon, authenticated;
grant select on public.loan_balances to authenticated;

--------------------------------------------------------------------------------
-- 3. Habits & habit_logs
create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) > 0),
  reminder_time text,
  days_of_week int[] not null default '{1,2,3,4,5,6,0}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create index habits_user_id_idx on public.habits (user_id);

create trigger set_habits_updated_at
  before update on public.habits
  for each row execute function public.set_updated_at();

alter table public.habits enable row level security;
revoke all on table public.habits from anon, authenticated;
grant select, insert, update, delete on table public.habits to authenticated;

create policy "Users can view their own habits"
  on public.habits for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can insert their own habits"
  on public.habits for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update their own habits"
  on public.habits for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can delete their own habits"
  on public.habits for delete to authenticated using ((select auth.uid()) = user_id);

create table public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  habit_id uuid not null,
  log_date date not null default current_date,
  created_at timestamptz not null default now(),
  unique (habit_id, log_date),
  constraint habit_logs_habit_owner_fk
    foreign key (habit_id, user_id) references public.habits (id, user_id) on delete cascade
);

create index habit_logs_habit_owner_idx on public.habit_logs (habit_id, user_id);
create index habit_logs_user_date_idx on public.habit_logs (user_id, log_date desc);

alter table public.habit_logs enable row level security;
revoke all on table public.habit_logs from anon, authenticated;
grant select, insert, update, delete on table public.habit_logs to authenticated;

create policy "Users can view their own habit logs"
  on public.habit_logs for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can insert their own habit logs"
  on public.habit_logs for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update their own habit logs"
  on public.habit_logs for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can delete their own habit logs"
  on public.habit_logs for delete to authenticated using ((select auth.uid()) = user_id);

--------------------------------------------------------------------------------
-- 4. Documents + private documents storage bucket
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) > 0),
  file_path text not null check (char_length(btrim(file_path)) > 0),
  expiry_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index documents_user_expiry_idx on public.documents (user_id, expiry_date);

create trigger set_documents_updated_at
  before update on public.documents
  for each row execute function public.set_updated_at();

alter table public.documents enable row level security;
revoke all on table public.documents from anon, authenticated;
grant select, insert, update, delete on table public.documents to authenticated;

create policy "Users can view their own documents"
  on public.documents for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can insert their own documents"
  on public.documents for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update their own documents"
  on public.documents for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can delete their own documents"
  on public.documents for delete to authenticated using ((select auth.uid()) = user_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'documents',
  'documents',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do nothing;

create policy "Users can view own documents"
  on storage.objects for select to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Users can upload own documents"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Users can update own documents"
  on storage.objects for update to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Users can delete own documents"
  on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text);
