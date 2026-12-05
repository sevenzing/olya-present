import { createAdminSupabaseClient } from '@/src/server/supabase/server';
import { getRequestUser } from '@/src/server/lobby/auth';
import { isUuid, jsonError } from '@/src/server/lobby/http';
import {
  countBeansForQuests,
  getTotalBeanReward,
  normalizeQuestCode,
  serverQuests,
} from '@/src/server/quests/catalog';
import { MAZE_QUEST_ID } from '@/src/game/quest-assignment';
import { getHelperMaze, getMazeZones, mazeFinish, mazeStart } from '@/src/server/maze/rules';
import { ru } from '@/src/config/locale';
import { isTestModeAvailable } from '@/src/server/lobby/test-mode';
import { getToasterPuzzleConfig } from '@/src/server/quests/toaster-puzzle';

async function findAgentParticipant(
  admin: ReturnType<typeof createAdminSupabaseClient>,
  sessionId: string,
  authUserId: string | undefined,
  requestedParticipantId: string | null,
) {
  if (requestedParticipantId && isTestModeAvailable()) {
    const [{ data: session }, { data: participant }] = await Promise.all([
      admin.from('game_sessions').select('is_test').eq('id', sessionId).maybeSingle(),
      admin
        .from('participants')
        .select('id, role')
        .eq('id', requestedParticipantId)
        .eq('session_id', sessionId)
        .maybeSingle(),
    ]);
    return session?.is_test && participant?.role === 'agent' ? participant : null;
  }

  if (!authUserId) return null;
  const { data: participant } = await admin
    .from('participants')
    .select('id, role')
    .eq('session_id', sessionId)
    .eq('auth_user_id', authUserId)
    .maybeSingle();
  return participant?.role === 'agent' ? participant : null;
}

export async function GET(_request: Request, context: { params: Promise<{ sessionId: string }> }) {
  try {
    const { sessionId } = await context.params;
    if (!isUuid(sessionId)) return jsonError(ru.lobby.roomNotFound, 404);

    const admin = createAdminSupabaseClient();
    const { user } = await getRequestUser();
    const requestedParticipantId = new URL(_request.url).searchParams.get('participantId');
    const participant = await findAgentParticipant(
      admin,
      sessionId,
      user?.is_anonymous ? user.id : undefined,
      requestedParticipantId,
    );
    if (!participant || participant.role !== 'agent') return jsonError(ru.lobby.noRoomAccess, 403);

    const [{ data: assignments }, { data: completions }, { data: searchLock }, { data: session }] =
      await Promise.all([
        admin
          .from('quest_assignments')
          .select('quest_id')
          .eq('session_id', sessionId)
          .eq('participant_id', participant.id),
        admin.from('quest_completions').select('quest_id').eq('session_id', sessionId),
        admin
          .from('helper_search_locks')
          .select('locked_until')
          .eq('session_id', sessionId)
          .eq('participant_id', participant.id)
          .maybeSingle(),
        admin.from('game_sessions').select('started_at').eq('id', sessionId).maybeSingle(),
      ]);
    if (!assignments || !completions) return jsonError(ru.lobby.updateRoomError, 500);

    const assignedIds = new Set(assignments.map((assignment) => assignment.quest_id));
    const completedQuestIds = completions
      .map((completion) => completion.quest_id)
      .filter((questId) => assignedIds.has(questId));
    let mazePosition: { x: number; y: number } | undefined;
    if (assignedIds.has(MAZE_QUEST_ID) && session?.started_at) {
      const [{ data: progress }, { data: mazeCompletion }] = await Promise.all([
        admin
          .from('maze_progress')
          .select('x, y')
          .eq('session_id', sessionId)
          .eq('run_started_at', session.started_at)
          .maybeSingle(),
        admin
          .from('quest_completions')
          .select('quest_id')
          .eq('session_id', sessionId)
          .eq('quest_id', MAZE_QUEST_ID)
          .maybeSingle(),
      ]);
      mazePosition = mazeCompletion
        ? mazeFinish
        : progress
          ? { x: progress.x, y: progress.y }
          : mazeStart;
    }

    return Response.json({
      completedQuestIds,
      beanCount: countBeansForQuests(completions.map((completion) => completion.quest_id)),
      beanTotal: getTotalBeanReward(),
      searchLockSeconds: searchLock
        ? Math.max(0, Math.ceil((Date.parse(searchLock.locked_until) - Date.now()) / 1000))
        : 0,
      mazePosition,
    });
  } catch {
    return jsonError(ru.lobby.updateRoomError, 503);
  }
}

export async function POST(request: Request, context: { params: Promise<{ sessionId: string }> }) {
  try {
    const { sessionId } = await context.params;
    if (!isUuid(sessionId)) return jsonError(ru.lobby.roomNotFound, 404);

    let code = '';
    let requestedParticipantId: string | null = null;
    try {
      const body = (await request.json()) as { code?: unknown; participantId?: unknown };
      if (typeof body.code === 'string') code = normalizeQuestCode(body.code);
      if (typeof body.participantId === 'string') requestedParticipantId = body.participantId;
    } catch {
      return jsonError(ru.gameplay.invalidCode, 400);
    }

    const admin = createAdminSupabaseClient();
    const [{ user }, { data: session }] = await Promise.all([
      getRequestUser(),
      admin.from('game_sessions').select('phase, is_test').eq('id', sessionId).maybeSingle(),
    ]);
    const participant = await findAgentParticipant(
      admin,
      sessionId,
      user?.is_anonymous ? user.id : undefined,
      requestedParticipantId,
    );
    if (!participant) return jsonError(ru.lobby.noRoomAccess, 403);
    if (session?.phase !== 'started') return jsonError(ru.lobby.gameStarted, 409);

    const { data: lock } = await admin
      .from('helper_search_locks')
      .select('locked_until')
      .eq('session_id', sessionId)
      .eq('participant_id', participant.id)
      .maybeSingle();
    const lockedSeconds = lock ? Math.ceil((Date.parse(lock.locked_until) - Date.now()) / 1000) : 0;
    if (lockedSeconds > 0) return Response.json({ status: 'locked', seconds: lockedSeconds });

    const quest = serverQuests.find((item) => normalizeQuestCode(item.showCode) === code);
    if (!quest) return Response.json({ status: 'unknown' });

    const { data: assignment } = await admin
      .from('quest_assignments')
      .select('quest_id')
      .eq('session_id', sessionId)
      .eq('participant_id', participant.id)
      .eq('quest_id', quest.id)
      .maybeSingle();
    if (!assignment) {
      const lockedUntil = new Date(Date.now() + 60_000).toISOString();
      const { error } = await admin.from('helper_search_locks').upsert({
        session_id: sessionId,
        participant_id: participant.id,
        locked_until: lockedUntil,
      });
      if (error) return jsonError(ru.gameplay.actionError, 500);
      return Response.json({ status: 'locked', reason: 'foreign-code', seconds: 60 });
    }

    const { data: completion, error: completionError } = await admin
      .from('quest_completions')
      .select('quest_id')
      .eq('session_id', sessionId)
      .eq('quest_id', quest.id)
      .maybeSingle();
    if (completionError) return jsonError(ru.gameplay.actionError, 500);

    let maze: ReturnType<typeof getHelperMaze> | undefined;
    let mazePosition: { x: number; y: number } | undefined;
    if (quest.id === MAZE_QUEST_ID) {
      const { data: agents, error } = await admin
        .from('participants')
        .select('id')
        .eq('session_id', sessionId)
        .eq('role', 'agent')
        .order('join_order')
        .order('id');
      if (error || !agents) return jsonError(ru.gameplay.actionError, 500);

      const index = agents.findIndex((agent) => agent.id === participant.id);
      const zones = getMazeZones(index, agents.length);
      if (zones.length === 0) return jsonError(ru.lobby.noRoomAccess, 403);
      maze = getHelperMaze(zones);
      const { data: sessionState } = await admin
        .from('game_sessions')
        .select('started_at')
        .eq('id', sessionId)
        .maybeSingle();
      if (sessionState?.started_at) {
        const [{ data: progress }, { data: mazeCompletion }] = await Promise.all([
          admin
            .from('maze_progress')
            .select('x, y')
            .eq('session_id', sessionId)
            .eq('run_started_at', sessionState.started_at)
            .maybeSingle(),
          admin
            .from('quest_completions')
            .select('quest_id')
            .eq('session_id', sessionId)
            .eq('quest_id', MAZE_QUEST_ID)
            .maybeSingle(),
        ]);
        mazePosition = mazeCompletion
          ? mazeFinish
          : progress
            ? { x: progress.x, y: progress.y }
            : mazeStart;
      }
    }

    return Response.json({
      status: 'opened',
      questId: quest.id,
      title: quest.title,
      instruction: quest.instruction,
      completed: Boolean(completion),
      maze,
      mazePosition,
      ...(quest.id === 'toaster-time-machine'
        ? { toasterMapping: getToasterPuzzleConfig().helperMapping }
        : {}),
    });
  } catch {
    return jsonError(ru.lobby.updateRoomError, 503);
  }
}
