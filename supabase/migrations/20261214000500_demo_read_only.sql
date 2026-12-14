-- Read-only demo workspaces. A workspace marked is_demo can be read by its member but not changed from the app.
-- The seed script uses the secret key, which skips row level security, so it can still refill a demo workspace.

alter table public.workspaces
  add column is_demo boolean not null default false;

-- True when the signed-in user belongs to the workspace and the workspace is not a demo.
create function private.is_writable(ws uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_members m
    join public.workspaces w on w.id = m.workspace_id
    where m.workspace_id = ws
      and m.user_id = (select auth.uid())
      and not w.is_demo
  );
$$;

-- Same check for storage paths shaped like "<workspace id>/<file>".
create function private.is_writable_folder(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_members m
    join public.workspaces w on w.id = m.workspace_id
    where m.user_id = (select auth.uid())
      and m.workspace_id::text = (storage.foldername(object_name))[1]
      and not w.is_demo
  );
$$;

revoke all on function private.is_writable(uuid) from public, anon;
revoke all on function private.is_writable_folder(text) from public, anon;
grant execute on function private.is_writable(uuid) to authenticated;
grant execute on function private.is_writable_folder(text) to authenticated;

-- Writes now need is_writable. Reads stay on is_member.
drop policy "members rename their workspace" on public.workspaces;
create policy "members rename their workspace" on public.workspaces
  for update to authenticated
  using (private.is_writable(id))
  with check (private.is_writable(id));

do $$
declare
  t text;
begin
  foreach t in array array['expenses', 'expense_items', 'vendors', 'sales'] loop
    execute format('drop policy "members insert" on public.%I', t);
    execute format('drop policy "members update" on public.%I', t);
    execute format('drop policy "members delete" on public.%I', t);
    execute format(
      'create policy "members insert" on public.%I for insert to authenticated with check (private.is_writable(workspace_id))', t);
    execute format(
      'create policy "members update" on public.%I for update to authenticated using (private.is_writable(workspace_id)) with check (private.is_writable(workspace_id))', t);
    execute format(
      'create policy "members delete" on public.%I for delete to authenticated using (private.is_writable(workspace_id))', t);
  end loop;
end;
$$;

-- Receipt files. There is no update policy on storage.objects, so overwriting a file is already refused.
drop policy "receipts members upload" on storage.objects;
drop policy "receipts members delete" on storage.objects;

create policy "receipts members upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'receipts' and private.is_writable_folder(name));

create policy "receipts members delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'receipts' and private.is_writable_folder(name));
