import { createAdminSupabaseClient } from '@/src/server/supabase/server';
import { getRequestUser, isConfiguredHost } from '@/src/server/lobby/auth';
import { isUuid, jsonError } from '@/src/server/lobby/http';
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
      return jsonError(ru.lobby.endGameError, 400);
    }

    if (!isUuid(sessionId)) return jsonError(ru.lobby.roomNotFound, 404);

    const admin = createAdminSupabaseClient();
    const { data: session, error } = await admin
      .from('game_sessions')
      .update({ phase: 'finished', finished_at: new Date().toISOString() })
      .eq('id', sessionId)
      .eq('host_user_id', user.id)
      .eq('phase', 'started')
      .select('id, phase, created_at, started_at, finished_at')
      .maybeSingle();

    if (error) return jsonError(ru.lobby.endGameError, 500);
    if (session) return Response.json({ session });

    const { data: current, error: lookupError } = await admin
      .from('game_sessions')
      .select('id, phase, created_at, started_at, finished_at')
      .eq('id', sessionId)
      .eq('host_user_id', user.id)
      .maybeSingle();

    if (lookupError) return jsonError(ru.lobby.endGameError, 500);
    if (!current) return jsonError(ru.lobby.roomNotFound, 404);
    if (current.phase === 'finished') return Response.json({ session: current });
    return jsonError(ru.lobby.endGameError, 409);
  } catch {
    return jsonError(ru.lobby.sessionSetupError, 503);
  }
}
