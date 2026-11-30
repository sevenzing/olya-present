import { LobbyJoin } from '@/src/lobby/LobbyJoin';

export const dynamic = 'force-dynamic';

export default async function JoinPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  return <LobbyJoin sessionId={sessionId} />;
}
