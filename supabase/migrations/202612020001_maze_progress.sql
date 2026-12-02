create table public.maze_progress (
  session_id uuid primary key references public.game_sessions(id) on delete cascade,
  run_started_at timestamptz not null,
  x smallint not null check (x between 0 and 8),
  y smallint not null check (y between 0 and 8),
  revision integer not null check (revision > 0)
);

alter table public.maze_progress enable row level security;
revoke all on public.maze_progress from anon, authenticated;

-- The server computes each move against its private map. Apply it only if the
-- session and revision are still current, and award completion atomically.
create function public.apply_maze_move(
  p_session_id uuid,
  p_run_started_at timestamptz,
  p_expected_revision integer,
  p_x integer,
  p_y integer,
  p_finished boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_session public.game_sessions;
  current_revision integer;
begin
  select * into current_session
  from public.game_sessions
  where id = p_session_id
  for update;

  if current_session.phase::text is distinct from 'started'
     or current_session.started_at is distinct from p_run_started_at then
    return false;
  end if;

  select revision into current_revision
  from public.maze_progress
  where session_id = p_session_id
    and run_started_at = p_run_started_at;

  if coalesce(current_revision, 0) <> p_expected_revision or exists (
    select 1 from public.quest_completions
    where session_id = p_session_id and quest_id = 'washing-machine-maze'
  ) then
    return false;
  end if;

  insert into public.maze_progress (session_id, run_started_at, x, y, revision)
  values (p_session_id, p_run_started_at, p_x, p_y, p_expected_revision + 1)
  on conflict (session_id) do update set
    run_started_at = excluded.run_started_at,
    x = excluded.x,
    y = excluded.y,
    revision = excluded.revision;

  if p_finished then
    insert into public.quest_completions (session_id, quest_id)
    values (p_session_id, 'washing-machine-maze');
  end if;

  return true;
end;
$$;

revoke all on function public.apply_maze_move(uuid, timestamptz, integer, integer, integer, boolean)
  from public, anon, authenticated;
grant execute on function public.apply_maze_move(uuid, timestamptz, integer, integer, integer, boolean)
  to service_role;
