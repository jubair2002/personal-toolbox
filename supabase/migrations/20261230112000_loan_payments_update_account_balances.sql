-- Include loan_payments linked to an account in public.account_balances.
-- Repayment of money lent ('lent') adds to the account balance (+amount).
-- Repayment of money borrowed ('borrowed') subtracts from the account balance (-amount).
-- Keeps security_invoker = true so RLS on accounts, transactions, loans, and loan_payments applies.

create or replace view public.account_balances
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
    union all
    select
      lp.account_id,
      lp.user_id,
      case
        when l.direction = 'lent' then lp.amount
        when l.direction = 'borrowed' then -lp.amount
        else 0
      end as change_amount
    from public.loan_payments lp
    join public.loans l
      on l.id = lp.loan_id and l.user_id = lp.user_id
    where lp.account_id is not null
  ) movements
  group by account_id, user_id
) tx on tx.account_id = a.id and tx.user_id = a.user_id;

revoke all on table public.account_balances from anon, authenticated;
grant select on table public.account_balances to authenticated;
