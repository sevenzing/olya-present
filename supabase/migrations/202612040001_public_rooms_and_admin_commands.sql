drop index if exists public.game_sessions_one_open_per_host;
drop index if exists public.game_sessions_one_current_public_room;

create table public.session_tv_commands (
  id bigint generated always as identity primary key,
  session_id uuid not null references public.game_sessions (id) on delete cascade,
  command jsonb not null,
  created_at timestamptz not null default now(),
  acknowledged_at timestamptz
);

create index session_tv_commands_pending
  on public.session_tv_commands (session_id, id)
  where acknowledged_at is null;

alter table public.session_tv_commands enable row level security;
revoke all on public.session_tv_commands from anon, authenticated;
grant all on public.session_tv_commands to service_role;

create or replace function public.create_game_lobby(p_host_user_id uuid, p_host_name text)
returns public.game_sessions
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_session public.game_sessions;
begin
  perform pg_advisory_xact_lock(hashtextextended('olya-current-public-room', 0));

  select * into current_session
  from public.game_sessions
  where not is_test and phase <> 'finished'
  order by created_at desc
  limit 1
  for update;

  if current_session.id is not null then
    return current_session;
  end if;

  insert into public.game_sessions (host_user_id)
  values (p_host_user_id)
  returning * into current_session;

  insert into public.participants (
    session_id, auth_user_id, role, display_name
  ) values (
    current_session.id, p_host_user_id, 'host', coalesce(nullif(trim(p_host_name), ''), 'Оля')
  );

  return current_session;
end;
$$;

revoke all on function public.create_game_lobby(uuid, text) from public, anon, authenticated;
grant execute on function public.create_game_lobby(uuid, text) to service_role;

create or replace function public.set_session_quest_completion(
  p_session_id uuid,
  p_quest_id text,
  p_completed boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_session public.game_sessions;
begin
  select * into current_session
  from public.game_sessions
  where id = p_session_id
  for update;

  if current_session.id is null or current_session.phase::text <> 'started' then
    raise exception using errcode = 'P0001', message = 'SESSION_NOT_STARTED';
  end if;

  if p_completed then
    insert into public.quest_completions (session_id, quest_id)
    values (p_session_id, p_quest_id)
    on conflict (session_id, quest_id) do nothing;
  else
    delete from public.quest_completions
    where session_id = p_session_id and quest_id = p_quest_id;

    delete from public.quest_answer_locks
    where session_id = p_session_id and quest_id = p_quest_id;

    if p_quest_id = 'washing-machine-maze' then
      delete from public.maze_progress where session_id = p_session_id;
    end if;

    update public.game_sessions
    set coffee_brewed_at = null, ending_seen_at = null
    where id = p_session_id;
  end if;

  return true;
end;
$$;

revoke all on function public.set_session_quest_completion(uuid, text, boolean)
  from public, anon, authenticated;
grant execute on function public.set_session_quest_completion(uuid, text, boolean)
  to service_role;
