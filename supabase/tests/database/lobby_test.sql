begin;
select plan(27);

select is(
  (select count(*)::integer from public.agent_code_pool),
  9,
  'the helper identity pool has nine entries'
);

select is(
  (select array_agg(slug order by sort_order)::text from public.agent_code_pool),
  '{unicorn,duck,frog,bunny,fox,fix,lion,whale,hedgehog}',
  'helper slugs follow the configured visual order'
);

select is(
  (select count(*)::integer from public.agent_code_pool where emoji is not null),
  9,
  'every helper identity has an emoji'
);

insert into auth.users (
  id,
  instance_id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
)
select
  ('10000000-0000-0000-0000-' || lpad(number::text, 12, '0'))::uuid,
  '00000000-0000-0000-0000-000000000000',
  'authenticated',
  'authenticated',
  'lobby-test-' || number || '@example.test',
  '',
  now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{}'::jsonb,
  now(),
  now()
from generate_series(1, 11) as generated(number);

create temporary table lobby_test_state (
  session_id uuid not null,
  first_agent_code text,
  started_at timestamptz
);

insert into lobby_test_state (session_id)
select (public.create_game_lobby('10000000-0000-0000-0000-000000000001', 'Host')).id;

update lobby_test_state
set first_agent_code = (public.join_game_lobby(
  session_id,
  '10000000-0000-0000-0000-000000000002',
  'First agent'
)).agent_code;

select is(
  (
    select count(*)::integer
    from public.participants
    where role = 'host' and auth_user_id = '10000000-0000-0000-0000-000000000001'
  ),
  1,
  'creating a lobby registers its host'
);

select is(
  (select agent_code from public.join_game_lobby(
    (select session_id from lobby_test_state),
    '10000000-0000-0000-0000-000000000002',
    'Renamed agent'
  )),
  (select first_agent_code from lobby_test_state),
  'joining again reuses the original agent identity'
);

select public.join_game_lobby(
  (select session_id from lobby_test_state),
  ('10000000-0000-0000-0000-' || lpad(number::text, 12, '0'))::uuid,
  'Agent ' || number
)
from generate_series(3, 10) as generated(number);

select is(
  (
    select count(*)::integer
    from public.participants
    where role = 'agent' and session_id = (select session_id from lobby_test_state)
  ),
  9,
  'a lobby accepts nine agents'
);

select throws_ok(
  $$select public.join_game_lobby(
    (select session_id from lobby_test_state),
    '10000000-0000-0000-0000-000000000011',
    'Tenth agent'
  )$$,
  'P0001',
  'SESSION_FULL',
  'a tenth agent cannot join'
);

select public.start_game_session(
  (select session_id from lobby_test_state),
  '10000000-0000-0000-0000-000000000001',
  array[
    'guitar-stickers',
    'painting-brown-objects',
    'notebook-code',
    'phone-telegram-bio',
    'connect-four-red-counters',
    'red-book-last-page',
    'laptop-pinned-messages',
    'laptop-phone-number',
    'pill-time',
    'washing-machine-maze',
    'exercise-book-question'
  ]::text[],
  2,
  'washing-machine-maze'
);

select is(
  (
    select phase::text
    from public.game_sessions
    where id = (select session_id from lobby_test_state)
  ),
  'started',
  'starting the game freezes the room in started phase'
);

select is(
  (
    select count(*)::integer
    from public.quest_assignments
    where session_id = (select session_id from lobby_test_state)
  ),
  23,
  'starting assigns standard quests twice and the maze to three agents'
);

select is(
  (
    select count(*)::integer
    from public.quest_assignments
    where session_id = (select session_id from lobby_test_state)
      and quest_id = 'washing-machine-maze'
  ),
  3,
  'the shared maze is assigned to the first three agents'
);

select is(
  (
    select bool_and(assignment_count between 2 and 4)
    from (
      select participant.id, count(assignment.quest_id)::integer as assignment_count
      from public.participants as participant
      left join public.quest_assignments as assignment
        on assignment.session_id = participant.session_id
        and assignment.participant_id = participant.id
      where participant.session_id = (select session_id from lobby_test_state)
        and participant.role = 'agent'
      group by participant.id
    ) as participant_counts
  ),
  true,
  'standard assignments are balanced across the nine agents'
);

select is(
  (
    select bool_and(assignment_count = 2)
    from (
      select quest_id, count(*)::integer as assignment_count
      from public.quest_assignments
      where session_id = (select session_id from lobby_test_state)
        and quest_id <> 'washing-machine-maze'
      group by quest_id
    ) as standard_quest_counts
  ),
  true,
  'each standard quest is assigned to two different agents'
);

select is(
  public.brew_session_coffee(
    (select session_id from lobby_test_state),
    100,
    '{}'::jsonb
  ),
  false,
  'coffee remains locked below 100 configured beans'
);

insert into public.quest_completions (session_id, quest_id)
values
  ((select session_id from lobby_test_state), 'guitar-stickers'),
  ((select session_id from lobby_test_state), 'painting-brown-objects'),
  ((select session_id from lobby_test_state), 'notebook-code');

select is(
  public.brew_session_coffee(
    (select session_id from lobby_test_state),
    100,
    '{"guitar-stickers":40,"painting-brown-objects":40,"notebook-code":20}'::jsonb
  ),
  true,
  'coffee can be brewed at 100 beans before every quest is complete'
);

select is(
  (select coffee_brewed_at is not null from public.game_sessions where id = (select session_id from lobby_test_state)),
  true,
  'brewing coffee stores its persisted state'
);

select is(
  public.mark_session_ending_seen((select session_id from lobby_test_state)),
  true,
  'the ending can be marked as seen'
);

select public.set_session_quest_completion(
  (select session_id from lobby_test_state),
  'guitar-stickers',
  false
);

select is(
  (
    select coffee_brewed_at is not null and ending_seen_at is not null
    from public.game_sessions
    where id = (select session_id from lobby_test_state)
  ),
  true,
  'reopening a quest after the ending preserves coffee and ending state'
);

update lobby_test_state
set started_at = (
  select started_at
  from public.game_sessions
  where id = lobby_test_state.session_id
);

select public.start_game_session(
  (select session_id from lobby_test_state),
  '10000000-0000-0000-0000-000000000001',
  array['different', 'shuffle', 'is', 'ignored']::text[],
  2,
  'washing-machine-maze'
);

select is(
  (
    select count(*)::integer
    from public.quest_assignments
    where session_id = (select session_id from lobby_test_state)
  ),
  23,
  'restarting an already-started session keeps its original assignments'
);

select is(
  (
    select started_at
    from public.game_sessions
    where id = (select session_id from lobby_test_state)
  ),
  (select started_at from lobby_test_state),
  'restarting an already-started session preserves its start time'
);

select throws_ok(
  $$select public.join_game_lobby(
    (select session_id from lobby_test_state),
    '10000000-0000-0000-0000-000000000011',
    'Late agent'
  )$$,
  'P0001',
  'SESSION_CLOSED',
  'a new agent cannot join after the game starts'
);

update public.game_sessions
set phase = 'finished', finished_at = now()
where id = (select session_id from lobby_test_state);

select is(
  (select phase::text from public.game_sessions where id = (select session_id from lobby_test_state)),
  'finished',
  'finishing a game stores its terminal phase'
);

select is(
  (select count(*)::integer from public.participants where session_id = (select session_id from lobby_test_state)),
  10,
  'finishing a game preserves its host and agent roster'
);

select throws_ok(
  $$select public.join_game_lobby(
    (select session_id from lobby_test_state),
    '10000000-0000-0000-0000-000000000002',
    'Returning agent'
  )$$,
  'P0001',
  'SESSION_FINISHED',
  'an agent cannot rejoin a finished game'
);

select is(
  (
    select (public.create_game_lobby('10000000-0000-0000-0000-000000000001', 'Host')).id
      <> (select session_id from lobby_test_state)
  ),
  true,
  'the host gets a new room after finishing the previous one'
);

select set_config(
  'test.lobby_session_id',
  (select session_id::text from lobby_test_state),
  true
);

set local role authenticated;

select set_config(
  'request.jwt.claim.sub',
  '10000000-0000-0000-0000-000000000002',
  true
);

select is(
  public.user_can_read_lobby_topic(
    'session:' || current_setting('test.lobby_session_id') || ':public'
  ),
  true,
  'a participant can read their lobby topic'
);

select set_config(
  'request.jwt.claim.sub',
  '10000000-0000-0000-0000-000000000011',
  true
);

select is(
  public.user_can_read_lobby_topic(
    'session:' || current_setting('test.lobby_session_id') || ':public'
  ),
  false,
  'a nonparticipant cannot use their own identity to read another lobby topic'
);

select is(
  to_regprocedure('public.user_can_read_lobby_topic(uuid,text)')::text,
  null,
  'the membership check does not expose a caller-supplied user id'
);

reset role;

select * from finish();
rollback;
