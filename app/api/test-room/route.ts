import { randomInt, randomUUID } from 'node:crypto';
import { createAdminSupabaseClient } from '@/src/server/supabase/server';
import { addHelperIdentities } from '@/src/server/lobby/helpers';
import { isTestModeAvailable } from '@/src/server/lobby/test-mode';
import { HELPERS_PER_STANDARD_QUEST, MAZE_QUEST_ID, QUEST_IDS } from '@/src/game/quest-assignment';
import { getParticipantQuestAssignments } from '@/src/server/lobby/quest-assignments';
import { ru } from '@/src/config/locale';

const accountsPerPage = 100;

async function findTestUsers(admin: ReturnType<typeof createAdminSupabaseClient>, roles: string[]) {
  const users = new Map<string, string>();

  for (let page = 1; ; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: accountsPerPage });
    if (error) throw error;

    for (const user of data.users) {
      const role = user.user_metadata?.olya_test_role;
      if (typeof role === 'string' && roles.includes(role)) users.set(role, user.id);
    }

    if (data.users.length < accountsPerPage || roles.every((role) => users.has(role))) break;
  }

  return users;
}

async function ensureTestUsers(
  admin: ReturnType<typeof createAdminSupabaseClient>,
  roles: string[],
) {
  const users = await findTestUsers(admin, roles);

  for (const role of roles) {
    if (users.has(role)) continue;
    const { data, error } = await admin.auth.admin.createUser({
      email: `olya-test-${role}-${randomUUID()}@example.invalid`,
      password: randomUUID(),
      email_confirm: true,
      user_metadata: { olya_test_role: role },
    });
    if (error || !data.user) throw error ?? new Error('Could not create a test account.');
    users.set(role, data.user.id);
  }

  return users;
}

async function readTestRoom(admin: ReturnType<typeof createAdminSupabaseClient>) {
  const { data: session, error } = await admin
    .from('game_sessions')
    .select('*')
    .eq('is_test', true)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!session) return null;

  const [{ data: participants, error: participantError }, assignments] = await Promise.all([
    admin
      .from('participants')
      .select('id, display_name, agent_code, join_order')
      .eq('session_id', session.id)
      .eq('role', 'agent')
      .order('join_order'),
    admin.from('quest_assignments').select('participant_id, quest_id').eq('session_id', session.id),
  ]);
  if (participantError || !participants) throw participantError;
  if (assignments.error || !assignments.data) throw assignments.error;

  const guests = await addHelperIdentities(admin, participants);
  const assignmentsByParticipant = Object.fromEntries(
    guests.map((guest) => [
      guest.id,
      assignments.data
        .filter((assignment) => assignment.participant_id === guest.id)
        .map((assignment) => assignment.quest_id),
    ]),
  );

  return { session, guests, assignmentsByParticipant };
}

export async function GET() {
  if (!isTestModeAvailable()) return new Response(null, { status: 404 });

  try {
    const admin = createAdminSupabaseClient();
    return Response.json({ testRoom: await readTestRoom(admin) });
  } catch {
    return Response.json({ error: ru.testRoom.loadError }, { status: 503 });
  }
}

export async function POST(request: Request) {
  if (!isTestModeAvailable()) return new Response(null, { status: 404 });

  let helperCount = 3;
  try {
    const body = (await request.json()) as { helperCount?: unknown };
    if (typeof body.helperCount === 'number') helperCount = body.helperCount;
  } catch {
    return Response.json({ error: ru.testRoom.setupError }, { status: 400 });
  }
  if (!Number.isInteger(helperCount) || helperCount < 1 || helperCount > 9) {
    return Response.json({ error: ru.testRoom.helperCountError }, { status: 400 });
  }

  try {
    const admin = createAdminSupabaseClient();
    const testRoles = [
      'host',
      ...Array.from({ length: helperCount }, (_, index) => `helper-${index + 1}`),
    ];
    const testUsers = await ensureTestUsers(admin, testRoles);
    const hostUserId = testUsers.get('host');
    if (!hostUserId) throw new Error('Test host user is missing.');

    const existingRoom = await readTestRoom(admin);
    let session = existingRoom?.session;
    if (session) {
      const { error: resetError } = await admin
        .from('game_sessions')
        .update({
          phase: 'lobby',
          started_at: null,
          finished_at: null,
          coffee_brewed_at: null,
          ending_seen_at: null,
          bean_threshold_dialogue_seen_at: null,
          all_quests_dialogue_seen_at: null,
          intro_complete: false,
        })
        .eq('id', session.id);
      if (resetError) throw resetError;

      const cleanupSteps = await Promise.all([
        admin.from('quest_assignments').delete().eq('session_id', session.id),
        admin.from('quest_completions').delete().eq('session_id', session.id),
        admin.from('quest_answer_locks').delete().eq('session_id', session.id),
        admin.from('helper_search_locks').delete().eq('session_id', session.id),
        admin.from('session_tv_commands').delete().eq('session_id', session.id),
        admin.from('participants').delete().eq('session_id', session.id).eq('role', 'agent'),
        admin.from('maze_progress').delete().eq('session_id', session.id),
        admin.from('toaster_puzzle_progress').delete().eq('session_id', session.id),
      ]);
      const cleanupError = cleanupSteps.find((step) => step.error)?.error;
      if (cleanupError) throw cleanupError;
    } else {
      const { data, error } = await admin
        .from('game_sessions')
        .insert({ host_user_id: hostUserId, phase: 'lobby', is_test: true })
        .select('*')
        .single();
      if (error || !data) throw error ?? new Error('Could not create a test room.');
      session = data;
      const { error: hostError } = await admin.from('participants').insert({
        session_id: session.id,
        auth_user_id: hostUserId,
        role: 'host',
        display_name: 'Тестовая Оля',
      });
      if (hostError) throw hostError;
    }

    const [{ data: helperCodes, error: codesError }] = await Promise.all([
      admin
        .from('agent_code_pool')
        .select('code, sort_order')
        .order('sort_order', { ascending: true })
        .limit(helperCount),
    ]);
    if (codesError || !helperCodes)
      throw codesError ?? new Error('Could not load helper identities.');

    const helperParticipants = helperCodes.map((identity, index) => ({
      session_id: session!.id,
      auth_user_id: testUsers.get(`helper-${index + 1}`)!,
      role: 'agent' as const,
      display_name: `Помощник ${index + 1}`,
      agent_code: identity.code,
      join_order: index + 1,
    }));
    const { error: helpersError } = await admin.from('participants').insert(helperParticipants);
    if (helpersError) throw helpersError;

    const { data: startedSession, error: startError } = await admin.rpc('start_game_session', {
      p_session_id: session.id,
      p_host_user_id: hostUserId,
      p_quest_ids: [...QUEST_IDS],
      p_helpers_per_standard_quest: HELPERS_PER_STANDARD_QUEST,
      p_shared_quest_id: MAZE_QUEST_ID,
    });
    if (startError || !startedSession)
      throw startError ?? new Error('Could not start the test room.');

    const result = await readTestRoom(admin);
    if (!result) throw new Error('Could not read the started test room.');
    return Response.json({ testRoom: result });
  } catch {
    return Response.json({ error: ru.testRoom.setupError }, { status: 503 });
  }
}
