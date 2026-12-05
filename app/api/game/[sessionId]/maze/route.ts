import { createAdminSupabaseClient } from '@/src/server/supabase/server';
import { getRequestUser } from '@/src/server/lobby/auth';
import { isUuid, jsonError } from '@/src/server/lobby/http';
import { isTestModeAvailable } from '@/src/server/lobby/test-mode';
import { MAZE_QUEST_ID } from '@/src/game/quest-assignment';
import {
  isMazeDirection,
  mazeFinish,
  mazeSize,
  mazeStart,
  stepInMaze,
} from '@/src/server/maze/rules';
import { ru } from '@/src/config/locale';

type Context = { params: Promise<{ sessionId: string }> };
type AdminClient = ReturnType<typeof createAdminSupabaseClient>;

async function authorizeMaze(context: Context) {
  const { sessionId } = await context.params;
  if (!isUuid(sessionId)) return jsonError(ru.lobby.roomNotFound, 404);

  const admin = createAdminSupabaseClient();
  const { data: session, error } = await admin
    .from('game_sessions')
    .select('phase, started_at, is_test, host_user_id')
    .eq('id', sessionId)
    .maybeSingle();

  if (error) throw error;
  if (session?.phase !== 'started' || !session.started_at) {
    return jsonError(ru.lobby.noRoomAccess, 403);
  }
  if (!(session.is_test && isTestModeAvailable())) {
    const { user } = await getRequestUser();
    if (!user) return jsonError(ru.lobby.guestAuthRequired, 401);
    if (session.host_user_id !== user.id) return jsonError(ru.lobby.noRoomAccess, 403);
  }

  return { admin, sessionId, startedAt: session.started_at };
}

async function readMaze(admin: AdminClient, sessionId: string, startedAt: string) {
  const [progress, completion] = await Promise.all([
    admin
      .from('maze_progress')
      .select('x, y, revision')
      .eq('session_id', sessionId)
      .eq('run_started_at', startedAt)
      .maybeSingle(),
    admin
      .from('quest_completions')
      .select('quest_id')
      .eq('session_id', sessionId)
      .eq('quest_id', MAZE_QUEST_ID)
      .maybeSingle(),
  ]);
  if (progress.error || completion.error) throw progress.error ?? completion.error;

  return {
    size: mazeSize,
    position: completion.data
      ? mazeFinish
      : progress.data
        ? { x: progress.data.x, y: progress.data.y }
        : mazeStart,
    finish: mazeFinish,
    revision: progress.data?.revision ?? 0,
    completed: Boolean(completion.data),
  };
}

export async function GET(_request: Request, context: Context) {
  try {
    const access = await authorizeMaze(context);
    if (access instanceof Response) return access;

    return Response.json(await readMaze(access.admin, access.sessionId, access.startedAt));
  } catch {
    return jsonError(ru.lobby.updateRoomError, 503);
  }
}

export async function POST(request: Request, context: Context) {
  try {
    const body = (await request.json().catch(() => null)) as {
      action?: unknown;
      direction?: unknown;
      revision?: unknown;
    } | null;
    if (
      (body?.action !== 'restart' && !isMazeDirection(body?.direction)) ||
      typeof body.revision !== 'number' ||
      !Number.isSafeInteger(body.revision) ||
      body.revision < 0
    ) {
      return jsonError(ru.gameplay.actionError, 400);
    }

    const access = await authorizeMaze(context);
    if (access instanceof Response) return access;

    const { admin, sessionId, startedAt } = access;
    const current = await readMaze(admin, sessionId, startedAt);
    if (current.completed) {
      return Response.json({ ...current, outcome: 'completed', newlyCompleted: false });
    }
    if (body.revision !== current.revision) {
      return Response.json({ ...current, outcome: 'stale', newlyCompleted: false });
    }

    const restarted = body.action === 'restart';
    const { outcome, position } = restarted
      ? { outcome: 'restarted' as const, position: mazeStart }
      : stepInMaze(current.position, body.direction as Parameters<typeof stepInMaze>[1]);
    const completed = outcome === 'completed';
    const { data: applied, error } = await admin.rpc('apply_maze_move', {
      p_session_id: sessionId,
      p_run_started_at: startedAt,
      p_expected_revision: current.revision,
      p_x: position.x,
      p_y: position.y,
      p_finished: completed,
    });
    if (error) throw error;
    if (!applied) {
      const latest = await readMaze(admin, sessionId, startedAt);
      return Response.json({ ...latest, outcome: 'stale', newlyCompleted: false });
    }

    return Response.json({
      ...current,
      position,
      revision: current.revision + 1,
      completed,
      outcome,
      newlyCompleted: completed,
      ...(outcome === 'collision'
        ? { collision: { from: current.position, direction: body.direction } }
        : {}),
    });
  } catch {
    return jsonError(ru.lobby.updateRoomError, 503);
  }
}
