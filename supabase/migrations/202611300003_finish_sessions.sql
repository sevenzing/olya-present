alter type public.session_phase add value 'finished';

alter table public.game_sessions
  add column finished_at timestamptz;

create or replace function public.create_game_lobby(p_host_user_id uuid, p_host_name text)
returns public.game_sessions
language plpgsql
security definer
set search_path = ''
as $$
declare
  created_session public.game_sessions;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_host_user_id::text, 0));

  select * into created_session
  from public.game_sessions
  where host_user_id = p_host_user_id
    and phase::text <> 'finished'
  order by created_at desc
  limit 1;

  if created_session.id is null then
    insert into public.game_sessions (host_user_id)
    values (p_host_user_id)
    returning * into created_session;

    insert into public.participants (
      session_id, auth_user_id, role, display_name
    ) values (
      created_session.id, p_host_user_id, 'host', coalesce(nullif(trim(p_host_name), ''), 'Ведущий')
    );
  end if;

  return created_session;
end;
$$;

create or replace function public.join_game_lobby(
  p_session_id uuid,
  p_user_id uuid,
  p_display_name text
)
returns public.participants
language plpgsql
security definer
set search_path = ''
as $$
declare
  lobby public.game_sessions;
  joined_participant public.participants;
  next_code text;
  next_order integer;
begin
  select * into lobby
  from public.game_sessions
  where id = p_session_id
  for update;

  if lobby.id is null then
    raise exception using errcode = 'P0001', message = 'SESSION_NOT_FOUND';
  end if;

  if lobby.phase::text = 'finished' then
    raise exception using errcode = 'P0001', message = 'SESSION_FINISHED';
  end if;

  select * into joined_participant
  from public.participants
  where session_id = p_session_id and auth_user_id = p_user_id;

  if joined_participant.id is not null then
    return joined_participant;
  end if;

  if lobby.phase <> 'lobby' then
    raise exception using errcode = 'P0001', message = 'SESSION_CLOSED';
  end if;

  if (
    select count(*)
    from public.participants
    where session_id = p_session_id and role = 'agent'
  ) >= 9 then
    raise exception using errcode = 'P0001', message = 'SESSION_FULL';
  end if;

  select pool.code into next_code
  from public.agent_code_pool as pool
  where not exists (
    select 1
    from public.participants as participant
    where participant.session_id = p_session_id
      and participant.agent_code = pool.code
  )
  order by pool.sort_order
  limit 1;

  if next_code is null then
    raise exception using errcode = 'P0001', message = 'AGENT_CODES_EXHAUSTED';
  end if;

  select coalesce(max(join_order), 0) + 1 into next_order
  from public.participants
  where session_id = p_session_id and role = 'agent';

  insert into public.participants (
    session_id, auth_user_id, role, display_name, agent_code, join_order
  ) values (
    p_session_id, p_user_id, 'agent', trim(p_display_name), next_code, next_order
  )
  returning * into joined_participant;

  return joined_participant;
end;
$$;

revoke all on function public.create_game_lobby(uuid, text) from public, anon, authenticated;
revoke all on function public.join_game_lobby(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.create_game_lobby(uuid, text) to service_role;
grant execute on function public.join_game_lobby(uuid, uuid, text) to service_role;
