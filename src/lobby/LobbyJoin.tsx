'use client';

import { useCallback, useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/src/server/supabase/browser';
import { ru } from '@/src/config/locale';
import type { Guest, JoinedAgent, LobbySession } from './types';
import { FinishedRoom } from './FinishedRoom';

type LobbyJoinProps = { sessionId: string };
type JoinResult = {
  session: LobbySession;
  participant: JoinedAgent;
  guests: Guest[];
};

const storageKey = (sessionId: string) => `olya-agent:${sessionId}`;

export function LobbyJoin({ sessionId }: LobbyJoinProps) {
  const [name, setName] = useState('');
  const [agent, setAgent] = useState<JoinedAgent | null>(null);
  const [session, setSession] = useState<LobbySession | null>(null);
  const [guests, setGuests] = useState<Guest[]>([]);
  const [isBusy, setBusy] = useState(false);
  const [isReady, setReady] = useState(false);
  const [error, setError] = useState('');

  const readSnapshot = useCallback(async () => {
    const response = await fetch(`/api/lobby/${sessionId}`, { cache: 'no-store' });
    const body = (await response.json()) as Partial<JoinResult> & { error?: string };
    if (!response.ok) throw new Error(body.error || ru.lobby.updateRoomError);
    if (body.session) setSession(body.session);
    if (body.participant?.role === 'agent') setAgent(body.participant as JoinedAgent);
    if (body.guests) setGuests(body.guests);
    return body;
  }, [sessionId]);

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
        body: JSON.stringify({ sessionId, displayName }),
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
      setName(result.participant.display_name);
      window.localStorage.setItem(storageKey(sessionId), result.participant.display_name);
    },
    [sessionId],
  );

  useEffect(() => {
    const savedName = window.localStorage.getItem(storageKey(sessionId));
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
  }, [joinLobby, readSnapshot, sessionId]);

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
        <section className="lobby-card agent-card">
          <div className="lobby-brand-icon">
            <span>☕</span>
          </div>
          <p className="eyebrow">{ru.lobby.youAreHelper}</p>
          <h1>{ru.lobby.greeting(agent.display_name)}</h1>
          <p className="lobby-copy">{ru.lobby.rememberEmoji}</p>
          <div className="agent-code-card">
            <span className="agent-identity-emoji" role="img" aria-label={agent.helper_slug}>
              {agent.helper_emoji}
            </span>
          </div>
          {session?.phase === 'started' ? (
            <div className="agent-status-note">{ru.lobby.startedNote}</div>
          ) : (
            <div className="agent-status-note">{ru.lobby.waitingNote}</div>
          )}
          <div className="agent-roster-summary">
            <Users size={18} />
            <span>{ru.lobby.joinCount(guests.length, 9)}</span>
          </div>
        </section>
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
              placeholder={ru.lobby.namePlaceholder}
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
        <p className="lobby-footnote">{ru.lobby.helperIdentityNote}</p>
      </section>
    </main>
  );
}
