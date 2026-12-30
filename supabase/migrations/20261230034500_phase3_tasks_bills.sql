-- Phase 3: tasks, bills, and atomic pay_bill() RPC (security invoker)

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) > 0),
  due_at timestamptz,
  repeat_rule text not null default 'none' check (repeat_rule in ('none', 'daily', 'weekly', 'monthly')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  done_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index tasks_user_due_idx on public.tasks (user_id, due_at);

create trigger set_tasks_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

alter table public.tasks enable row level security;
revoke all on table public.tasks from anon, authenticated;
grant select, insert, update, delete on table public.tasks to authenticated;

create policy "Users can view their own tasks"
  on public.tasks for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own tasks"
  on public.tasks for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own tasks"
  on public.tasks for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own tasks"
  on public.tasks for delete
  to authenticated
  using ((select auth.uid()) = user_id);

--------------------------------------------------------------------------------

create table public.bills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) > 0),
  amount numeric(14,2) not null check (amount > 0),
  next_due_date date not null,
  repeat_rule text not null default 'monthly' check (repeat_rule in ('none', 'monthly', 'quarterly', 'yearly')),
  remind_days_before int not null default 3 check (remind_days_before >= 0 and remind_days_before <= 30),
  last_paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index bills_user_due_date_idx on public.bills (user_id, next_due_date);

create trigger set_bills_updated_at
  before update on public.bills
  for each row execute function public.set_updated_at();

alter table public.bills enable row level security;
revoke all on table public.bills from anon, authenticated;
grant select, insert, update, delete on table public.bills to authenticated;

create policy "Users can view their own bills"
  on public.bills for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own bills"
  on public.bills for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own bills"
  on public.bills for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own bills"
  on public.bills for delete
  to authenticated
  using ((select auth.uid()) = user_id);

--------------------------------------------------------------------------------

create or replace function public.pay_bill(
  p_bill_id uuid,
  p_account_id uuid,
  p_category_id uuid default null,
  p_amount numeric default null
)
returns public.bills
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_bill public.bills;
  v_pay_amount numeric(14,2);
  v_next_date date;
begin
  select * into v_bill
  from public.bills
  where id = p_bill_id
  for update;

  if not found then
    raise exception 'Bill not found';
  end if;

  v_pay_amount := coalesce(p_amount, v_bill.amount);
  if v_pay_amount <= 0 then
    raise exception 'Payment amount must be positive';
  end if;

  insert into public.transactions (
    user_id,
    account_id,
    category_id,
    type,
    amount,
    note,
    happened_at
  ) values (
    v_bill.user_id,
    p_account_id,
    p_category_id,
    'expense',
    v_pay_amount,
    'Bill: ' || v_bill.name,
    now()
  );

  v_next_date := case v_bill.repeat_rule
    when 'monthly' then (v_bill.next_due_date + interval '1 month')::date
    when 'quarterly' then (v_bill.next_due_date + interval '3 months')::date
    when 'yearly' then (v_bill.next_due_date + interval '1 year')::date
    else v_bill.next_due_date
  end;

  update public.bills
  set
    next_due_date = v_next_date,
    last_paid_at = now()
  where id = v_bill.id
  returning * into v_bill;

  return v_bill;
end;
$$;

revoke execute on function public.pay_bill(uuid, uuid, uuid, numeric) from public, anon;
grant execute on function public.pay_bill(uuid, uuid, uuid, numeric) to authenticated;
