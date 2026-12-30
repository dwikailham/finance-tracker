-- Fix: authenticated users need table privileges in addition to RLS policies.
-- Run this in Supabase Dashboard > SQL Editor if CSV import returns
-- 403 / 42501 "permission denied for table categories".

grant usage on schema public to authenticated;

grant select, insert, update, delete
  on table public.categories, public.expenses, public.budgets
  to authenticated;
