alter table public.quest_assignments
  drop constraint quest_assignments_pkey,
  drop constraint quest_assignments_session_id_assignment_order_key,
  add primary key (session_id, participant_id, quest_id),
  add constraint quest_assignments_participant_order_unique
    unique (session_id, participant_id, assignment_order);

drop function public.start_game_session(uuid, uuid, text[]);

create function public.start_game_session(
  p_session_id uuid,
  p_host_user_id uuid,
  p_quest_ids text[],
  p_helpers_per_standard_quest integer,
  p_shared_quest_id text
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
  participant_index integer;
  candidate_index integer;
  candidate_offset integer;
  assignment_offset integer;
  assigned_participant_count integer;
  next_participant_index integer := 1;
  assignment_counts integer[];
  selected_participants boolean[];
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
    or empty_quest_count > 0
    or p_helpers_per_standard_quest is null
    or p_helpers_per_standard_quest < 1
    or p_shared_quest_id is null
    or not (p_shared_quest_id = any(p_quest_ids)) then
    raise exception using errcode = 'P0001', message = 'INVALID_QUEST_IDS';
  end if;

  select array_agg(id order by join_order), count(*)::integer
  into participant_ids, participant_count
  from public.participants
  where session_id = p_session_id and role = 'agent';

  if participant_count = 0 then
    raise exception using errcode = 'P0001', message = 'NO_AGENTS';
  end if;

  assignment_counts := array_fill(0, array[participant_count]);

  foreach quest_id in array p_quest_ids loop
    if quest_id = p_shared_quest_id then
      for participant_index in 1..participant_count loop
        assignment_counts[participant_index] := assignment_counts[participant_index] + 1;

        insert into public.quest_assignments (
          session_id, participant_id, quest_id, assignment_order
        ) values (
          p_session_id,
          participant_ids[participant_index],
          quest_id,
          assignment_counts[participant_index]
        );
      end loop;

      continue;
    end if;

    assigned_participant_count := least(p_helpers_per_standard_quest, participant_count);
    selected_participants := array_fill(false, array[participant_count]);

    for assignment_offset in 1..assigned_participant_count loop
      participant_index := null;

      for candidate_offset in 0..participant_count - 1 loop
        candidate_index := ((next_participant_index + candidate_offset - 1) % participant_count) + 1;

        if selected_participants[candidate_index] then
          continue;
        end if;

        if participant_index is null
          or assignment_counts[candidate_index] < assignment_counts[participant_index] then
          participant_index := candidate_index;
        end if;
      end loop;

      selected_participants[participant_index] := true;
      assignment_counts[participant_index] := assignment_counts[participant_index] + 1;

      insert into public.quest_assignments (
        session_id, participant_id, quest_id, assignment_order
      ) values (
        p_session_id,
        participant_ids[participant_index],
        quest_id,
        assignment_counts[participant_index]
      );

    end loop;

    next_participant_index := (participant_index % participant_count) + 1;
  end loop;

  update public.game_sessions
  set phase = 'started', started_at = coalesce(started_at, now())
  where id = p_session_id
  returning * into current_session;

  return current_session;
end;
$$;

revoke all on function public.start_game_session(uuid, uuid, text[], integer, text) from public, anon, authenticated;
grant execute on function public.start_game_session(uuid, uuid, text[], integer, text) to service_role;
