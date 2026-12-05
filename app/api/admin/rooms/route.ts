import { createAdminSupabaseClient } from '@/src/server/supabase/server';
import { isAdminSessionValid } from '@/src/server/lobby/admin-auth';
import { jsonError } from '@/src/server/lobby/http';

export async function GET() {
  try {
    if (!(await isAdminSessionValid())) {
      return jsonError(
        'Unauthorized. Sign in with the Supabase account configured for admin.',
        401,
      );
    }

    const admin = createAdminSupabaseClient();
    const { data: rooms, error } = await admin
      .from('game_sessions')
      .select('id, public_id, phase, created_at, started_at, finished_at')
      .eq('is_test', false)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return Response.json({ rooms }, { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : 'Unexpected error while loading rooms.',
      503,
    );
  }
}
