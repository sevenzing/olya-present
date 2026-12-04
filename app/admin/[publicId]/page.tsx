import { AdminDashboard } from '@/src/admin/AdminDashboard';

export const dynamic = 'force-dynamic';

export default async function AdminRoomPage({ params }: { params: Promise<{ publicId: string }> }) {
  const { publicId } = await params;
  return <AdminDashboard publicId={publicId} />;
}
