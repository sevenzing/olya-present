import { LobbyJoin } from '@/src/lobby/LobbyJoin';

export const dynamic = 'force-dynamic';

export default async function JoinPage({ params }: { params: Promise<{ publicId: string }> }) {
  const { publicId } = await params;
  return <LobbyJoin publicId={publicId} />;
}
