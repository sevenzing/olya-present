import 'server-only';
import { getRequestUser, isConfiguredHost } from './auth';

export function hasConfiguredAdminAccount() {
  return Boolean(process.env.HOST_EMAIL?.trim());
}

export async function isAdminSessionValid() {
  if (!hasConfiguredAdminAccount()) return false;
  const { user } = await getRequestUser();
  return Boolean(user && isConfiguredHost(user.email));
}
