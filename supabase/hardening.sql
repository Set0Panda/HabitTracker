-- Run in Supabase SQL Editor (safe to re-run; also included at the end of schema.sql for new setups).
-- v2: habit plans per month are stored in the config row, so its cap is raised to 60000.
-- Caps how much a single account can store so nobody can fill your database.
-- A normal day is a few hundred bytes; these limits are very generous.

alter table public.journal_days   drop constraint if exists journal_days_size;
alter table public.journal_days   drop constraint if exists journal_days_range;
alter table public.journal_config drop constraint if exists journal_config_size;

alter table public.journal_days
  add constraint journal_days_size  check (octet_length(data::text) <= 4000),
  add constraint journal_days_range check (day between date '2020-01-01' and date '2060-12-31');

alter table public.journal_config
  add constraint journal_config_size check (octet_length(habits::text) + octet_length(mantras::text) <= 60000);
