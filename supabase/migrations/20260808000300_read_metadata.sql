-- Which model read the receipt and how long it took.
alter table public.expenses
  add column read_ms integer check (read_ms is null or read_ms >= 0),
  add column read_model text;
