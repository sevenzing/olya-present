alter table public.participants
  add constraint participants_session_id_id_unique unique (session_id, id);

create table public.quest_assignments (
  session_id uuid not null,
  participant_id uuid not null,
  quest_id text not null check (length(trim(quest_id)) > 0),
  assignment_order integer not null check (assignment_order > 0),
  created_at timestamptz not null default now(),
  primary key (session_id, quest_id),
  unique (session_id, assignment_order),
  foreign key (session_id, participant_id)
    references public.participants (session_id, id)
    on delete cascade
);

create index quest_assignments_participant_order
  on public.quest_assignments (participant_id, assignment_order);

alter table public.quest_assignments enable row level security;
revoke all on public.quest_assignments from anon, authenticated;
grant all on public.quest_assignments to service_role;

create or replace function public.start_game_session(
  p_session_id uuid,
  p_host_user_id uuid,
  p_quest_ids text[]
)
returns public.game_sessions
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_session public.game_sessions;
  participant_ids uuid[];
  participant_count integer;
  quest_count integer;
  distinct_quest_count integer;
  empty_quest_count integer;
  quest_id text;
  quest_index integer := 0;
  participant_index integer;
begin
  select * into current_session
  from public.game_sessions
  where id = p_session_id
  for update;

  if current_session.id is null then
    raise exception using errcode = 'P0001', message = 'SESSION_NOT_FOUND';
  end if;

  if current_session.host_user_id <> p_host_user_id then
    raise exception using errcode = 'P0001', message = 'HOST_MISMATCH';
  end if;

  if current_session.phase::text = 'finished' then
    raise exception using errcode = 'P0001', message = 'SESSION_FINISHED';
  end if;

  if current_session.phase::text = 'started' then
    return current_session;
  end if;

  select
    count(*)::integer,
    count(distinct input.quest_id)::integer,
    (
      count(*) filter (
        where input.quest_id is null or length(trim(input.quest_id)) = 0
      )
    )::integer
  into quest_count, distinct_quest_count, empty_quest_count
  from unnest(p_quest_ids) as input(quest_id);

  if p_quest_ids is null
    or quest_count = 0
    or quest_count <> distinct_quest_count
    or empty_quest_count > 0 then
    raise exception using errcode = 'P0001', message = 'INVALID_QUEST_IDS';
  end if;

  select array_agg(id order by join_order), count(*)::integer
  into participant_ids, participant_count
  from public.participants
  where session_id = p_session_id and role = 'agent';

  if participant_count = 0 then
    raise exception using errcode = 'P0001', message = 'NO_AGENTS';
  end if;

  foreach quest_id in array p_quest_ids loop
    quest_index := quest_index + 1;
    participant_index := ((quest_index - 1) % participant_count) + 1;

    insert into public.quest_assignments (
      session_id, participant_id, quest_id, assignment_order
    ) values (
      p_session_id,
      participant_ids[participant_index],
      quest_id,
      quest_index
    );
  end loop;

  update public.game_sessions
  set phase = 'started', started_at = coalesce(started_at, now())
  where id = p_session_id
  returning * into current_session;

  return current_session;
end;
$$;

revoke all on function public.start_game_session(uuid, uuid, text[]) from public, anon, authenticated;
grant execute on function public.start_game_session(uuid, uuid, text[]) to service_role;
