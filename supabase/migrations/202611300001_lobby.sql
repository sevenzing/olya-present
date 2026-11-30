create type public.session_phase as enum ('lobby', 'started');
create type public.participant_role as enum ('host', 'agent');

create table public.agent_code_pool (
  code text primary key,
  sort_order integer not null unique
);

insert into public.agent_code_pool (code, sort_order)
values
  ('agent-1111', 1),
  ('agent-6666', 2),
  ('agent-1337', 3),
  ('agent-4242', 4),
  ('agent-1999', 5),
  ('agent-0712', 6),
  ('agent-5555', 7),
  ('agent-0007', 8),
  ('agent-2727', 9),
  ('agent-8800', 10),
  ('agent-0228', 11);

create table public.game_sessions (
  id uuid primary key default gen_random_uuid(),
  host_user_id uuid not null references auth.users (id) on delete cascade,
  phase public.session_phase not null default 'lobby',
  created_at timestamptz not null default now(),
  started_at timestamptz
);

create unique index game_sessions_one_open_per_host
  on public.game_sessions (host_user_id)
  where phase = 'lobby';

create table public.participants (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.game_sessions (id) on delete cascade,
  auth_user_id uuid not null references auth.users (id) on delete cascade,
  role public.participant_role not null,
  display_name text not null,
  agent_code text references public.agent_code_pool (code),
  join_order integer,
  joined_at timestamptz not null default now(),
  unique (session_id, auth_user_id),
  unique (session_id, agent_code),
  unique (session_id, join_order),
  check (
    (role = 'host' and agent_code is null and join_order is null)
    or (role = 'agent' and agent_code is not null and join_order between 1 and 9)
  ),
  check (length(trim(display_name)) between 1 and 40)
);

alter table public.agent_code_pool enable row level security;
alter table public.game_sessions enable row level security;
alter table public.participants enable row level security;

revoke all on public.agent_code_pool from anon, authenticated;
revoke all on public.game_sessions from anon, authenticated;
revoke all on public.participants from anon, authenticated;
grant all on public.agent_code_pool to service_role;
grant all on public.game_sessions to service_role;
grant all on public.participants to service_role;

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
  order by created_at desc
  limit 1;

  if created_session.id is null then
    insert into public.game_sessions (host_user_id)
    values (p_host_user_id)
    returning * into created_session;

    insert into public.participants (
      session_id, auth_user_id, role, display_name
    ) values (
      created_session.id, p_host_user_id, 'host', coalesce(nullif(trim(p_host_name), ''), 'Хозяин')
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

create or replace function public.user_can_read_lobby_topic(p_user_id uuid, p_topic text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.participants
    where auth_user_id = p_user_id
      and p_topic = 'session:' || session_id::text || ':public'
  );
$$;

revoke all on function public.create_game_lobby(uuid, text) from public, anon, authenticated;
revoke all on function public.join_game_lobby(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.user_can_read_lobby_topic(uuid, text) from public, anon;
grant execute on function public.create_game_lobby(uuid, text) to service_role;
grant execute on function public.join_game_lobby(uuid, uuid, text) to service_role;
grant execute on function public.user_can_read_lobby_topic(uuid, text) to authenticated;

create policy "participants can receive lobby broadcasts"
  on realtime.messages
  for select
  to authenticated
  using (
    extension = 'broadcast'
    and public.user_can_read_lobby_topic((select auth.uid()), (select realtime.topic()))
  );

create or replace function public.broadcast_lobby_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  changed_session_id uuid;
begin
  changed_session_id := coalesce(
    nullif(to_jsonb(new) ->> 'session_id', '')::uuid,
    nullif(to_jsonb(old) ->> 'session_id', '')::uuid,
    nullif(to_jsonb(new) ->> 'id', '')::uuid,
    nullif(to_jsonb(old) ->> 'id', '')::uuid
  );

  perform realtime.send(
    jsonb_build_object('sessionId', changed_session_id::text),
    'lobby_changed',
    'session:' || changed_session_id::text || ':public',
    true
  );

  return null;
end;
$$;

create trigger game_sessions_broadcast_lobby
  after insert or update of phase on public.game_sessions
  for each row execute function public.broadcast_lobby_change();

create trigger participants_broadcast_lobby
  after insert or update or delete on public.participants
  for each row execute function public.broadcast_lobby_change();
