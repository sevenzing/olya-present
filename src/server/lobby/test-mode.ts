import 'server-only';

export function isTestModeAvailable() {
  return process.env.VERCEL_ENV !== 'production';
}
