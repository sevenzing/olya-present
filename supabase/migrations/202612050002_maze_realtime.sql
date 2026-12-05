create or replace function public.broadcast_maze_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  changed_session_id uuid;
  changed_quest_id text;
begin
  changed_session_id := coalesce(
    nullif(to_jsonb(new) ->> 'session_id', '')::uuid,
    nullif(to_jsonb(old) ->> 'session_id', '')::uuid
  );
  changed_quest_id := coalesce(to_jsonb(new) ->> 'quest_id', to_jsonb(old) ->> 'quest_id');

  if changed_quest_id is null or changed_quest_id = 'washing-machine-maze' then
    perform realtime.send(
      '{}'::jsonb,
      'maze_changed',
      'session:' || changed_session_id::text || ':public',
      true
    );
  end if;

  return null;
end;
$$;

create trigger maze_progress_broadcast_change
  after insert or update or delete on public.maze_progress
  for each row execute function public.broadcast_maze_change();

create trigger maze_completion_broadcast_change
  after insert or update or delete on public.quest_completions
  for each row execute function public.broadcast_maze_change();
