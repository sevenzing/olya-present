alter table public.game_sessions
  add column is_test boolean not null default false;

create table public.quest_completions (
  session_id uuid not null references public.game_sessions(id) on delete cascade,
  quest_id text not null,
  completed_at timestamptz not null default now(),
  primary key (session_id, quest_id)
);

create table public.quest_answer_locks (
  session_id uuid not null references public.game_sessions(id) on delete cascade,
  quest_id text not null,
  locked_until timestamptz not null,
  primary key (session_id, quest_id)
);

create table public.helper_search_locks (
  session_id uuid not null references public.game_sessions(id) on delete cascade,
  participant_id uuid not null references public.participants(id) on delete cascade,
  locked_until timestamptz not null,
  primary key (session_id, participant_id)
);

alter table public.quest_completions enable row level security;
alter table public.quest_answer_locks enable row level security;
alter table public.helper_search_locks enable row level security;

revoke all on public.quest_completions, public.quest_answer_locks, public.helper_search_locks
  from anon, authenticated;

create function public.submit_quest_answer(
  p_session_id uuid,
  p_quest_id text,
  p_is_correct boolean
)
returns table (completed boolean, locked_until timestamptz, locked boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_session public.game_sessions;
  existing_completion public.quest_completions;
  next_lock timestamptz;
  current_lock timestamptz;
  other_open_quest_count integer;
begin
  select * into current_session
  from public.game_sessions
  where id = p_session_id
  for update;

  if current_session.id is null or current_session.phase::text <> 'started' then
    raise exception using errcode = 'P0001', message = 'SESSION_NOT_STARTED';
  end if;

  select * into existing_completion
  from public.quest_completions
  where session_id = p_session_id and quest_id = p_quest_id;

  if existing_completion.session_id is not null then
    return query select true, null::timestamptz, false;
    return;
  end if;

  select answer_lock.locked_until into current_lock
  from public.quest_answer_locks as answer_lock
  where answer_lock.session_id = p_session_id and answer_lock.quest_id = p_quest_id
  for update;

  if current_lock > now() then
    return query select false, current_lock, true;
    return;
  end if;

  if not p_is_correct then
    select count(distinct assignment.quest_id)::integer
    into other_open_quest_count
    from public.quest_assignments as assignment
    left join public.quest_completions as completion
      on completion.session_id = assignment.session_id
      and completion.quest_id = assignment.quest_id
    where assignment.session_id = p_session_id
      and assignment.quest_id <> p_quest_id
      and completion.quest_id is null;

    if other_open_quest_count > 0 then
      next_lock := now() + make_interval(secs => least(other_open_quest_count * 15, 180));
      insert into public.quest_answer_locks (session_id, quest_id, locked_until)
      values (p_session_id, p_quest_id, next_lock)
      on conflict (session_id, quest_id) do update set locked_until = excluded.locked_until;
    end if;
    return query select false, next_lock, false;
    return;
  end if;

  insert into public.quest_completions (session_id, quest_id)
  values (p_session_id, p_quest_id)
  on conflict do nothing;
  delete from public.quest_answer_locks
  where session_id = p_session_id and quest_id = p_quest_id;

  return query select true, null::timestamptz, false;
end;
$$;

revoke all on function public.submit_quest_answer(uuid, text, boolean)
  from public, anon, authenticated;
grant execute on function public.submit_quest_answer(uuid, text, boolean) to service_role;
