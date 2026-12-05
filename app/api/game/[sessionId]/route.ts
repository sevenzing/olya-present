import { createAdminSupabaseClient } from '@/src/server/supabase/server';
import { getRequestUser } from '@/src/server/lobby/auth';
import { isUuid, jsonError } from '@/src/server/lobby/http';
import { addHelperIdentities } from '@/src/server/lobby/helpers';
import { countBeansForQuests, getTotalBeanReward, serverQuests } from '@/src/server/quests/catalog';
import { ru } from '@/src/config/locale';
import { isTestModeAvailable } from '@/src/server/lobby/test-mode';

export async function GET(_request: Request, context: { params: Promise<{ sessionId: string }> }) {
  try {
    const { sessionId } = await context.params;
    if (!isUuid(sessionId)) return jsonError(ru.lobby.roomNotFound, 404);

    const admin = createAdminSupabaseClient();
    const { data: session } = await admin
      .from('game_sessions')
      .select(
        'id, host_user_id, phase, is_test, coffee_brewed_at, ending_seen_at, bean_threshold_dialogue_seen_at, all_quests_dialogue_seen_at',
      )
      .eq('id', sessionId)
      .maybeSingle();
    if (!session) return jsonError(ru.lobby.updateRoomError, 404);

    if (!(session.is_test && isTestModeAvailable())) {
      const { user } = await getRequestUser();
      if (!user) return jsonError(ru.lobby.guestAuthRequired, 401);
      if (session.host_user_id !== user.id) return jsonError(ru.lobby.updateRoomError, 404);
    }

    const [
      { data: participants },
      { data: assignments },
      { data: completions },
      { data: answerLocks },
      { data: commands },
    ] = await Promise.all([
      admin
        .from('participants')
        .select('id, display_name, agent_code, join_order')
        .eq('session_id', sessionId)
        .eq('role', 'agent')
        .order('join_order'),
      admin
        .from('quest_assignments')
        .select('participant_id, quest_id')
        .eq('session_id', sessionId),
      admin.from('quest_completions').select('quest_id').eq('session_id', sessionId),
      admin.from('quest_answer_locks').select('quest_id, locked_until').eq('session_id', sessionId),
      admin
        .from('session_tv_commands')
        .select('id, command')
        .eq('session_id', sessionId)
        .is('acknowledged_at', null)
        .order('id', { ascending: true })
        .limit(20),
    ]);

    if (
      session.phase !== 'started' ||
      !participants ||
      !assignments ||
      !completions ||
      !answerLocks ||
      !commands
    ) {
      return jsonError(ru.lobby.updateRoomError, 404);
    }

    const helpers = await addHelperIdentities(admin, participants);
    const completed = new Set(completions.map((item) => item.quest_id));
    const now = Date.now();
    const quests = serverQuests.map((quest) => {
      const answerLock = answerLocks.find((lock) => lock.quest_id === quest.id);
      const answerLockSeconds = answerLock
        ? Math.max(0, Math.ceil((Date.parse(answerLock.locked_until) - now) / 1000))
        : 0;

      return {
        id: quest.id,
        objectId: quest.objectId,
        title: quest.title,
        answerType: quest.answerType,
        reward: quest.reward,
        showCode: quest.showCode,
        completed: completed.has(quest.id),
        answerLockSeconds,
        helpers: helpers.filter((helper) =>
          assignments.some(
            (assignment) =>
              assignment.quest_id === quest.id && assignment.participant_id === helper.id,
          ),
        ),
      };
    });

    return Response.json({
      quests,
      beanCount: countBeansForQuests(completed),
      beanTotal: getTotalBeanReward(),
      ending: {
        coffeeBrewed: Boolean(session.coffee_brewed_at),
        endingSeen: Boolean(session.ending_seen_at),
      },
      milestones: {
        beanThresholdDialogueSeen: Boolean(session.bean_threshold_dialogue_seen_at),
        allQuestsDialogueSeen: Boolean(session.all_quests_dialogue_seen_at),
      },
      commands,
    });
  } catch {
    return jsonError(ru.lobby.updateRoomError, 503);
  }
}
