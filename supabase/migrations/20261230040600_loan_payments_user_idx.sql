-- Phase 5/6 follow-up: covering index for loan_payments.user_id FK
create index if not exists loan_payments_user_id_idx on public.loan_payments (user_id);
