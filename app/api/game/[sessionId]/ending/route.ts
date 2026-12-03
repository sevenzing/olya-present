import { createAdminSupabaseClient } from '@/src/server/supabase/server';
import { getRequestUser, isConfiguredHost } from '@/src/server/lobby/auth';
import { isUuid, jsonError } from '@/src/server/lobby/http';
import { isTestModeAvailable } from '@/src/server/lobby/test-mode';
import { countBeansForQuests, getTotalBeanReward, serverQuests } from '@/src/server/quests/catalog';
import { ru } from '@/src/config/locale';

type Context = { params: Promise<{ sessionId: string }> };
type EndingAction = 'brew' | 'seen';

export async function POST(request: Request, context: Context) {
  try {
    const { sessionId } = await context.params;
    if (!isUuid(sessionId)) return jsonError(ru.lobby.roomNotFound, 404);

    const body = (await request.json().catch(() => null)) as { action?: unknown } | null;
    if (body?.action !== 'brew' && body?.action !== 'seen') {
      return jsonError(ru.gameplay.actionError, 400);
    }
    const action = body.action as EndingAction;
    const admin = createAdminSupabaseClient();
    const { data: session, error: sessionError } = await admin
      .from('game_sessions')
      .select('host_user_id, phase, is_test')
      .eq('id', sessionId)
      .maybeSingle();

    if (sessionError) throw sessionError;
    if (!session || session.phase !== 'started') {
      return jsonError(ru.lobby.noRoomAccess, 403);
    }
    if (!(session.is_test && isTestModeAvailable())) {
      const { user } = await getRequestUser();
      if (!user || !isConfiguredHost(user.email)) {
        return jsonError(ru.lobby.hostSignInRequired, 401);
      }
      if (session.host_user_id !== user.id) return jsonError(ru.lobby.noRoomAccess, 403);
    }

    if (action === 'brew') {
      const { data: brewed, error } = await admin.rpc('brew_session_coffee', {
        p_session_id: sessionId,
        p_quest_ids: serverQuests.map((quest) => quest.id),
      });
      if (error) throw error;

      if (!brewed) {
        const { data: completions, error: completionsError } = await admin
          .from('quest_completions')
          .select('quest_id')
          .eq('session_id', sessionId);
        if (completionsError || !completions) throw completionsError;

        const beanCount = countBeansForQuests(completions.map((completion) => completion.quest_id));
        const remainingBeans = Math.max(0, getTotalBeanReward() - beanCount);
        return Response.json(
          {
            error: ru.game.coffeeNeeds(remainingBeans),
            beanCount,
            beanTotal: getTotalBeanReward(),
          },
          { status: 409 },
        );
      }
    } else {
      const { data: marked, error } = await admin.rpc('mark_session_ending_seen', {
        p_session_id: sessionId,
      });
      if (error) throw error;
      if (!marked) return jsonError(ru.gameplay.actionError, 409);
    }

    const { data: updatedSession, error: updateError } = await admin
      .from('game_sessions')
      .select('coffee_brewed_at, ending_seen_at')
      .eq('id', sessionId)
      .single();
    if (updateError) throw updateError;

    return Response.json({
      ending: {
        coffeeBrewed: Boolean(updatedSession.coffee_brewed_at),
        endingSeen: Boolean(updatedSession.ending_seen_at),
      },
    });
  } catch {
    return jsonError(ru.lobby.updateRoomError, 503);
  }
}
