import { createAdminSupabaseClient } from '@/src/server/supabase/server';
import { getRequestUser, isConfiguredHost } from '@/src/server/lobby/auth';
import { isUuid, jsonError } from '@/src/server/lobby/http';
import { isTestModeAvailable } from '@/src/server/lobby/test-mode';
import { countBeansForQuests, getTotalBeanReward, serverQuests } from '@/src/server/quests/catalog';
import {
  getCorrectToasterConnections,
  getToasterPuzzleConfig,
  isCorrectToasterSolution,
  validateToasterConnections,
} from '@/src/server/quests/toaster-puzzle';
import { ru } from '@/src/config/locale';

type Context = { params: Promise<{ sessionId: string }> };
const toasterQuestId = 'toaster-time-machine';
type AdminClient = ReturnType<typeof createAdminSupabaseClient>;

async function authorizeGame(context: Context) {
  const { sessionId } = await context.params;
  if (!isUuid(sessionId)) return jsonError(ru.lobby.roomNotFound, 404);

  const admin = createAdminSupabaseClient();
  const { data: session, error } = await admin
    .from('game_sessions')
    .select('phase, is_test, host_user_id')
    .eq('id', sessionId)
    .maybeSingle();
  if (error) throw error;
  if (session?.phase !== 'started') return jsonError(ru.lobby.noRoomAccess, 403);

  if (!(session.is_test && isTestModeAvailable())) {
    const { user } = await getRequestUser();
    if (!user || !isConfiguredHost(user.email)) {
      return jsonError(ru.lobby.hostSignInRequired, 401);
    }
    if (session.host_user_id !== user.id) return jsonError(ru.lobby.noRoomAccess, 403);
  }

  return { admin, sessionId };
}

async function readConnections(admin: AdminClient, sessionId: string) {
  const { data, error } = await admin
    .from('toaster_puzzle_progress')
    .select('connections')
    .eq('session_id', sessionId)
    .maybeSingle();
  if (error) throw error;

  const config = getToasterPuzzleConfig();
  return validateToasterConnections(data?.connections, config, false) ?? {};
}

async function writeConnections(
  admin: AdminClient,
  sessionId: string,
  connections: Record<number, string>,
) {
  const { error } = await admin.from('toaster_puzzle_progress').upsert({
    session_id: sessionId,
    connections,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
}

async function isQuestCompleted(admin: AdminClient, sessionId: string) {
  const { data, error } = await admin
    .from('quest_completions')
    .select('quest_id')
    .eq('session_id', sessionId)
    .eq('quest_id', toasterQuestId)
    .maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

async function readAnswerLockSeconds(admin: AdminClient, sessionId: string) {
  const { data, error } = await admin
    .from('quest_answer_locks')
    .select('locked_until')
    .eq('session_id', sessionId)
    .eq('quest_id', toasterQuestId)
    .maybeSingle();
  if (error) throw error;
  return data ? Math.max(0, Math.ceil((Date.parse(data.locked_until) - Date.now()) / 1000)) : 0;
}

export async function GET(_request: Request, context: Context) {
  try {
    const access = await authorizeGame(context);
    if (access instanceof Response) return access;

    const config = getToasterPuzzleConfig();
    const [connections, completed, lockSeconds] = await Promise.all([
      readConnections(access.admin, access.sessionId),
      isQuestCompleted(access.admin, access.sessionId),
      readAnswerLockSeconds(access.admin, access.sessionId),
    ]);

    return Response.json({
      photos: config.photos,
      terminals: config.terminals,
      connections,
      completed,
      lockSeconds,
    });
  } catch {
    return jsonError(ru.lobby.updateRoomError, 503);
  }
}

export async function POST(request: Request, context: Context) {
  try {
    const body = (await request.json().catch(() => null)) as {
      action?: unknown;
      connections?: unknown;
    } | null;
    if (body?.action !== 'save' && body?.action !== 'check') {
      return jsonError(ru.gameplay.actionError, 400);
    }

    const access = await authorizeGame(context);
    if (access instanceof Response) return access;

    const quest = serverQuests.find((item) => item.id === toasterQuestId);
    if (!quest) return jsonError(ru.gameplay.actionError, 500);

    const config = getToasterPuzzleConfig();
    const connections = validateToasterConnections(
      body.connections,
      config,
      body.action === 'check',
    );
    if (!connections) return jsonError(ru.gameplay.actionError, 400);

    const [completed, lockSeconds] = await Promise.all([
      isQuestCompleted(access.admin, access.sessionId),
      readAnswerLockSeconds(access.admin, access.sessionId),
    ]);
    if (completed) return Response.json({ status: 'completed', newlyCompleted: false });
    if (lockSeconds > 0) return Response.json({ status: 'locked', seconds: lockSeconds });

    if (body.action === 'save') {
      await writeConnections(access.admin, access.sessionId, connections);
      return Response.json({ status: 'saved', connections });
    }

    const isCorrect = isCorrectToasterSolution(connections, config);
    const { data, error } = await access.admin.rpc('submit_quest_answer', {
      p_session_id: access.sessionId,
      p_quest_id: quest.id,
      p_is_correct: isCorrect,
    });
    if (error || !data?.[0]) return jsonError(ru.gameplay.actionError, 500);

    const result = data[0];
    const nextLockSeconds = result.locked_until
      ? Math.max(0, Math.ceil((Date.parse(result.locked_until) - Date.now()) / 1000))
      : 0;
    if (result.locked) return Response.json({ status: 'locked', seconds: nextLockSeconds });

    const persistedConnections = isCorrect
      ? connections
      : getCorrectToasterConnections(connections, config);
    await writeConnections(access.admin, access.sessionId, persistedConnections);

    if (!result.completed) {
      return Response.json({
        status: 'incorrect',
        connections: persistedConnections,
        seconds: nextLockSeconds,
      });
    }

    const { data: completions, error: completionError } = await access.admin
      .from('quest_completions')
      .select('quest_id')
      .eq('session_id', access.sessionId);
    if (completionError) return jsonError(ru.gameplay.actionError, 500);

    return Response.json({
      status: 'completed',
      newlyCompleted: true,
      beanCount: countBeansForQuests(completions.map((completion) => completion.quest_id)),
      beanTotal: getTotalBeanReward(),
      reward: quest.reward,
      connections: persistedConnections,
    });
  } catch {
    return jsonError(ru.lobby.updateRoomError, 503);
  }
}
