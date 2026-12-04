import { createAdminSupabaseClient } from '@/src/server/supabase/server';
import { isAdminSessionValid } from '@/src/server/lobby/admin-auth';
import { isUuid, jsonError } from '@/src/server/lobby/http';
import { getAdminQuestHints } from '@/src/server/quests/admin-hints';
import { serverQuests } from '@/src/server/quests/catalog';
import { adminMessages } from '@/src/server/lobby/admin-messages';
import type { Json } from '@/src/server/supabase/database';

type AdminCommand =
  | 'completeQuest'
  | 'reopenQuest'
  | 'clearQuestLock'
  | 'clearHelperLock'
  | 'sendHint'
  | 'sendPreset'
  | 'sendCustom'
  | 'replayOpening'
  | 'replayEnding'
  | 'finishRoom'
  | 'deleteRoom';

type CommandBody = {
  sessionId?: unknown;
  action?: unknown;
  questId?: unknown;
  hintKind?: unknown;
  helperId?: unknown;
  presetId?: unknown;
  text?: unknown;
};

function isAdminCommand(value: unknown): value is AdminCommand {
  return (
    typeof value === 'string' &&
    [
      'completeQuest',
      'reopenQuest',
      'clearQuestLock',
      'clearHelperLock',
      'sendHint',
      'sendPreset',
      'sendCustom',
      'replayOpening',
      'replayEnding',
      'finishRoom',
      'deleteRoom',
    ].includes(value)
  );
}

export async function POST(request: Request) {
  try {
    if (!(await isAdminSessionValid())) {
      return jsonError(
        'Unauthorized. Sign in with the Supabase account configured for admin.',
        401,
      );
    }
  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : 'Could not verify the Supabase session.',
      503,
    );
  }

  const body = (await request.json().catch(() => null)) as CommandBody | null;
  if (
    !body ||
    typeof body.sessionId !== 'string' ||
    !isUuid(body.sessionId) ||
    !isAdminCommand(body.action)
  ) {
    return jsonError('Invalid admin command request. Check sessionId and action.', 400);
  }

  try {
    const admin = createAdminSupabaseClient();
    const { data: session, error: sessionError } = await admin
      .from('game_sessions')
      .select('id, phase, coffee_brewed_at')
      .eq('id', body.sessionId)
      .eq('is_test', false)
      .maybeSingle();
    if (sessionError) throw sessionError;
    if (!session) return jsonError('Room was not found.', 404);

    if (body.action === 'finishRoom') {
      if (session.phase === 'finished') return Response.json({ ok: true });
      const { error } = await admin
        .from('game_sessions')
        .update({ phase: 'finished', finished_at: new Date().toISOString() })
        .eq('id', session.id);
      if (error) throw error;
      return Response.json({ ok: true });
    }

    if (body.action === 'deleteRoom') {
      if (session.phase !== 'finished') {
        return jsonError('Only finished rooms can be deleted.', 409);
      }
      const { error } = await admin.from('game_sessions').delete().eq('id', session.id);
      if (error) throw error;
      return Response.json({ ok: true });
    }

    if (session.phase !== 'started') {
      return jsonError('The game must be started before this command can run.', 409);
    }

    if (body.action === 'completeQuest' || body.action === 'reopenQuest') {
      const quest = serverQuests.find((item) => item.id === body.questId);
      if (!quest) return jsonError('Quest ID is invalid.', 400);
      const { error } = await admin.rpc('set_session_quest_completion', {
        p_session_id: session.id,
        p_quest_id: quest.id,
        p_completed: body.action === 'completeQuest',
      });
      if (error) throw error;
      return Response.json({ ok: true });
    }

    if (body.action === 'clearQuestLock') {
      const quest = serverQuests.find((item) => item.id === body.questId);
      if (!quest) return jsonError('Quest ID is invalid.', 400);
      const { error } = await admin
        .from('quest_answer_locks')
        .delete()
        .eq('session_id', session.id)
        .eq('quest_id', quest.id);
      if (error) throw error;
      return Response.json({ ok: true });
    }

    if (body.action === 'clearHelperLock') {
      if (typeof body.helperId !== 'string' || !isUuid(body.helperId)) {
        return jsonError('Helper ID must be a valid UUID.', 400);
      }
      const { error } = await admin
        .from('helper_search_locks')
        .delete()
        .eq('session_id', session.id)
        .eq('participant_id', body.helperId);
      if (error) throw error;
      return Response.json({ ok: true });
    }

    if (body.action === 'sendHint') {
      const quest = serverQuests.find((item) => item.id === body.questId);
      const hints = quest && getAdminQuestHints(quest.id, quest.title);
      const text =
        body.hintKind === 'find' ? hints?.find : body.hintKind === 'solve' ? hints?.solve : '';
      if (!quest || !text) return jsonError('Quest or hint type is invalid.', 400);
      await enqueueCommand(admin, session.id, {
        type: 'dialogue',
        lines: [{ speaker: 'villain', state: 'think', text }],
      });
      return Response.json({ ok: true });
    }

    if (body.action === 'sendPreset') {
      const preset = adminMessages.find((item) => item.id === body.presetId);
      if (!preset) return jsonError('Preset ID was not found.', 400);
      await enqueueCommand(admin, session.id, { type: 'dialogue', lines: preset.lines });
      return Response.json({ ok: true });
    }

    if (body.action === 'sendCustom') {
      const text = typeof body.text === 'string' ? body.text.trim() : '';
      if (!text || text.length > 500) {
        return jsonError('Custom message must contain between 1 and 500 characters.', 400);
      }
      await enqueueCommand(admin, session.id, {
        type: 'dialogue',
        lines: [{ speaker: 'villain', state: 'talk', text }],
      });
      return Response.json({ ok: true });
    }

    if (body.action === 'replayEnding' && !session.coffee_brewed_at) {
      return jsonError('Coffee must be brewed before replaying the ending.', 409);
    }

    await enqueueCommand(admin, session.id, { type: body.action });
    return Response.json({ ok: true });
  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : 'Unexpected error while running admin command.',
      503,
    );
  }
}

async function enqueueCommand(
  admin: ReturnType<typeof createAdminSupabaseClient>,
  sessionId: string,
  command: Json,
) {
  const { error } = await admin.from('session_tv_commands').insert({
    session_id: sessionId,
    command,
  });
  if (error) throw error;
}
