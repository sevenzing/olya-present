import { createAdminSupabaseClient } from '@/src/server/supabase/server';
import { getRequestUser } from '@/src/server/lobby/auth';
import { isUuid, jsonError } from '@/src/server/lobby/http';
import { isTestModeAvailable } from '@/src/server/lobby/test-mode';
import { ru } from '@/src/config/locale';

export async function POST(
  _request: Request,
  context: { params: Promise<{ sessionId: string; commandId: string }> },
) {
  const { sessionId, commandId } = await context.params;
  if (!isUuid(sessionId) || !/^\d+$/.test(commandId) || !Number.isSafeInteger(Number(commandId))) {
    return jsonError(ru.lobby.roomNotFound, 404);
  }

  try {
    const admin = createAdminSupabaseClient();
    const [{ data: session }, { user }] = await Promise.all([
      admin.from('game_sessions').select('host_user_id, is_test').eq('id', sessionId).maybeSingle(),
      getRequestUser(),
    ]);
    if (!session) return jsonError(ru.lobby.roomNotFound, 404);
    if (!(session.is_test && isTestModeAvailable())) {
      if (!user || session.host_user_id !== user.id) return jsonError(ru.lobby.noRoomAccess, 403);
    }

    const { error } = await admin
      .from('session_tv_commands')
      .update({ acknowledged_at: new Date().toISOString() })
      .eq('session_id', sessionId)
      .eq('id', Number(commandId))
      .is('acknowledged_at', null);
    if (error) throw error;

    return Response.json({ ok: true });
  } catch {
    return jsonError(ru.gameplay.actionError, 503);
  }
}
