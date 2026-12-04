import { createAdminSupabaseClient } from '@/src/server/supabase/server';
import { getRequestUser } from '@/src/server/lobby/auth';
import { jsonError } from '@/src/server/lobby/http';
import { addHelperIdentities } from '@/src/server/lobby/helpers';
import { ru } from '@/src/config/locale';

export async function GET() {
  try {
    const { user } = await getRequestUser();
    if (!user) return jsonError(ru.lobby.guestAuthRequired, 401);

    const admin = createAdminSupabaseClient();
    const { data: session, error } = await admin
      .from('game_sessions')
      .select('id, host_user_id, phase, created_at, started_at, finished_at, intro_complete')
      .eq('host_user_id', user.id)
      .eq('is_test', false)
      .in('phase', ['lobby', 'started'])
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) return jsonError(ru.lobby.updateRoomError, 500);
    if (!session) return Response.json({ session: null, guests: [], isOwner: false });

    const { data: participants, error: participantsError } = await admin
      .from('participants')
      .select('id, display_name, agent_code, join_order')
      .eq('session_id', session.id)
      .eq('role', 'agent')
      .order('join_order', { ascending: true });

    if (participantsError || !participants) return jsonError(ru.lobby.guestsLoadError, 500);
    try {
      const guests = await addHelperIdentities(admin, participants);
      const { host_user_id: ownerId, ...publicSession } = session;
      return Response.json({ session: publicSession, guests, isOwner: ownerId === user.id });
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
    if (!user) return jsonError(ru.lobby.guestAuthRequired, 401);

    const admin = createAdminSupabaseClient();
    const { data: session, error } = await admin.rpc('create_game_lobby', {
      p_host_user_id: user.id,
      p_host_name: 'Оля',
    });

    if (error || !session) return jsonError(ru.lobby.createError, 500);
    const { host_user_id: ownerId, ...publicSession } = session;
    const { data: participants, error: participantsError } = await admin
      .from('participants')
      .select('id, display_name, agent_code, join_order')
      .eq('session_id', session.id)
      .eq('role', 'agent')
      .order('join_order', { ascending: true });
    if (participantsError || !participants) return jsonError(ru.lobby.guestsLoadError, 500);
    const guests = await addHelperIdentities(admin, participants);
    return Response.json(
      { session: publicSession, guests, isOwner: ownerId === user.id },
      { status: 201 },
    );
  } catch {
    return jsonError(ru.lobby.sessionSetupError, 503);
  }
}
