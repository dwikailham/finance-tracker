-- Finance Tracker — skema awal
-- Jalankan di Supabase Dashboard > SQL Editor, atau via Supabase CLI:
--   supabase db push
--
-- Keamanan: Row Level Security aktif di semua tabel.
-- Setiap pengguna hanya bisa membaca/menulis baris miliknya sendiri
-- (auth.uid() = user_id). Anon key aman dipakai di frontend.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------- categories
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  color text not null default '#64748b',
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

-- ------------------------------------------------------------------ expenses
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category_id uuid references public.categories (id) on delete set null,
  date date not null,
  description text not null default '',
  payment_method text not null default 'Cash',
  amount numeric(14, 2) not null check (amount >= 0),
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists expenses_user_date_idx
  on public.expenses (user_id, date desc);
create index if not exists expenses_user_category_idx
  on public.expenses (user_id, category_id);

-- ------------------------------------------------------------------- budgets
create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete cascade,
  monthly_amount numeric(14, 2) not null default 0 check (monthly_amount >= 0),
  -- Target potong untuk analisis cutback (persen, 0-90)
  cutback_percent integer not null default 0
    check (cutback_percent >= 0 and cutback_percent <= 90),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, category_id)
);

-- ------------------------------------------------------------- updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists expenses_set_updated_at on public.expenses;
create trigger expenses_set_updated_at
  before update on public.expenses
  for each row execute function public.set_updated_at();

drop trigger if exists budgets_set_updated_at on public.budgets;
create trigger budgets_set_updated_at
  before update on public.budgets
  for each row execute function public.set_updated_at();

-- ------------------------------------------------- seed kategori pengguna baru
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.categories (user_id, name, color) values
    (new.id, 'Makan', '#f59e0b'),
    (new.id, 'Transport', '#3b82f6'),
    (new.id, 'Jajan', '#ec4899'),
    (new.id, 'Tagihan', '#ef4444'),
    (new.id, 'Hiburan', '#8b5cf6'),
    (new.id, 'Belanja', '#06b6d4'),
    (new.id, 'Kesehatan', '#10b981'),
    (new.id, 'Olahraga', '#84cc16'),
    (new.id, 'Keluarga', '#f97316'),
    (new.id, 'Sedekah', '#14b8a6'),
    (new.id, 'Admin Bank', '#64748b'),
    (new.id, 'Lain-lain', '#a3a3a3')
  on conflict (user_id, name) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------- Row Level Security
alter table public.categories enable row level security;
alter table public.expenses enable row level security;
alter table public.budgets enable row level security;

-- categories: hanya pemilik
drop policy if exists "categories_select_own" on public.categories;
create policy "categories_select_own" on public.categories
  for select using (auth.uid() = user_id);

drop policy if exists "categories_insert_own" on public.categories;
create policy "categories_insert_own" on public.categories
  for insert with check (auth.uid() = user_id);

drop policy if exists "categories_update_own" on public.categories;
create policy "categories_update_own" on public.categories
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "categories_delete_own" on public.categories;
create policy "categories_delete_own" on public.categories
  for delete using (auth.uid() = user_id);

-- expenses: hanya pemilik
drop policy if exists "expenses_select_own" on public.expenses;
create policy "expenses_select_own" on public.expenses
  for select using (auth.uid() = user_id);

drop policy if exists "expenses_insert_own" on public.expenses;
create policy "expenses_insert_own" on public.expenses
  for insert with check (auth.uid() = user_id);

drop policy if exists "expenses_update_own" on public.expenses;
create policy "expenses_update_own" on public.expenses
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "expenses_delete_own" on public.expenses;
create policy "expenses_delete_own" on public.expenses
  for delete using (auth.uid() = user_id);

-- budgets: hanya pemilik
drop policy if exists "budgets_select_own" on public.budgets;
create policy "budgets_select_own" on public.budgets
  for select using (auth.uid() = user_id);

drop policy if exists "budgets_insert_own" on public.budgets;
create policy "budgets_insert_own" on public.budgets
  for insert with check (auth.uid() = user_id);

drop policy if exists "budgets_update_own" on public.budgets;
create policy "budgets_update_own" on public.budgets
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "budgets_delete_own" on public.budgets;
create policy "budgets_delete_own" on public.budgets
  for delete using (auth.uid() = user_id);

-- ------------------------------------------------------------ table grants
-- RLS policies only apply after the authenticated role has table privileges.
grant usage on schema public to authenticated;
grant select, insert, update, delete
  on table public.categories, public.expenses, public.budgets
  to authenticated;
