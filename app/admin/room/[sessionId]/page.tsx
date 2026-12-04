import { AdminDashboard } from '@/src/admin/AdminDashboard';

export const dynamic = 'force-dynamic';

export default async function AdminRoomPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  return <AdminDashboard roomId={sessionId} />;
}
