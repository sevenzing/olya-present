import type { createAdminSupabaseClient } from '@/src/server/supabase/server';

type AdminClient = ReturnType<typeof createAdminSupabaseClient>;

export async function addHelperIdentities<T extends { agent_code: string | null }>(
  admin: AdminClient,
  participants: T[],
) {
  const codes = participants.flatMap((participant) =>
    participant.agent_code ? [participant.agent_code] : [],
  );

  if (codes.length === 0) return participants;

  const { data: identities, error } = await admin
    .from('agent_code_pool')
    .select('code, slug, emoji')
    .in('code', codes);

  if (error || !identities) throw new Error('Unable to load helper identities.');
  const byCode = new Map(identities.map((identity) => [identity.code, identity]));

  return participants.map(({ agent_code, ...participant }) => {
    const identity = agent_code ? byCode.get(agent_code) : undefined;
    if (!identity) throw new Error('Helper identity is missing.');

    return {
      ...participant,
      helper_slug: identity.slug,
      helper_emoji: identity.emoji,
    };
  });
}

export async function addParticipantHelperIdentity<T extends { agent_code: string | null }>(
  admin: AdminClient,
  participant: T,
) {
  const [withIdentity] = await addHelperIdentities(admin, [participant]);
  return withIdentity;
}
