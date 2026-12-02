import { createAdminSupabaseClient } from '@/src/server/supabase/server';
import { getRequestUser, isConfiguredHost } from '@/src/server/lobby/auth';
import { isUuid, jsonError } from '@/src/server/lobby/http';
import { isTestModeAvailable } from '@/src/server/lobby/test-mode';
import { ru } from '@/src/config/locale';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { sessionId?: unknown; introComplete?: unknown };
    if (typeof body.sessionId !== 'string' || !isUuid(body.sessionId)) {
      return jsonError(ru.lobby.roomNotFound, 404);
    }
    if (typeof body.introComplete !== 'boolean') {
      return jsonError(ru.lobby.updateRoomError, 400);
    }

    const admin = createAdminSupabaseClient();
    const { data: session, error } = await admin
      .from('game_sessions')
      .select('host_user_id, phase, is_test')
      .eq('id', body.sessionId)
      .maybeSingle();

    if (error) return jsonError(ru.lobby.updateRoomError, 500);
    if (!session || session.phase !== 'started') return jsonError(ru.lobby.roomNotFound, 404);

    if (!(session.is_test && isTestModeAvailable())) {
      const { user } = await getRequestUser();
      if (!user || !isConfiguredHost(user.email)) {
        return jsonError(ru.lobby.hostSignInRequired, 401);
      }
      if (session.host_user_id !== user.id) return jsonError(ru.lobby.roomNotFound, 404);
    }

    const { error: updateError } = await admin
      .from('game_sessions')
      .update({ intro_complete: body.introComplete })
      .eq('id', body.sessionId);

    if (updateError) return jsonError(ru.lobby.updateRoomError, 500);
    return Response.json({ introComplete: body.introComplete });
  } catch {
    return jsonError(ru.lobby.sessionSetupError, 503);
  }
}
