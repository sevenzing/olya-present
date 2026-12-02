alter table public.game_sessions
  add column intro_complete boolean not null default true;

update public.game_sessions
set intro_complete = phase::text <> 'started';

create or replace function public.set_intro_state_from_session_phase()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.phase is distinct from old.phase then
    if new.phase::text = 'started' then
      new.intro_complete := false;
    elsif new.phase::text = 'lobby' then
      new.intro_complete := true;
    end if;
  end if;

  return new;
end;
$$;

create trigger game_sessions_intro_state
before update of phase on public.game_sessions
for each row
execute function public.set_intro_state_from_session_phase();

revoke all on function public.set_intro_state_from_session_phase() from public, anon, authenticated;
