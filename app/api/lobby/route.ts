import { createAdminSupabaseClient } from '@/src/server/supabase/server';
import { getRequestUser, isConfiguredHost } from '@/src/server/lobby/auth';
import { jsonError } from '@/src/server/lobby/http';

export async function GET() {
  try {
    const { user } = await getRequestUser();
    if (!user || !isConfiguredHost(user.email)) {
      return jsonError('Войдите в аккаунт ведущего.', 401);
    }

    const admin = createAdminSupabaseClient();
    const { data: session, error } = await admin
      .from('game_sessions')
      .select('*')
      .eq('host_user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) return jsonError('Не удалось загрузить лобби.', 500);
    if (!session) return Response.json({ session: null, guests: [] });

    const { data: participants, error: participantsError } = await admin
      .from('participants')
      .select('id, display_name, agent_code, join_order, role')
      .eq('session_id', session.id)
      .eq('role', 'agent')
      .order('join_order', { ascending: true });

    if (participantsError) return jsonError('Не удалось загрузить список гостей.', 500);
    return Response.json({ session, guests: participants });
  } catch {
    return jsonError('Подключение к Supabase не настроено.', 503);
  }
}

export async function POST() {
  try {
    const { user } = await getRequestUser();
    if (!user || !isConfiguredHost(user.email)) {
      return jsonError('Войдите в аккаунт ведущего.', 401);
    }

    const admin = createAdminSupabaseClient();
    const { data: session, error } = await admin.rpc('create_game_lobby', {
      p_host_user_id: user.id,
      p_host_name: 'Хозяин',
    });

    if (error || !session) return jsonError('Не удалось создать лобби.', 500);
    return Response.json({ session, guests: [] }, { status: 201 });
  } catch {
    return jsonError('Подключение к Supabase не настроено.', 503);
  }
}
