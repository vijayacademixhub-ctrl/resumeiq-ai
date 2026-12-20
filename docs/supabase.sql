-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.
-- Creates a profile row for every new user. Resumes are NOT stored here.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  free_scan_used boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "read own profile" on public.profiles;
create policy "read own profile" on public.profiles for select using (auth.uid() = id);
-- No insert/update policy for users: only the server (service role) changes credits later.

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email) on conflict do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ===== Scan credits and payments (run this block too) =====
alter table public.profiles add column if not exists free_scans_used int not null default 0;
alter table public.profiles add column if not exists credits int not null default 0;

create table if not exists public.payments (
  razorpay_payment_id text primary key,
  razorpay_order_id text,
  user_id uuid references auth.users (id) on delete set null,
  credits int not null,
  amount_paise int not null,
  created_at timestamptz not null default now()
);
alter table public.payments enable row level security;
drop policy if exists "read own payments" on public.payments;
create policy "read own payments" on public.payments for select using (auth.uid() = user_id);

-- Takes one scan: a free one first, then a paid credit. Returns 'free', 'paid' or 'none'.
create or replace function public.consume_scan(p_user uuid, p_free_limit int) returns text
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (p_user) on conflict do nothing;
  update public.profiles set free_scans_used = free_scans_used + 1 where id = p_user and free_scans_used < p_free_limit;
  if found then return 'free'; end if;
  update public.profiles set credits = credits - 1 where id = p_user and credits > 0;
  if found then return 'paid'; end if;
  return 'none';
end $$;

create or replace function public.refund_scan(p_user uuid, p_kind text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_kind = 'free' then update public.profiles set free_scans_used = greatest(free_scans_used - 1, 0) where id = p_user;
  elsif p_kind = 'paid' then update public.profiles set credits = credits + 1 where id = p_user; end if;
end $$;

-- Idempotent: the same Razorpay payment id can never add credits twice.
create or replace function public.add_credits(p_user uuid, p_credits int, p_payment text, p_order text, p_amount int) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (p_user) on conflict do nothing;
  insert into public.payments (razorpay_payment_id, razorpay_order_id, user_id, credits, amount_paise)
    values (p_payment, p_order, p_user, p_credits, p_amount) on conflict do nothing;
  if not found then return false; end if;
  update public.profiles set credits = credits + p_credits where id = p_user;
  return true;
end $$;

-- Only the server (service role) may call these; browsers cannot.
revoke execute on function public.consume_scan(uuid, int), public.refund_scan(uuid, text), public.add_credits(uuid, int, text, text, int) from public, anon, authenticated;
grant execute on function public.consume_scan(uuid, int), public.refund_scan(uuid, text), public.add_credits(uuid, int, text, text, int) to service_role;

-- ===== Extra hardening (run this block too) =====
-- Browsers may only READ their own rows; every write goes through the server (service role).
revoke insert, update, delete, truncate on public.profiles, public.payments from anon, authenticated;
revoke all on public.profiles, public.payments from anon;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
