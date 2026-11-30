import { createAdminSupabaseClient } from '@/src/server/supabase/server';
import { getRequestUser } from '@/src/server/lobby/auth';
import { isUuid, jsonError } from '@/src/server/lobby/http';

type JoinBody = {
  sessionId?: unknown;
  displayName?: unknown;
};

function joinError(error: { message: string }) {
  if (error.message.includes('SESSION_NOT_FOUND')) return jsonError('Лобби не найдено.', 404);
  if (error.message.includes('SESSION_CLOSED'))
    return jsonError('Игра уже началась. Вход закрыт.', 409);
  if (error.message.includes('SESSION_FULL') || error.message.includes('AGENT_CODES_EXHAUSTED')) {
    return jsonError('В лобби уже есть 9 гостей.', 409);
  }
  return jsonError('Не удалось войти в лобби.', 500);
}

export async function POST(request: Request) {
  try {
    const { user } = await getRequestUser();
    if (!user?.is_anonymous)
      return jsonError('Для входа гостя нужна временная учётная запись.', 401);

    let body: JoinBody;
    try {
      body = (await request.json()) as JoinBody;
    } catch {
      return jsonError('Проверьте ссылку и имя.', 400);
    }

    const sessionId = typeof body.sessionId === 'string' ? body.sessionId : '';
    const displayName = typeof body.displayName === 'string' ? body.displayName.trim() : '';
    if (!isUuid(sessionId)) return jsonError('Ссылка на лобби повреждена.', 400);
    if (!displayName || displayName.length > 40) {
      return jsonError('Введите имя длиной от 1 до 40 символов.', 400);
    }

    const admin = createAdminSupabaseClient();
    const { data: participant, error } = await admin.rpc('join_game_lobby', {
      p_session_id: sessionId,
      p_user_id: user.id,
      p_display_name: displayName,
    });

    if (error || !participant) {
      return error ? joinError(error) : jsonError('Не удалось войти в лобби.', 500);
    }

    const { data: session, error: sessionError } = await admin
      .from('game_sessions')
      .select('id, phase, created_at, started_at')
      .eq('id', sessionId)
      .single();

    const { data: guests, error: guestsError } = await admin
      .from('participants')
      .select('id, display_name, agent_code, join_order')
      .eq('session_id', sessionId)
      .eq('role', 'agent')
      .order('join_order', { ascending: true });

    if (sessionError || guestsError || !session || !guests) {
      return jsonError('Не удалось обновить список гостей.', 500);
    }

    return Response.json({ session, participant, guests });
  } catch {
    return jsonError('Подключение к Supabase не настроено.', 503);
  }
}
