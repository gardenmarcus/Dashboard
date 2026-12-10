create table if not exists public.dashboard_docs (
  user_id uuid not null,
  collection text not null,
  doc_id text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, collection, doc_id)
);

alter table public.dashboard_docs enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'dashboard_docs'
      and policyname = 'dashboard_docs_select_own'
  ) then
    create policy dashboard_docs_select_own
      on public.dashboard_docs
      for select
      to authenticated
      using (auth.uid() = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'dashboard_docs'
      and policyname = 'dashboard_docs_insert_own'
  ) then
    create policy dashboard_docs_insert_own
      on public.dashboard_docs
      for insert
      to authenticated
      with check (auth.uid() = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'dashboard_docs'
      and policyname = 'dashboard_docs_update_own'
  ) then
    create policy dashboard_docs_update_own
      on public.dashboard_docs
      for update
      to authenticated
      using (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'dashboard_docs'
      and policyname = 'dashboard_docs_delete_own'
  ) then
    create policy dashboard_docs_delete_own
      on public.dashboard_docs
      for delete
      to authenticated
      using (auth.uid() = user_id);
  end if;
end $$;
