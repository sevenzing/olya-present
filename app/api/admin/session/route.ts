import { getRequestUser, isConfiguredHost } from '@/src/server/lobby/auth';
import { hasConfiguredAdminAccount } from '@/src/server/lobby/admin-auth';
import { jsonError } from '@/src/server/lobby/http';

export async function GET() {
  const configured = hasConfiguredAdminAccount();
  if (!configured) {
    return Response.json(
      { configured, authenticated: false },
      { headers: { 'cache-control': 'no-store' } },
    );
  }

  try {
    const { user } = await getRequestUser();
    const authenticated = Boolean(user && isConfiguredHost(user.email));
    return Response.json(
      {
        configured,
        authenticated,
        error:
          user && !authenticated
            ? 'Supabase sign-in succeeded, but this account is not authorized for admin. Check HOST_EMAIL in .env.local.'
            : undefined,
      },
      { headers: { 'cache-control': 'no-store' } },
    );
  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : 'Could not verify the Supabase session.',
      503,
    );
  }
}
