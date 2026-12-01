import type { createAdminSupabaseClient } from '@/src/server/supabase/server';

type AdminClient = ReturnType<typeof createAdminSupabaseClient>;

export type QuestAssignmentSummary = {
  quest_id: string;
  assignment_order: number;
};

export async function getParticipantQuestAssignments(
  admin: AdminClient,
  sessionId: string,
  participantId: string,
): Promise<QuestAssignmentSummary[]> {
  const { data, error } = await admin
    .from('quest_assignments')
    .select('quest_id, assignment_order')
    .eq('session_id', sessionId)
    .eq('participant_id', participantId)
    .order('assignment_order', { ascending: true });

  if (error || !data) throw new Error('Unable to load quest assignments.');

  return data;
}
