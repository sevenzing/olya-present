import { createAdminSupabaseClient } from '@/src/server/supabase/server';
import { getRequestUser } from '@/src/server/lobby/auth';
import { isPublicRoomId, jsonError } from '@/src/server/lobby/http';
import { addHelperIdentities, addParticipantHelperIdentity } from '@/src/server/lobby/helpers';
import { getParticipantQuestAssignments } from '@/src/server/lobby/quest-assignments';
import { ru } from '@/src/config/locale';

export async function GET(request: Request, context: { params: Promise<{ publicId: string }> }) {
  try {
    const { user } = await getRequestUser();

    const { publicId } = await context.params;
    if (!isPublicRoomId(publicId)) return jsonError(ru.lobby.roomNotFound, 404);

    const admin = createAdminSupabaseClient();
    const { data: session, error: sessionError } = await admin
      .from('game_sessions')
      .select(
        'id, public_id, host_user_id, phase, created_at, started_at, finished_at, intro_complete',
      )
      .eq('public_id', publicId)
      .maybeSingle();

    if (sessionError) return jsonError(ru.lobby.updateRoomError, 500);
    if (!session) return jsonError(ru.lobby.roomNotFound, 404);

    const isHost = user?.id === session.host_user_id;
    if (new URL(request.url).searchParams.get('host') === '1' && !isHost) {
      return jsonError(ru.lobby.roomNotFound, 404);
    }
    const membershipResult = user
      ? await admin
          .from('participants')
          .select('id, auth_user_id, role, display_name, agent_code, join_order')
          .eq('session_id', session.id)
          .eq('auth_user_id', user.id)
          .maybeSingle()
      : { data: null, error: null };
    const { data: membership, error: membershipError } = membershipResult;

    if (membershipError) return jsonError(ru.lobby.accessCheckError, 500);
    if (session.phase !== 'lobby' && !isHost && !membership) {
      return jsonError(ru.lobby.gameStarted, 409);
    }

    const { data: guests, error: guestsError } =
      isHost || membership
        ? await admin
            .from('participants')
            .select('id, display_name, agent_code, join_order')
            .eq('session_id', session.id)
            .eq('role', 'agent')
            .order('join_order', { ascending: true })
        : { data: [], error: null };

    if (guestsError || !guests) return jsonError(ru.lobby.guestsLoadError, 500);

    try {
      const [guestsWithIdentity, participantWithIdentity] = await Promise.all([
        addHelperIdentities(admin, guests),
        membership?.role === 'agent'
          ? addParticipantHelperIdentity(admin, membership)
          : Promise.resolve(membership),
      ]);
      const assignments =
        membership?.role === 'agent' && session.phase === 'started'
          ? await getParticipantQuestAssignments(admin, session.id, membership.id)
          : undefined;

      return Response.json({
        session: {
          id: session.id,
          public_id: session.public_id,
          phase: session.phase,
          created_at: session.created_at,
          started_at: session.started_at,
          finished_at: session.finished_at,
          intro_complete: session.intro_complete,
        },
        participant: participantWithIdentity,
        guests: guestsWithIdentity,
        assignments,
        isOwner: isHost,
      });
    } catch {
      return jsonError(ru.lobby.guestsLoadError, 500);
    }
  } catch {
    return jsonError(ru.lobby.sessionSetupError, 503);
  }
}
