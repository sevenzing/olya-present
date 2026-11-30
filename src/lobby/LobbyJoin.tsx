'use client';

import { useCallback, useEffect, useState } from 'react';
import { BadgeCheck, Users } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/src/server/supabase/browser';
import type { Guest, JoinedAgent, LobbySession } from './types';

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
    if (!response.ok) throw new Error(body.error || 'Не удалось обновить лобби.');
    if (body.session) setSession(body.session);
    if (body.participant?.role === 'agent') setAgent(body.participant as JoinedAgent);
    if (body.guests) setGuests(body.guests);
  }, [sessionId]);

  const joinLobby = useCallback(
    async (displayName: string) => {
      const supabase = getSupabaseBrowserClient();
      const { data: current } = await supabase.auth.getUser();
      if (!current.user) {
        const { error: signInError } = await supabase.auth.signInAnonymously();
        if (signInError) throw new Error('Не получилось подключиться. Попробуйте ещё раз.');
      }

      const response = await fetch('/api/lobby/join', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sessionId, displayName }),
      });
      const body = (await response.json()) as Partial<JoinResult> & { error?: string };
      if (!response.ok) throw new Error(body.error || 'Не удалось войти в лобби.');
      if (!body.session || !body.participant || !body.guests) {
        throw new Error('Не удалось загрузить данные агента.');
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
        setError(joinError instanceof Error ? joinError.message : 'Не удалось вернуться в лобби.');
      });
    } else {
      void readSnapshot().catch((snapshotError) => {
        setError(snapshotError instanceof Error ? snapshotError.message : 'Лобби не найдено.');
      });
    }
  }, [joinLobby, readSnapshot, sessionId]);

  useEffect(() => {
    if (!agent || !session || session.phase !== 'lobby') return;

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
      setError(joinError instanceof Error ? joinError.message : 'Не удалось войти в лобби.');
    } finally {
      setBusy(false);
    }
  };

  if (!isReady) {
    return (
      <main className="lobby-screen">
        <div className="lobby-loading">Подключаемся…</div>
      </main>
    );
  }

  if (agent) {
    return (
      <main className="lobby-screen lobby-mobile-screen">
        <section className="lobby-card agent-card">
          <div className="lobby-brand-icon">
            <span>☕</span>
          </div>
          <p className="eyebrow">Ты в команде</p>
          <h1>Привет, {agent.display_name}!</h1>
          <p className="lobby-copy">Твой агентский номер:</p>
          <div className="agent-code-card">
            <BadgeCheck size={22} />
            <strong>{agent.agent_code}</strong>
          </div>
          {session?.phase === 'started' ? (
            <div className="agent-status-note">
              Игра началась. Будь рядом с Олей — скоро понадобится твоя помощь.
            </div>
          ) : (
            <div className="agent-status-note">
              Ждём, пока вся команда соберётся. Оля пока не видит твоё задание.
            </div>
          )}
          <div className="agent-roster-summary">
            <Users size={18} />
            <span>В команде {guests.length} из 9 агентов</span>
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
        <p className="eyebrow">Олин домашний квест</p>
        <h1>Присоединиться к игре</h1>
        <p className="lobby-copy">Введи имя, чтобы стать агентом команды.</p>
        <form className="lobby-form" onSubmit={submit}>
          <label>
            Как тебя зовут?
            <input
              autoComplete="name"
              maxLength={40}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Например, Наташа"
              required
            />
          </label>
          {error && (
            <p className="lobby-error" role="alert">
              {error}
            </p>
          )}
          <button className="lobby-primary-button" disabled={isBusy || !name.trim()} type="submit">
            {isBusy ? 'Входим…' : 'Войти'}
          </button>
        </form>
        <p className="lobby-footnote">После входа номер агента появится здесь.</p>
      </section>
    </main>
  );
}
