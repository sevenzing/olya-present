import { createAdminSupabaseClient } from '@/src/server/supabase/server';
import { isAdminSessionValid } from '@/src/server/lobby/admin-auth';
import { addHelperIdentities } from '@/src/server/lobby/helpers';
import { isPublicRoomId, jsonError } from '@/src/server/lobby/http';
import { getAdminQuestHints } from '@/src/server/quests/admin-hints';
import { countBeansForQuests, getTotalBeanReward, serverQuests } from '@/src/server/quests/catalog';
import { adminMessages } from '@/src/server/lobby/admin-messages';

export async function GET(request: Request) {
  const publicId = new URL(request.url).searchParams.get('publicId');
  if (!publicId || !isPublicRoomId(publicId)) {
    return jsonError('A valid publicId query parameter is required.', 400);
  }

  try {
    if (!(await isAdminSessionValid())) {
      return jsonError(
        'Unauthorized. Sign in with the Supabase account configured for admin.',
        401,
      );
    }

    const admin = createAdminSupabaseClient();
    const { data: session, error } = await admin
      .from('game_sessions')
      .select(
        'id, public_id, phase, created_at, started_at, finished_at, coffee_brewed_at, ending_seen_at',
      )
      .eq('is_test', false)
      .eq('public_id', publicId)
      .maybeSingle();

    if (error) throw error;
    if (!session)
      return Response.json(
        { room: null, messages: adminMessages },
        { headers: { 'cache-control': 'no-store' } },
      );

    const [participantResult, assignmentResult, completionResult, answerLockResult] =
      await Promise.all([
        admin
          .from('participants')
          .select('id, display_name, agent_code, join_order')
          .eq('session_id', session.id)
          .eq('role', 'agent')
          .order('join_order'),
        admin
          .from('quest_assignments')
          .select('participant_id, quest_id')
          .eq('session_id', session.id),
        admin.from('quest_completions').select('quest_id').eq('session_id', session.id),
        admin
          .from('quest_answer_locks')
          .select('quest_id, locked_until')
          .eq('session_id', session.id),
      ]);

    if (
      participantResult.error ||
      assignmentResult.error ||
      completionResult.error ||
      answerLockResult.error ||
      !participantResult.data ||
      !assignmentResult.data ||
      !completionResult.data ||
      !answerLockResult.data
    ) {
      const errors = [
        participantResult.error,
        assignmentResult.error,
        completionResult.error,
        answerLockResult.error,
      ].filter((error) => error !== null);
      throw new Error(
        errors.map((error) => error.message).join('; ') || 'Could not load room state.',
      );
    }

    const helperSearchLocks = await admin
      .from('helper_search_locks')
      .select('participant_id, locked_until')
      .eq('session_id', session.id);
    if (helperSearchLocks.error || !helperSearchLocks.data)
      throw new Error(helperSearchLocks.error?.message || 'Could not load helper locks.');

    const helpers = await addHelperIdentities(admin, participantResult.data);
    const completions = new Set(completionResult.data.map((item) => item.quest_id));
    const now = Date.now();
    const secondsUntil = (date: string | undefined) =>
      date ? Math.max(0, Math.ceil((Date.parse(date) - now) / 1000)) : 0;
    const quests = serverQuests.map((quest) => ({
      id: quest.id,
      title: quest.title,
      reward: quest.reward,
      completed: completions.has(quest.id),
      answerLockSeconds: secondsUntil(
        answerLockResult.data.find((lock) => lock.quest_id === quest.id)?.locked_until,
      ),
      hints: getAdminQuestHints(quest.id, quest.title),
      helpers: helpers
        .filter((helper) =>
          assignmentResult.data.some(
            (assignment) =>
              assignment.quest_id === quest.id && assignment.participant_id === helper.id,
          ),
        )
        .map((helper) => ({
          id: helper.id,
          display_name: helper.display_name,
          helper_emoji: 'helper_emoji' in helper ? helper.helper_emoji : '',
        })),
    }));

    const room = {
      id: session.id,
      public_id: session.public_id,
      phase: session.phase,
      created_at: session.created_at,
      started_at: session.started_at,
      finished_at: session.finished_at,
      coffee_brewed: Boolean(session.coffee_brewed_at),
      ending_seen: Boolean(session.ending_seen_at),
      quests,
      helpers: helpers.map((helper) => {
        const lockedUntil = helperSearchLocks.data.find(
          (lock) => lock.participant_id === helper.id,
        )?.locked_until;
        return {
          id: helper.id,
          display_name: helper.display_name,
          helper_emoji: 'helper_emoji' in helper ? helper.helper_emoji : '',
          join_order: helper.join_order,
          lockSeconds: secondsUntil(lockedUntil),
          quests: assignmentResult.data
            .filter((assignment) => assignment.participant_id === helper.id)
            .map((assignment) => assignment.quest_id),
        };
      }),
      beanCount: countBeansForQuests(completionResult.data.map((item) => item.quest_id)),
      beanTotal: getTotalBeanReward(),
    };

    return Response.json(
      { room, messages: adminMessages },
      { headers: { 'cache-control': 'no-store' } },
    );
  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : 'Unexpected error while loading the room.',
      503,
    );
  }
}
