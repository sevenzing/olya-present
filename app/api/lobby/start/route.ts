import { createAdminSupabaseClient } from '@/src/server/supabase/server';
import { getRequestUser, isConfiguredHost } from '@/src/server/lobby/auth';
import { isUuid, jsonError } from '@/src/server/lobby/http';

export async function POST(request: Request) {
  try {
    const { user } = await getRequestUser();
    if (!user || !isConfiguredHost(user.email)) {
      return jsonError('Войдите в аккаунт ведущего.', 401);
    }

    let sessionId = '';
    try {
      const body = (await request.json()) as { sessionId?: unknown };
      if (typeof body.sessionId === 'string') sessionId = body.sessionId;
    } catch {
      return jsonError('Не удалось начать игру.', 400);
    }

    if (!isUuid(sessionId)) return jsonError('Лобби не найдено.', 404);

    const admin = createAdminSupabaseClient();
    const { data: session, error } = await admin
      .from('game_sessions')
      .update({ phase: 'started', started_at: new Date().toISOString() })
      .eq('id', sessionId)
      .eq('host_user_id', user.id)
      .select('id, phase, created_at, started_at')
      .maybeSingle();

    if (error) return jsonError('Не удалось начать игру.', 500);
    if (!session) return jsonError('Лобби не найдено.', 404);
    return Response.json({ session });
  } catch {
    return jsonError('Подключение к Supabase не настроено.', 503);
  }
}
