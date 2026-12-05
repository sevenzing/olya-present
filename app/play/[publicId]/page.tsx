import { LobbyHost } from '@/src/lobby/LobbyHost';

export const dynamic = 'force-dynamic';

export default async function PlayPage({ params }: { params: Promise<{ publicId: string }> }) {
  const { publicId } = await params;
  return <LobbyHost publicId={publicId} />;
}
