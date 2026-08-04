-- Workspaces: one per business. Every other table points at a workspace.

create schema if not exists private;
grant usage on schema private to authenticated;

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  vat_registered boolean not null default false,
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'owner' check (role in ('owner')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create index workspace_members_user_idx on public.workspace_members (user_id);

-- True when the signed-in user belongs to the workspace.
-- Security definer so the policies on workspace_members do not call themselves.
create function private.is_member(ws uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_members m
    where m.workspace_id = ws
      and m.user_id = (select auth.uid())
  );
$$;

-- Same check for storage paths shaped like "<workspace id>/<file>".
-- Compares text, so a badly named file cannot cause a cast error.
create function private.is_member_folder(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_members m
    where m.user_id = (select auth.uid())
      and m.workspace_id::text = (storage.foldername(object_name))[1]
  );
$$;

revoke all on function private.is_member(uuid) from public, anon;
revoke all on function private.is_member_folder(text) from public, anon;
grant execute on function private.is_member(uuid) to authenticated;
grant execute on function private.is_member_folder(text) to authenticated;

-- A new account gets its own workspace, named from the sign-up form.
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  ws uuid;
  business text := trim(coalesce(new.raw_user_meta_data ->> 'business_name', ''));
begin
  insert into public.workspaces (name, created_by)
  values (case when char_length(business) >= 2 then left(business, 80) else 'My business' end, new.id)
  returning id into ws;

  insert into public.workspace_members (workspace_id, user_id) values (ws, new.id);
  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Row level security
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;

create policy "members read their workspace" on public.workspaces
  for select to authenticated
  using (private.is_member(id));

create policy "members rename their workspace" on public.workspaces
  for update to authenticated
  using (private.is_member(id))
  with check (private.is_member(id));

create policy "members read the member list" on public.workspace_members
  for select to authenticated
  using (private.is_member(workspace_id));

-- No policy allows inserting or deleting workspaces or members from the app.
-- Only the sign-up trigger above does that.

revoke all on public.workspaces from anon, authenticated;
revoke all on public.workspace_members from anon, authenticated;
grant select on public.workspaces to authenticated;
grant update (name, vat_registered) on public.workspaces to authenticated;
grant select on public.workspace_members to authenticated;
