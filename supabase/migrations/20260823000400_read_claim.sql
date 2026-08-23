-- A receipt is claimed before it is read, so two requests cannot read it at the same time.
alter table public.expenses
  add column read_started_at timestamptz;

-- Only file types the reader and the preview can handle.
alter table public.expenses
  add constraint expenses_mime_type_check
  check (mime_type is null or mime_type in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf'));
