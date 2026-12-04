import 'server-only';
import { createRequestSupabaseClient } from '../supabase/server';

export async function getRequestUser() {
  const client = await createRequestSupabaseClient();
  const { data, error } = await client.auth.getUser();

  if (error || !data.user) return { client, user: null };
  return { client, user: data.user };
}

export function isConfiguredHost(email: string | null | undefined) {
  const configuredEmail = process.env.HOST_EMAIL?.trim().toLowerCase();
  return Boolean(configuredEmail && email?.trim().toLowerCase() === configuredEmail);
}
