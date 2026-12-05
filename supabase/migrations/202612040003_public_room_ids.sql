alter table public.game_sessions
  add column public_id text;

create or replace function public.generate_room_public_id()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  candidate text;
  char_index integer;
begin
  loop
    candidate := '';
    for char_index in 1..6 loop
      candidate := candidate || substr(
        alphabet,
        floor(random() * length(alphabet))::integer + 1,
        1
      );
    end loop;

    exit when not exists (
      select 1 from public.game_sessions where public_id = candidate
    );
  end loop;

  return candidate;
end;
$$;

revoke all on function public.generate_room_public_id() from public, anon, authenticated;
grant execute on function public.generate_room_public_id() to service_role;

do $$
declare
  room record;
begin
  for room in select id from public.game_sessions where public_id is null loop
    update public.game_sessions
    set public_id = public.generate_room_public_id()
    where id = room.id;
  end loop;
end;
$$;

alter table public.game_sessions
  alter column public_id set default public.generate_room_public_id(),
  alter column public_id set not null,
  add constraint game_sessions_public_id_format
    check (public_id ~ '^[A-Z0-9]{6}$');

create unique index game_sessions_public_id_key
  on public.game_sessions (public_id);
