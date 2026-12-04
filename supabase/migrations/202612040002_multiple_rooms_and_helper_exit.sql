drop index if exists public.game_sessions_one_current_public_room;

create or replace function public.create_game_lobby(p_host_user_id uuid, p_host_name text)
returns public.game_sessions
language plpgsql
security definer
set search_path = ''
as $$
declare
  created_session public.game_sessions;
begin
  insert into public.game_sessions (host_user_id)
  values (p_host_user_id)
  returning * into created_session;

  insert into public.participants (
    session_id, auth_user_id, role, display_name
  ) values (
    created_session.id, p_host_user_id, 'host', coalesce(nullif(trim(p_host_name), ''), 'Оля')
  );

  return created_session;
end;
$$;

revoke all on function public.create_game_lobby(uuid, text) from public, anon, authenticated;
grant execute on function public.create_game_lobby(uuid, text) to service_role;

create or replace function public.leave_game_lobby(p_session_id uuid, p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_phase text;
  guest record;
  next_order integer := 1;
begin
  select phase::text into current_phase
  from public.game_sessions
  where id = p_session_id
  for update;

  if current_phase is null then
    raise exception using errcode = 'P0001', message = 'SESSION_NOT_FOUND';
  end if;

  if current_phase <> 'lobby' then
    raise exception using errcode = 'P0001', message = 'SESSION_CLOSED';
  end if;

  delete from public.participants
  where session_id = p_session_id and auth_user_id = p_user_id and role = 'agent';

  for guest in
    select id, join_order
    from public.participants
    where session_id = p_session_id and role = 'agent'
    order by join_order
  loop
    if guest.join_order <> next_order then
      update public.participants
      set join_order = next_order
      where id = guest.id;
    end if;
    next_order := next_order + 1;
  end loop;

  return true;
end;
$$;

revoke all on function public.leave_game_lobby(uuid, uuid) from public, anon, authenticated;
grant execute on function public.leave_game_lobby(uuid, uuid) to service_role;
