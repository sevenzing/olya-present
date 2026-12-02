import { createAdminSupabaseClient } from '@/src/server/supabase/server';
import { getRequestUser, isConfiguredHost } from '@/src/server/lobby/auth';
import { isUuid, jsonError } from '@/src/server/lobby/http';
import { countBeansForQuests, serverQuests } from '@/src/server/quests/catalog';
import { MAZE_QUEST_ID } from '@/src/game/quest-assignment';
import { ru } from '@/src/config/locale';
import { isTestModeAvailable } from '@/src/server/lobby/test-mode';

export async function POST(request: Request, context: { params: Promise<{ sessionId: string }> }) {
  try {
    const { sessionId } = await context.params;
    if (!isUuid(sessionId)) return jsonError(ru.lobby.roomNotFound, 404);

    let body: { questId?: unknown; answer?: unknown };
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return jsonError(ru.gameplay.actionError, 400);
    }
    const quest = serverQuests.find((item) => item.id === body.questId);
    if (!quest || quest.id === MAZE_QUEST_ID || typeof body.answer !== 'string') {
      return jsonError(ru.gameplay.actionError, 400);
    }

    const admin = createAdminSupabaseClient();
    const [{ data: session }, { data: existing }, { data: completions }] = await Promise.all([
      admin
        .from('game_sessions')
        .select('id, host_user_id, phase, is_test')
        .eq('id', sessionId)
        .maybeSingle(),
      admin
        .from('quest_completions')
        .select('quest_id')
        .eq('session_id', sessionId)
        .eq('quest_id', quest.id)
        .maybeSingle(),
      admin.from('quest_completions').select('quest_id').eq('session_id', sessionId),
    ]);
    if (!session || session.phase !== 'started') {
      return jsonError(ru.lobby.noRoomAccess, 403);
    }
    if (!(session.is_test && isTestModeAvailable())) {
      const { user } = await getRequestUser();
      if (!user || !isConfiguredHost(user.email))
        return jsonError(ru.lobby.hostSignInRequired, 401);
      if (session.host_user_id !== user.id) return jsonError(ru.lobby.noRoomAccess, 403);
    }
    if (existing) {
      return Response.json({
        status: 'completed',
        newlyCompleted: false,
        beanCount: countBeansForQuests(completions?.map((completion) => completion.quest_id) ?? []),
      });
    }

    const isCorrect = quest.accepts(body.answer);
    const { data, error } = await admin.rpc('submit_quest_answer', {
      p_session_id: sessionId,
      p_quest_id: quest.id,
      p_is_correct: isCorrect,
    });
    if (error || !data?.[0]) return jsonError(ru.gameplay.actionError, 500);

    const result = data[0];
    const cooldownSeconds = result.locked_until
      ? Math.max(0, Math.ceil((Date.parse(result.locked_until) - Date.now()) / 1000))
      : 0;
    const { data: updatedCompletions, error: completionError } = await admin
      .from('quest_completions')
      .select('quest_id')
      .eq('session_id', sessionId);
    if (completionError) return jsonError(ru.gameplay.actionError, 500);

    if (result.completed) {
      return Response.json({
        status: 'completed',
        newlyCompleted: !existing,
        beanCount: countBeansForQuests(
          updatedCompletions?.map((completion) => completion.quest_id) ?? [],
        ),
      });
    }
    if (result.locked) return Response.json({ status: 'locked', seconds: cooldownSeconds });
    return Response.json({ status: 'incorrect', seconds: cooldownSeconds });
  } catch {
    return jsonError(ru.lobby.updateRoomError, 503);
  }
}
