alter table public.game_sessions
  add column coffee_brewed_at timestamptz,
  add column ending_seen_at timestamptz;

create function public.brew_session_coffee(p_session_id uuid, p_quest_ids text[])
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

  if current_session.coffee_brewed_at is not null then
    return true;
  end if;

  if coalesce(cardinality(p_quest_ids), 0) = 0 or exists (
    select required.quest_id
    from unnest(p_quest_ids) as required(quest_id)
    left join public.quest_completions as completion
      on completion.session_id = p_session_id
      and completion.quest_id = required.quest_id
    where completion.quest_id is null
  ) then
    return false;
  end if;

  update public.game_sessions
  set coffee_brewed_at = now()
  where id = p_session_id;

  return true;
end;
$$;

create function public.mark_session_ending_seen(p_session_id uuid)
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

  if current_session.coffee_brewed_at is null then
    return false;
  end if;

  update public.game_sessions
  set ending_seen_at = coalesce(ending_seen_at, now())
  where id = p_session_id;

  return true;
end;
$$;

revoke all on function public.brew_session_coffee(uuid, text[])
  from public, anon, authenticated;
revoke all on function public.mark_session_ending_seen(uuid)
  from public, anon, authenticated;
grant execute on function public.brew_session_coffee(uuid, text[]) to service_role;
grant execute on function public.mark_session_ending_seen(uuid) to service_role;
