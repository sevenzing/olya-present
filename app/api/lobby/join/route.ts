import { createAdminSupabaseClient } from '@/src/server/supabase/server';
import { getRequestUser } from '@/src/server/lobby/auth';
import { isPublicRoomId, jsonError } from '@/src/server/lobby/http';
import { addHelperIdentities, addParticipantHelperIdentity } from '@/src/server/lobby/helpers';
import { getParticipantQuestAssignments } from '@/src/server/lobby/quest-assignments';
import { ru } from '@/src/config/locale';

type JoinBody = {
  publicId?: unknown;
  displayName?: unknown;
};

function joinError(error: { message: string }) {
  if (error.message.includes('SESSION_NOT_FOUND')) return jsonError(ru.lobby.roomNotFound, 404);
  if (error.message.includes('SESSION_FINISHED')) {
    return jsonError(ru.lobby.finishedJoinError, 409);
  }
  if (error.message.includes('SESSION_CLOSED')) return jsonError(ru.lobby.gameStarted, 409);
  if (error.message.includes('SESSION_FULL') || error.message.includes('AGENT_CODES_EXHAUSTED')) {
    return jsonError(ru.lobby.roomFull, 409);
  }
  return jsonError(ru.lobby.joinError, 500);
}

export async function POST(request: Request) {
  try {
    const { user } = await getRequestUser();
    if (!user?.is_anonymous) return jsonError(ru.lobby.guestAuthRequired, 401);

    let body: JoinBody;
    try {
      body = (await request.json()) as JoinBody;
    } catch {
      return jsonError(ru.lobby.malformedInvite, 400);
    }

    const publicId = typeof body.publicId === 'string' ? body.publicId : '';
    const displayName = typeof body.displayName === 'string' ? body.displayName.trim() : '';
    if (!isPublicRoomId(publicId)) return jsonError(ru.lobby.malformedLink, 400);
    if (!displayName || displayName.length > 40) {
      return jsonError(ru.lobby.nameLength, 400);
    }

    const admin = createAdminSupabaseClient();
    const { data: sessionToJoin, error: lookupError } = await admin
      .from('game_sessions')
      .select('id')
      .eq('public_id', publicId)
      .maybeSingle();
    if (lookupError) return jsonError(ru.lobby.joinError, 500);
    if (!sessionToJoin) return jsonError(ru.lobby.roomNotFound, 404);
    const sessionId = sessionToJoin.id;

    const { data: participant, error } = await admin.rpc('join_game_lobby', {
      p_session_id: sessionId,
      p_user_id: user.id,
      p_display_name: displayName,
    });

    if (error || !participant) {
      return error ? joinError(error) : jsonError(ru.lobby.joinError, 500);
    }

    const { data: session, error: sessionError } = await admin
      .from('game_sessions')
      .select('id, public_id, phase, created_at, started_at, finished_at, intro_complete')
      .eq('id', sessionId)
      .single();

    const { data: guests, error: guestsError } = await admin
      .from('participants')
      .select('id, display_name, agent_code, join_order')
      .eq('session_id', sessionId)
      .eq('role', 'agent')
      .order('join_order', { ascending: true });

    if (sessionError || guestsError || !session || !guests) {
      return jsonError(ru.lobby.refreshGuestsError, 500);
    }

    try {
      const [participantWithIdentity, guestsWithIdentity] = await Promise.all([
        addParticipantHelperIdentity(admin, participant),
        addHelperIdentities(admin, guests),
      ]);
      const assignments =
        session.phase === 'started'
          ? await getParticipantQuestAssignments(admin, sessionId, participant.id)
          : undefined;

      return Response.json({
        session,
        participant: participantWithIdentity,
        guests: guestsWithIdentity,
        assignments,
      });
    } catch {
      return jsonError(ru.lobby.refreshGuestsError, 500);
    }
  } catch {
    return jsonError(ru.lobby.sessionSetupError, 503);
  }
}
