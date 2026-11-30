import { createAdminSupabaseClient } from '@/src/server/supabase/server';
import { getRequestUser, isConfiguredHost } from '@/src/server/lobby/auth';
import { isUuid, jsonError } from '@/src/server/lobby/http';

export async function GET(_request: Request, context: { params: Promise<{ sessionId: string }> }) {
  try {
    const { user } = await getRequestUser();
    if (!user) return jsonError('Войдите в игру.', 401);

    const { sessionId } = await context.params;
    if (!isUuid(sessionId)) return jsonError('Лобби не найдено.', 404);

    const admin = createAdminSupabaseClient();
    const { data: session, error: sessionError } = await admin
      .from('game_sessions')
      .select('id, host_user_id, phase, created_at, started_at')
      .eq('id', sessionId)
      .maybeSingle();

    if (sessionError) return jsonError('Не удалось обновить лобби.', 500);
    if (!session) return jsonError('Лобби не найдено.', 404);

    const isHost = session.host_user_id === user.id && isConfiguredHost(user.email);
    const { data: membership, error: membershipError } = await admin
      .from('participants')
      .select('id, auth_user_id, role, display_name, agent_code, join_order')
      .eq('session_id', sessionId)
      .eq('auth_user_id', user.id)
      .maybeSingle();

    if (membershipError) return jsonError('Не удалось проверить доступ к лобби.', 500);
    if (!isHost && !membership) return jsonError('У вас нет доступа к этому лобби.', 403);

    const { data: guests, error: guestsError } = await admin
      .from('participants')
      .select('id, display_name, agent_code, join_order')
      .eq('session_id', sessionId)
      .eq('role', 'agent')
      .order('join_order', { ascending: true });

    if (guestsError) return jsonError('Не удалось загрузить список гостей.', 500);

    return Response.json({
      session: {
        id: session.id,
        phase: session.phase,
        created_at: session.created_at,
        started_at: session.started_at,
      },
      participant: membership,
      guests,
    });
  } catch {
    return jsonError('Подключение к Supabase не настроено.', 503);
  }
}
