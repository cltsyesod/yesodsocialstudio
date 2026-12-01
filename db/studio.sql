create table if not exists public.studio_workspaces (
  id text primary key,
  revision integer not null default 0,
  data jsonb not null
);

create table if not exists public.studio_events (
  id text primary key,
  account text not null,
  flow_name text,
  state text not null,
  detail text,
  created_at timestamptz not null default now()
);
create index if not exists studio_events_created_at_idx on public.studio_events (created_at desc);

alter table public.studio_workspaces enable row level security;
alter table public.studio_events enable row level security;
revoke all on public.studio_workspaces, public.studio_events from anon, authenticated;
grant select, insert, update on public.studio_workspaces, public.studio_events to service_role;
