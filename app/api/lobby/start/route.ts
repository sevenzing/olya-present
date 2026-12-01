import { randomInt } from 'node:crypto';
import { createAdminSupabaseClient } from '@/src/server/supabase/server';
import { getRequestUser, isConfiguredHost } from '@/src/server/lobby/auth';
import { isUuid, jsonError } from '@/src/server/lobby/http';
import {
  HELPERS_PER_STANDARD_QUEST,
  MAZE_QUEST_ID,
  shuffleQuestIds,
} from '@/src/game/quest-assignment';
import { ru } from '@/src/config/locale';

export async function POST(request: Request) {
  try {
    const { user } = await getRequestUser();
    if (!user || !isConfiguredHost(user.email)) {
      return jsonError(ru.lobby.hostSignInRequired, 401);
    }

    let sessionId = '';
    try {
      const body = (await request.json()) as { sessionId?: unknown };
      if (typeof body.sessionId === 'string') sessionId = body.sessionId;
    } catch {
      return jsonError(ru.lobby.startError, 400);
    }

    if (!isUuid(sessionId)) return jsonError(ru.lobby.roomNotFound, 404);

    const admin = createAdminSupabaseClient();
    const { data: session, error } = await admin.rpc('start_game_session', {
      p_session_id: sessionId,
      p_host_user_id: user.id,
      p_quest_ids: shuffleQuestIds(randomInt(0, 0x1_0000_0000)),
      p_helpers_per_standard_quest: HELPERS_PER_STANDARD_QUEST,
      p_shared_quest_id: MAZE_QUEST_ID,
    });

    if (error?.message.includes('NO_AGENTS')) return jsonError(ru.lobby.needOneHelper, 409);
    if (error?.message.includes('SESSION_NOT_FOUND')) return jsonError(ru.lobby.roomNotFound, 404);
    if (error?.message.includes('SESSION_FINISHED')) {
      return jsonError(ru.lobby.finishedJoinError, 409);
    }
    if (error || !session) return jsonError(ru.lobby.startError, 500);
    return Response.json({ session });
  } catch {
    return jsonError(ru.lobby.sessionSetupError, 503);
  }
}
