import { createAdminSupabaseClient } from '@/src/server/supabase/server';
import { getRequestUser, isConfiguredHost } from '@/src/server/lobby/auth';
import { jsonError } from '@/src/server/lobby/http';
import { addHelperIdentities } from '@/src/server/lobby/helpers';
import { ru } from '@/src/config/locale';

export async function GET() {
  try {
    const { user } = await getRequestUser();
    if (!user || !isConfiguredHost(user.email)) {
      return jsonError(ru.lobby.hostSignInRequired, 401);
    }

    const admin = createAdminSupabaseClient();
    const { data: session, error } = await admin
      .from('game_sessions')
      .select('*')
      .eq('host_user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) return jsonError(ru.lobby.updateRoomError, 500);
    if (!session) return Response.json({ session: null, guests: [] });

    const { data: participants, error: participantsError } = await admin
      .from('participants')
      .select('id, display_name, agent_code, join_order')
      .eq('session_id', session.id)
      .eq('role', 'agent')
      .order('join_order', { ascending: true });

    if (participantsError || !participants) return jsonError(ru.lobby.guestsLoadError, 500);
    try {
      const guests = await addHelperIdentities(admin, participants);
      return Response.json({ session, guests });
    } catch {
      return jsonError(ru.lobby.guestsLoadError, 500);
    }
  } catch {
    return jsonError(ru.lobby.sessionSetupError, 503);
  }
}

export async function POST() {
  try {
    const { user } = await getRequestUser();
    if (!user || !isConfiguredHost(user.email)) {
      return jsonError(ru.lobby.hostSignInRequired, 401);
    }

    const admin = createAdminSupabaseClient();
    const { data: session, error } = await admin.rpc('create_game_lobby', {
      p_host_user_id: user.id,
      p_host_name: 'Ведущий',
    });

    if (error || !session) return jsonError(ru.lobby.createError, 500);
    return Response.json({ session, guests: [] }, { status: 201 });
  } catch {
    return jsonError(ru.lobby.sessionSetupError, 503);
  }
}
