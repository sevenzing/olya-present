'use client';

import { useCallback, useEffect, useState } from 'react';
import { LogOut, LockKeyhole, Send, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { ru } from '@/src/config/locale';
import type { DialogueSpeech } from '@/src/config/dialogue-types';
import { getSupabaseBrowserClient } from '@/src/server/supabase/browser';

type AdminQuest = {
  id: string;
  title: string;
  reward: number;
  completed: boolean;
  answerLockSeconds: number;
  hints: { find: string; solve: string };
  helpers: { id: string; display_name: string; helper_emoji: string }[];
};

type AdminHelper = {
  id: string;
  display_name: string;
  helper_emoji: string;
  join_order: number;
  lockSeconds: number;
  quests: string[];
};

type AdminRoom = {
  id: string;
  public_id: string;
  phase: 'lobby' | 'started' | 'finished';
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
  coffee_brewed: boolean;
  ending_seen: boolean;
  quests: AdminQuest[];
  helpers: AdminHelper[];
  beanCount: number;
  beanTotal: number;
};

type Preset = { id: string; title: string; lines: DialogueSpeech[] };
type RoomListItem = Pick<
  AdminRoom,
  'id' | 'public_id' | 'phase' | 'created_at' | 'started_at' | 'finished_at'
>;

const genericError = 'Unexpected admin error.';

async function readJson(response: Response) {
  const body = (await response.json().catch(() => null)) as { error?: string } | null;
  if (!response.ok) {
    throw new Error(body?.error || `Request failed with HTTP ${response.status}.`);
  }
  return body ?? {};
}

export function AdminDashboard({ publicId }: { publicId?: string }) {
  const [isChecking, setChecking] = useState(true);
  const [isConfigured, setConfigured] = useState(false);
  const [isAuthenticated, setAuthenticated] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [room, setRoom] = useState<AdminRoom | null>(null);
  const [rooms, setRooms] = useState<RoomListItem[]>([]);
  const [messages, setMessages] = useState<Preset[]>([]);
  const [error, setError] = useState('');
  const [busyAction, setBusyAction] = useState('');
  const [customText, setCustomText] = useState('');

  const refreshSession = useCallback(async () => {
    const response = await fetch('/api/admin/session', { cache: 'no-store' });
    const body = (await readJson(response)) as { configured: boolean; authenticated: boolean };
    setConfigured(body.configured);
    setAuthenticated(body.authenticated);
  }, []);

  const refreshRoom = useCallback(async () => {
    if (!publicId) return;
    const response = await fetch(`/api/admin/current?publicId=${encodeURIComponent(publicId)}`, {
      cache: 'no-store',
    });
    if (response.status === 401) {
      setAuthenticated(false);
      throw new Error('Unauthorized. Sign in with the Supabase account configured for admin.');
    }
    const body = (await readJson(response)) as { room: AdminRoom | null; messages: Preset[] };
    setRoom(body.room);
    setMessages(body.messages);
  }, [publicId]);

  const refreshRooms = useCallback(async () => {
    const response = await fetch('/api/admin/rooms', { cache: 'no-store' });
    if (response.status === 401) {
      setAuthenticated(false);
      throw new Error('Unauthorized. Sign in with the Supabase account configured for admin.');
    }
    const body = (await readJson(response)) as { rooms: RoomListItem[] };
    setRooms(body.rooms);
  }, []);

  useEffect(() => {
    refreshSession()
      .catch((loadError) => setError(loadError instanceof Error ? loadError.message : genericError))
      .finally(() => setChecking(false));
  }, [refreshSession]);

  useEffect(() => {
    if (!isAuthenticated) return;

    let active = true;
    const refresh = async () => {
      try {
        if (publicId) await refreshRoom();
        else await refreshRooms();
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : genericError);
      }
    };

    void refresh();
    const timer = window.setInterval(() => void refresh(), publicId ? 2500 : 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [isAuthenticated, refreshRoom, refreshRooms, publicId]);

  const login = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusyAction('login');
    setError('');
    try {
      const { error: signInError } = await getSupabaseBrowserClient().auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError) throw signInError;
      const response = await fetch('/api/admin/session', { cache: 'no-store' });
      const session = (await readJson(response)) as { authenticated: boolean; error?: string };
      if (!session.authenticated) {
        await getSupabaseBrowserClient().auth.signOut();
        throw new Error(
          session.error || 'Supabase sign-in succeeded, but admin access was denied.',
        );
      }
      setPassword('');
      setAuthenticated(true);
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : genericError);
    } finally {
      setBusyAction('');
    }
  };

  const logout = async () => {
    await getSupabaseBrowserClient().auth.signOut();
    setAuthenticated(false);
    setRoom(null);
    setRooms([]);
  };

  const runCommand = async (action: string, values: Record<string, unknown> = {}) => {
    const targetRoomId = room?.id ?? values.sessionId;
    if (typeof targetRoomId !== 'string') return;
    if (action === 'finishRoom' && !window.confirm(ru.admin.confirmFinishRoom)) return;
    if (action === 'deleteRoom' && !window.confirm(ru.admin.confirmDeleteRoom)) return;
    setBusyAction(action + (typeof values.questId === 'string' ? values.questId : ''));
    setError('');
    try {
      await readJson(
        await fetch('/api/admin/command', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ...values, sessionId: targetRoomId, action }),
        }),
      );
      if (action === 'deleteRoom') {
        window.location.assign('/admin');
      } else if (publicId) {
        await refreshRoom();
      } else {
        await refreshRooms();
      }
    } catch (commandError) {
      setError(commandError instanceof Error ? commandError.message : genericError);
    } finally {
      setBusyAction('');
    }
  };

  const sendCustom = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = customText.trim();
    if (!text) {
      setError('Please enter a message before sending it.');
      return;
    }
    await runCommand('sendCustom', { text });
    setCustomText('');
  };

  if (isChecking) {
    return (
      <main className="admin-screen">
        <p>{ru.lobby.loading}</p>
      </main>
    );
  }

  if (!isConfigured) {
    return (
      <main className="admin-screen">
        <section className="admin-card admin-login-card">
          <LockKeyhole size={28} />
          <h1>{ru.admin.title}</h1>
          <p>Admin access is not configured. Set HOST_EMAIL in .env.local and restart Next.js.</p>
        </section>
      </main>
    );
  }

  if (!isAuthenticated) {
    return (
      <main className="admin-screen">
        <section className="admin-card admin-login-card">
          <LockKeyhole size={28} />
          <p className="eyebrow">{ru.lobby.brand}</p>
          <h1>{ru.admin.title}</h1>
          <form onSubmit={login}>
            <label>
              {ru.admin.emailPrompt}
              <input
                autoComplete="username"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>
            <label>
              {ru.admin.passwordPrompt}
              <input
                autoComplete="current-password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </label>
            {error && (
              <p className="lobby-error" role="alert">
                {error}
              </p>
            )}
            <button className="lobby-primary-button" disabled={busyAction === 'login'}>
              {busyAction === 'login' ? ru.lobby.signingIn : ru.admin.login}
            </button>
          </form>
        </section>
      </main>
    );
  }

  return (
    <main className="admin-screen admin-dashboard">
      <header className="admin-header">
        <div>
          <p className="eyebrow">{ru.lobby.birthday}</p>
          <h1>{publicId ? ru.admin.roomDetails : ru.admin.title}</h1>
        </div>
        <div className="admin-header-actions">
          {publicId && (
            <Link className="admin-back-link" href="/admin">
              {ru.admin.allRooms}
            </Link>
          )}
          <button
            className="admin-logout"
            onClick={() => void logout()}
            aria-label={ru.admin.logout}
          >
            <LogOut size={18} /> <span>{ru.admin.logout}</span>
          </button>
        </div>
      </header>

      {error && (
        <p className="admin-error" role="alert">
          {error}
        </p>
      )}
      {!publicId ? (
        rooms.length === 0 ? (
          <section className="admin-card admin-empty-card">
            <Sparkles size={25} />
            <h2>{ru.admin.noRooms}</h2>
            <p>{ru.admin.roomsIntro}</p>
          </section>
        ) : (
          <section className="admin-room-list">
            {rooms.map((item) => (
              <article className="admin-card admin-room-list-item" key={item.id}>
                <div>
                  <p className="eyebrow">
                    {item.phase === 'finished'
                      ? ru.admin.roomFinished
                      : item.phase === 'started'
                        ? ru.admin.roomStarted
                        : ru.admin.roomLobby}
                  </p>
                  <h2>{ru.admin.createdAt(new Date(item.created_at).toLocaleString('ru-RU'))}</h2>
                  <p>{item.public_id}</p>
                </div>
                <Link className="lobby-primary-button" href={`/admin/${item.public_id}`}>
                  {ru.admin.openRoom}
                </Link>
              </article>
            ))}
          </section>
        )
      ) : !room ? (
        <section className="admin-card admin-empty-card">
          <Sparkles size={25} />
          <h2>{ru.admin.roomNotFound}</h2>
        </section>
      ) : (
        <>
          <section className="admin-card admin-room-summary">
            <div>
              <p className="eyebrow">
                {room.phase === 'finished'
                  ? ru.admin.roomFinished
                  : room.phase === 'started'
                    ? ru.admin.roomStarted
                    : ru.admin.roomLobby}
              </p>
              <p>{ru.admin.createdAt(new Date(room.created_at).toLocaleString('ru-RU'))}</p>
              <h2>{ru.admin.beans(room.beanCount, room.beanTotal)}</h2>
            </div>
            <span className={`admin-room-status ${room.phase}`}>
              {room.phase === 'started' ? '● LIVE' : room.phase === 'lobby' ? '○ LOBBY' : '✓'}
            </span>
            <div className="admin-room-actions">
              {room.phase !== 'finished' ? (
                <button
                  className="admin-secondary-button"
                  disabled={busyAction === 'finishRoom'}
                  onClick={() => void runCommand('finishRoom')}
                >
                  {ru.admin.finishRoom}
                </button>
              ) : (
                <button
                  className="admin-secondary-button danger"
                  disabled={busyAction === 'deleteRoom'}
                  onClick={() => void runCommand('deleteRoom')}
                >
                  {ru.admin.deleteRoom}
                </button>
              )}
            </div>
          </section>

          <section className="admin-card">
            <h2>{ru.admin.helpers}</h2>
            {room.helpers.length === 0 ? (
              <p>{ru.lobby.nobodyJoined}</p>
            ) : (
              <div className="admin-helper-list">
                {room.helpers.map((helper) => (
                  <article className="admin-helper-row" key={helper.id}>
                    <span className="admin-helper-avatar">{helper.helper_emoji}</span>
                    <div className="admin-helper-details">
                      <strong>{helper.display_name}</strong>
                      <span>
                        {helper.quests
                          .map(
                            (questId) => room.quests.find((quest) => quest.id === questId)?.title,
                          )
                          .filter(Boolean)
                          .join(' · ') || '—'}
                      </span>
                      <span className={helper.lockSeconds > 0 ? 'admin-lock-state' : ''}>
                        {helper.lockSeconds > 0
                          ? ru.admin.lockedFor(helper.lockSeconds)
                          : ru.admin.helperAvailable}
                      </span>
                    </div>
                    {helper.lockSeconds > 0 && (
                      <button
                        className="admin-small-button"
                        disabled={
                          room.phase !== 'started' || busyAction === `clearHelperLock${helper.id}`
                        }
                        onClick={() => void runCommand('clearHelperLock', { helperId: helper.id })}
                      >
                        {ru.admin.clearLock}
                      </button>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="admin-section">
            <h2>{ru.admin.quests}</h2>
            <div className="admin-quest-list">
              {room.quests.map((quest) => {
                const action = quest.completed ? 'reopenQuest' : 'completeQuest';
                const actionKey = action + quest.id;
                return (
                  <article className="admin-card admin-quest-card" key={quest.id}>
                    <div className="admin-quest-heading">
                      <div>
                        <p className="eyebrow">
                          {quest.completed ? ru.admin.completed : ru.admin.available}
                        </p>
                        <h3>{quest.title}</h3>
                      </div>
                      <span className="admin-quest-reward">☕ {quest.reward}</span>
                    </div>
                    <p className="admin-quest-helpers">
                      {quest.helpers
                        .map((helper) => `${helper.helper_emoji} ${helper.display_name}`)
                        .join(' · ') || '—'}
                    </p>
                    {quest.answerLockSeconds > 0 && (
                      <div className="admin-lock-row">
                        <span>{ru.admin.lockedFor(quest.answerLockSeconds)}</span>
                        <button
                          className="admin-small-button"
                          disabled={
                            room.phase !== 'started' || busyAction === `clearQuestLock${quest.id}`
                          }
                          onClick={() => void runCommand('clearQuestLock', { questId: quest.id })}
                        >
                          {ru.admin.clearLock}
                        </button>
                      </div>
                    )}
                    <div className="admin-hint-actions">
                      <button
                        disabled={room.phase !== 'started' || busyAction === `sendHint${quest.id}`}
                        onClick={() =>
                          void runCommand('sendHint', { questId: quest.id, hintKind: 'find' })
                        }
                      >
                        {ru.admin.findHint}
                      </button>
                      <button
                        disabled={room.phase !== 'started' || busyAction === `sendHint${quest.id}`}
                        onClick={() =>
                          void runCommand('sendHint', { questId: quest.id, hintKind: 'solve' })
                        }
                      >
                        {ru.admin.solveHint}
                      </button>
                    </div>
                    <button
                      className="admin-quest-toggle"
                      disabled={room.phase !== 'started' || busyAction === actionKey}
                      onClick={() => void runCommand(action, { questId: quest.id })}
                    >
                      {busyAction === actionKey
                        ? '…'
                        : quest.completed
                          ? ru.admin.reopenQuest
                          : ru.admin.skipQuest(quest.reward)}
                    </button>
                  </article>
                );
              })}
            </div>
          </section>

          <section className="admin-card admin-message-card">
            <h2>{ru.admin.prepared}</h2>
            <div className="admin-preset-list">
              {messages.map((preset) => (
                <button
                  className="admin-preset-button"
                  key={preset.id}
                  disabled={room.phase !== 'started' || busyAction === 'sendPreset'}
                  onClick={() => void runCommand('sendPreset', { presetId: preset.id })}
                >
                  <span>{preset.title}</span>
                  <Send size={16} />
                </button>
              ))}
            </div>
            <form className="admin-custom-form" onSubmit={sendCustom}>
              <label>
                {ru.admin.sendCustom}
                <textarea
                  maxLength={500}
                  rows={3}
                  value={customText}
                  placeholder={ru.admin.customPlaceholder}
                  onChange={(event) => setCustomText(event.target.value)}
                />
              </label>
              <button
                className="lobby-primary-button"
                disabled={room.phase !== 'started' || busyAction === 'sendCustom'}
              >
                <Send size={16} /> {ru.admin.sendCustom}
              </button>
            </form>
          </section>

          <section className="admin-card admin-replay-card">
            <h2>Сцены</h2>
            <div>
              <button
                className="admin-secondary-button"
                disabled={room.phase !== 'started' || busyAction === 'replayOpening'}
                onClick={() => void runCommand('replayOpening')}
              >
                {ru.admin.replayOpening}
              </button>
              <button
                className="admin-secondary-button"
                disabled={
                  room.phase !== 'started' || !room.coffee_brewed || busyAction === 'replayEnding'
                }
                onClick={() => void runCommand('replayEnding')}
              >
                {ru.admin.replayEnding}
              </button>
            </div>
            {!room.coffee_brewed && <p>{ru.admin.coffeeNotReady}</p>}
          </section>
        </>
      )}
    </main>
  );
}
