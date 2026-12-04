create table public.toaster_puzzle_progress (
  session_id uuid primary key references public.game_sessions(id) on delete cascade,
  connections jsonb not null default '{}'::jsonb check (jsonb_typeof(connections) = 'object'),
  updated_at timestamptz not null default now()
);

alter table public.toaster_puzzle_progress enable row level security;
revoke all on public.toaster_puzzle_progress from anon, authenticated;
