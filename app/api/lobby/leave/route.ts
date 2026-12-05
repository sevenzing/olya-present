import { createAdminSupabaseClient } from '@/src/server/supabase/server';
import { getRequestUser } from '@/src/server/lobby/auth';
import { isUuid, jsonError } from '@/src/server/lobby/http';
import { ru } from '@/src/config/locale';

export async function POST(request: Request) {
  const { user } = await getRequestUser();
  if (!user?.is_anonymous) return jsonError(ru.lobby.guestAuthRequired, 401);

  const body = (await request.json().catch(() => null)) as { sessionId?: unknown } | null;
  if (!body || typeof body.sessionId !== 'string' || !isUuid(body.sessionId)) {
    return jsonError(ru.lobby.malformedLink, 400);
  }

  try {
    const admin = createAdminSupabaseClient();
    const { error } = await admin.rpc('leave_game_lobby', {
      p_session_id: body.sessionId,
      p_user_id: user.id,
    });
    if (error) {
      if (error.message.includes('SESSION_NOT_FOUND')) {
        return jsonError(ru.lobby.roomNotFound, 404);
      }
      if (error.message.includes('SESSION_CLOSED')) return jsonError(ru.lobby.gameStarted, 409);
      throw error;
    }

    return Response.json({ ok: true });
  } catch {
    return jsonError(ru.lobby.updateRoomError, 503);
  }
}
