alter table public.game_sessions
  add column bean_threshold_dialogue_seen_at timestamptz,
  add column all_quests_dialogue_seen_at timestamptz;

create or replace function public.brew_session_coffee(
  p_session_id uuid,
  p_bean_threshold integer,
  p_quest_rewards jsonb
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_session public.game_sessions;
  available_beans integer;
begin
  select * into current_session
  from public.game_sessions
  where id = p_session_id
  for update;

  if current_session.id is null or current_session.phase::text <> 'started' then
    raise exception using errcode = 'P0001', message = 'SESSION_NOT_STARTED';
  end if;

  if current_session.coffee_brewed_at is not null then
    return true;
  end if;

  select coalesce(sum((reward.value)::integer), 0)
  into available_beans
  from public.quest_completions as completion
  join jsonb_each_text(p_quest_rewards) as reward(quest_id, value)
    on reward.quest_id = completion.quest_id
  where completion.session_id = p_session_id;

  if available_beans < p_bean_threshold then
    return false;
  end if;

  update public.game_sessions
  set coffee_brewed_at = now()
  where id = p_session_id;

  return true;
end;
$$;

revoke all on function public.brew_session_coffee(uuid, integer, jsonb)
  from public, anon, authenticated;
grant execute on function public.brew_session_coffee(uuid, integer, jsonb) to service_role;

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
  end if;

  return true;
end;
$$;

revoke all on function public.set_session_quest_completion(uuid, text, boolean)
  from public, anon, authenticated;
grant execute on function public.set_session_quest_completion(uuid, text, boolean)
  to service_role;
