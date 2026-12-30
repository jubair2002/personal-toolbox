-- Extend public.bills to support subscriptions alongside bills.
-- Keeps existing RLS, 4 own-row policies, and authenticated grants intact.

alter table public.bills
  add column kind text not null default 'bill'
    check (kind in ('bill', 'subscription')),
  add column category text not null default '',
  add column foreign_amount numeric(14,2)
    check (foreign_amount is null or foreign_amount > 0),
  add column foreign_currency text
    check (foreign_currency is null or char_length(btrim(foreign_currency)) = 3),
  add column website_url text not null default ''
    check (website_url = '' or website_url ~* '^https?://'),
  add column status text not null default 'active'
    check (status in ('active', 'paused', 'cancelled')),
  add column cancel_note text not null default '';

-- Support 'weekly' in addition to existing cycles
alter table public.bills
  drop constraint if exists bills_repeat_rule_check;

alter table public.bills
  add constraint bills_repeat_rule_check
    check (repeat_rule in ('none', 'weekly', 'monthly', 'quarterly', 'yearly'));

create index bills_user_kind_status_due_idx
  on public.bills (user_id, kind, status, next_due_date);

-- Update pay_bill(): add weekly cycle, subscription note, and cancelled guard.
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
  v_note_prefix text;
begin
  select * into v_bill
  from public.bills
  where id = p_bill_id
  for update;

  if not found then
    raise exception 'Bill not found';
  end if;

  if v_bill.status = 'cancelled' then
    raise exception 'Cannot pay a cancelled item';
  end if;

  v_pay_amount := coalesce(p_amount, v_bill.amount);
  if v_pay_amount <= 0 then
    raise exception 'Payment amount must be positive';
  end if;

  v_note_prefix := case v_bill.kind
    when 'subscription' then 'Subscription: '
    else 'Bill: '
  end;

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
    v_note_prefix || v_bill.name,
    now()
  );

  v_next_date := case v_bill.repeat_rule
    when 'weekly' then (v_bill.next_due_date + interval '7 days')::date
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
