'use client';

import { useCallback, useEffect, useState } from 'react';
import { getSupabaseBrowserClient } from '@/src/server/supabase/browser';
import { ru } from '@/src/config/locale';
import type { Guest, JoinedAgent, LobbySession, QuestAssignment } from './types';
import { FinishedRoom } from './FinishedRoom';
import { AgentPhone } from './AgentPhone';

type LobbyJoinProps = { publicId: string };
type JoinResult = {
  session: LobbySession;
  participant: JoinedAgent;
  guests: Guest[];
  assignments?: QuestAssignment[];
};

const storageKey = (publicId: string) => `olya-agent:${publicId}`;

export function LobbyJoin({ publicId }: LobbyJoinProps) {
  const [name, setName] = useState('');
  const [agent, setAgent] = useState<JoinedAgent | null>(null);
  const [session, setSession] = useState<LobbySession | null>(null);
  const [guests, setGuests] = useState<Guest[]>([]);
  const [assignments, setAssignments] = useState<QuestAssignment[] | null>(null);
  const [isBusy, setBusy] = useState(false);
  const [isReady, setReady] = useState(false);
  const [error, setError] = useState('');

  const readSnapshot = useCallback(async () => {
    const response = await fetch(`/api/lobby/${publicId}`, { cache: 'no-store' });
    const body = (await response.json()) as Partial<JoinResult> & { error?: string };
    if (!response.ok) throw new Error(body.error || ru.lobby.updateRoomError);
    if (body.session) setSession(body.session);
    if (body.participant?.role === 'agent') setAgent(body.participant as JoinedAgent);
    if (body.guests) setGuests(body.guests);
    if (Array.isArray(body.assignments)) setAssignments(body.assignments);
    return body;
  }, [publicId]);

  const joinLobby = useCallback(
    async (displayName: string) => {
      const supabase = getSupabaseBrowserClient();
      const { data: current } = await supabase.auth.getUser();
      if (!current.user) {
        const { error: signInError } = await supabase.auth.signInAnonymously();
        if (signInError) throw new Error(ru.lobby.connectError);
      }

      const response = await fetch('/api/lobby/join', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ publicId, displayName }),
      });
      const body = (await response.json()) as Partial<JoinResult> & { error?: string };
      if (!response.ok) throw new Error(body.error || ru.lobby.joinError);
      if (!body.session || !body.participant || !body.guests) {
        throw new Error(ru.lobby.guestLoadError);
      }

      const result = body as JoinResult;
      setAgent(result.participant);
      setSession(result.session);
      setGuests(result.guests);
      if (Array.isArray(result.assignments)) setAssignments(result.assignments);
      setName(result.participant.display_name);
      window.localStorage.setItem(storageKey(publicId), result.participant.display_name);
    },
    [publicId],
  );

  useEffect(() => {
    const savedName = window.localStorage.getItem(storageKey(publicId));
    if (savedName) setName(savedName);
    setReady(true);
    if (savedName) {
      void joinLobby(savedName).catch((joinError) => {
        void readSnapshot()
          .then((snapshot) => {
            if (snapshot.session?.phase !== 'finished') {
              setError(joinError instanceof Error ? joinError.message : ru.lobby.reconnectError);
            }
          })
          .catch(() => {
            setError(joinError instanceof Error ? joinError.message : ru.lobby.reconnectError);
          });
      });
    } else {
      void readSnapshot().catch((snapshotError) => {
        setError(snapshotError instanceof Error ? snapshotError.message : ru.lobby.roomNotFound);
      });
    }
  }, [joinLobby, readSnapshot, publicId]);

  useEffect(() => {
    if (!agent || !session || session.phase === 'finished') return;

    const supabase = getSupabaseBrowserClient();
    const channel = supabase
      .channel(`session:${session.id}:public`, { config: { private: true } })
      .on('broadcast', { event: 'lobby_changed' }, () => void readSnapshot())
      .subscribe();
    const refreshInterval = window.setInterval(() => void readSnapshot(), 5000);

    return () => {
      window.clearInterval(refreshInterval);
      void supabase.removeChannel(channel);
    };
  }, [agent, readSnapshot, session]);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setError('');

    try {
      await joinLobby(name.trim());
    } catch (joinError) {
      setError(joinError instanceof Error ? joinError.message : ru.lobby.joinError);
    } finally {
      setBusy(false);
    }
  };

  const leaveLobby = async () => {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/lobby/leave', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sessionId: session?.id }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(body.error || ru.lobby.updateRoomError);

      await getSupabaseBrowserClient().auth.signOut();
      window.localStorage.removeItem(storageKey(publicId));
      setAgent(null);
      setAssignments(null);
      setName('');
      setGuests((current) => current.filter((guest) => guest.id !== agent?.id));
    } catch (leaveError) {
      setError(leaveError instanceof Error ? leaveError.message : ru.lobby.updateRoomError);
    } finally {
      setBusy(false);
    }
  };

  if (!isReady) {
    return (
      <main className="lobby-screen">
        <div className="lobby-loading">{ru.lobby.connecting}</div>
      </main>
    );
  }

  if (session?.phase === 'finished') {
    return <FinishedRoom isHost={false} />;
  }

  if (agent) {
    return (
      <main className="lobby-screen lobby-mobile-screen">
        <AgentPhone
          displayName={agent.display_name}
          helperSlug={agent.helper_slug}
          helperEmoji={agent.helper_emoji}
          phase={
            session?.phase !== 'started' ? 'lobby' : session.intro_complete ? 'started' : 'opening'
          }
          guestCount={guests.length}
          sessionId={session?.phase === 'started' ? session.id : undefined}
          onExit={session?.phase === 'lobby' && !isBusy ? () => void leaveLobby() : undefined}
        />
      </main>
    );
  }

  return (
    <main className="lobby-screen lobby-mobile-screen">
      <section className="lobby-card agent-entry-card">
        <div className="lobby-brand-icon">
          <span>☕</span>
        </div>
        <p className="eyebrow">{ru.lobby.brand}</p>
        <h1>{ru.lobby.joinTitle}</h1>
        <p className="lobby-copy">{ru.lobby.joinIntro}</p>
        <form className="lobby-form" onSubmit={submit}>
          <label>
            {ru.lobby.namePrompt}
            <input
              autoComplete="name"
              maxLength={40}
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
            />
          </label>
          {error && (
            <p className="lobby-error" role="alert">
              {error}
            </p>
          )}
          <button className="lobby-primary-button" disabled={isBusy || !name.trim()} type="submit">
            {isBusy ? ru.lobby.signingIn : ru.lobby.join}
          </button>
        </form>
      </section>
    </main>
  );
}
