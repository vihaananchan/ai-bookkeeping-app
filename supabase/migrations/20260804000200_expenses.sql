-- Expenses and everything that hangs off them. Money is stored in pence.

create function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  status text not null default 'processing'
    check (status in ('processing', 'needs_review', 'ready', 'confirmed', 'failed')),
  vendor text,
  vendor_normalised text,
  expense_date date,
  currency text not null default 'GBP' check (currency ~ '^[A-Z]{3}$'),
  total_pence bigint check (total_pence is null or total_pence >= 0),
  tax_pence bigint check (tax_pence is null or tax_pence >= 0),
  payment_method text check (payment_method in ('card', 'cash', 'bank_transfer', 'other')),
  category text not null default 'other'
    check (category in ('stock', 'rent', 'utilities', 'salaries', 'transport', 'marketing', 'supplies', 'other')),
  category_source text not null default 'model' check (category_source in ('model', 'vendor_rule', 'user')),
  file_path text not null,
  file_name text,
  mime_type text,
  flags jsonb not null default '[]'::jsonb,
  raw_extraction jsonb,
  error text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  confirmed_at timestamptz,
  unique (id, workspace_id),
  -- The file must live in this workspace's folder.
  check (file_path like workspace_id::text || '/%'),
  -- Only complete GBP expenses can be confirmed, so totals never mix currencies.
  check (
    status <> 'confirmed'
    or (currency = 'GBP' and total_pence is not null and expense_date is not null)
  )
);

create index expenses_workspace_date_idx on public.expenses (workspace_id, expense_date desc);
create index expenses_workspace_status_idx on public.expenses (workspace_id, status);
create index expenses_duplicate_idx on public.expenses (workspace_id, vendor_normalised, expense_date, total_pence);

create trigger expenses_touch_updated_at
  before update on public.expenses
  for each row execute function private.touch_updated_at();

create table public.expense_items (
  id uuid primary key default gen_random_uuid(),
  expense_id uuid not null,
  workspace_id uuid not null,
  position integer not null default 0,
  description text not null default '',
  quantity numeric,
  amount_pence bigint not null,
  -- Ties the item to an expense in the same workspace.
  foreign key (expense_id, workspace_id) references public.expenses (id, workspace_id) on delete cascade
);

create index expense_items_expense_idx on public.expense_items (expense_id);

create table public.vendors (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name_normalised text not null,
  display_name text not null,
  default_category text not null
    check (default_category in ('stock', 'rent', 'utilities', 'salaries', 'transport', 'marketing', 'supplies', 'other')),
  updated_at timestamptz not null default now(),
  unique (workspace_id, name_normalised)
);

create trigger vendors_touch_updated_at
  before update on public.vendors
  for each row execute function private.touch_updated_at();

create table public.sales (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  amount_pence bigint not null check (amount_pence >= 0),
  updated_at timestamptz not null default now(),
  primary key (workspace_id, month)
);

-- Row level security: the same four rules on every table.
do $$
declare
  t text;
begin
  foreach t in array array['expenses', 'expense_items', 'vendors', 'sales'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "members read" on public.%I for select to authenticated using (private.is_member(workspace_id))', t);
    execute format(
      'create policy "members insert" on public.%I for insert to authenticated with check (private.is_member(workspace_id))', t);
    execute format(
      'create policy "members update" on public.%I for update to authenticated using (private.is_member(workspace_id)) with check (private.is_member(workspace_id))', t);
    execute format(
      'create policy "members delete" on public.%I for delete to authenticated using (private.is_member(workspace_id))', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end;
$$;

-- Dashboard views. security_invoker makes them run with the caller's rights,
-- so the policies above still apply. Only confirmed expenses count.
create view public.monthly_category_spend
  with (security_invoker = true) as
select
  workspace_id,
  date_trunc('month', expense_date)::date as month,
  category,
  sum(total_pence)::bigint as total_pence,
  sum(coalesce(tax_pence, 0))::bigint as tax_pence,
  count(*)::integer as receipts
from public.expenses
where status = 'confirmed'
group by workspace_id, date_trunc('month', expense_date), category;

create view public.monthly_vendor_spend
  with (security_invoker = true) as
select
  workspace_id,
  date_trunc('month', expense_date)::date as month,
  vendor_normalised,
  max(vendor) as vendor,
  sum(total_pence)::bigint as total_pence,
  count(*)::integer as receipts
from public.expenses
where status = 'confirmed'
group by workspace_id, date_trunc('month', expense_date), vendor_normalised;

revoke all on public.monthly_category_spend from anon, authenticated;
revoke all on public.monthly_vendor_spend from anon, authenticated;
grant select on public.monthly_category_spend to authenticated;
grant select on public.monthly_vendor_spend to authenticated;

-- Private storage bucket. Files live at "<workspace id>/<expense id>.<ext>".
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'receipts',
  'receipts',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "receipts members read" on storage.objects
  for select to authenticated
  using (bucket_id = 'receipts' and private.is_member_folder(name));

create policy "receipts members upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'receipts' and private.is_member_folder(name));

create policy "receipts members delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'receipts' and private.is_member_folder(name));
