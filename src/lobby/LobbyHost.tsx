'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useState } from 'react';
import { QrCode, Users, LogOut, Sparkles } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { getSupabaseBrowserClient } from '@/src/server/supabase/browser';
import type { LobbySession, LobbySnapshot } from './types';

const PrototypeGame = dynamic(() => import('../App'), {
  ssr: false,
  loading: () => <div className="scene-loading">Загружаем квартиру…</div>,
});

const emptyLobby: LobbySnapshot = { session: null, guests: [] };

async function readResponse(response: Response) {
  const body = (await response.json()) as { error?: string } & LobbySnapshot;
  if (!response.ok) throw new Error(body.error || 'Не удалось выполнить действие.');
  return body;
}

export function LobbyHost() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [lobby, setLobby] = useState<LobbySnapshot>(emptyLobby);
  const [isChecking, setChecking] = useState(true);
  const [isSignedIn, setSignedIn] = useState(false);
  const [isBusy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [origin, setOrigin] = useState('');

  const refreshLobby = useCallback(async () => {
    const response = await fetch('/api/lobby', { cache: 'no-store' });
    const nextLobby = await readResponse(response);
    setSignedIn(true);
    setLobby(nextLobby);
  }, []);

  useEffect(() => {
    setOrigin(window.location.origin);

    fetch('/api/lobby', { cache: 'no-store' })
      .then(readResponse)
      .then((nextLobby) => {
        setSignedIn(true);
        setLobby(nextLobby);
      })
      .catch(() => {})
      .finally(() => setChecking(false));
  }, []);

  useEffect(() => {
    if (!lobby.session || lobby.session.phase !== 'lobby') return;

    const supabase = getSupabaseBrowserClient();
    const channel = supabase
      .channel(`session:${lobby.session.id}:public`, { config: { private: true } })
      .on('broadcast', { event: 'lobby_changed' }, () => void refreshLobby())
      .subscribe();
    const refreshInterval = window.setInterval(() => void refreshLobby(), 5000);

    return () => {
      window.clearInterval(refreshInterval);
      void supabase.removeChannel(channel);
    };
  }, [lobby.session, refreshLobby]);

  const signIn = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError('');

    try {
      const supabase = getSupabaseBrowserClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError) throw new Error('Не получилось войти. Проверьте почту и пароль.');
      await refreshLobby();
      setPassword('');
    } catch (signInError) {
      setError(signInError instanceof Error ? signInError.message : 'Не получилось войти.');
    } finally {
      setBusy(false);
    }
  };

  const createLobby = async () => {
    setBusy(true);
    setError('');

    try {
      const nextLobby = await readResponse(
        await fetch('/api/lobby', { method: 'POST', cache: 'no-store' }),
      );
      setSignedIn(true);
      setLobby(nextLobby);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Не удалось создать лобби.');
    } finally {
      setBusy(false);
    }
  };

  const startGame = async () => {
    if (!lobby.session) return;
    setBusy(true);
    setError('');

    try {
      const body = (await readResponse(
        await fetch('/api/lobby/start', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ sessionId: lobby.session.id }),
        }),
      )) as { session: LobbySession };
      setLobby((current) => ({ ...current, session: body.session }));
    } catch (startError) {
      setError(startError instanceof Error ? startError.message : 'Не удалось начать игру.');
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    await getSupabaseBrowserClient().auth.signOut();
    setSignedIn(false);
    setLobby(emptyLobby);
    setError('');
  };

  if (lobby.session?.phase === 'started') return <PrototypeGame />;

  if (isChecking) {
    return (
      <main className="lobby-screen">
        <div className="lobby-loading">Открываем лобби…</div>
      </main>
    );
  }

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    return (
      <main className="lobby-screen">
        <section className="lobby-card lobby-message-card">
          <div className="lobby-brand-icon">
            <span>☕</span>
          </div>
          <p className="eyebrow">Олин домашний квест</p>
          <h1>Лобби скоро откроется</h1>
          <p className="lobby-copy">Подключение к игровой сессии ещё не настроено.</p>
        </section>
      </main>
    );
  }

  if (!isSignedIn) {
    return (
      <main className="lobby-screen">
        <section className="lobby-card host-entry-card">
          <div className="lobby-brand-icon">
            <span>☕</span>
          </div>
          <p className="eyebrow">Олин домашний квест</p>
          <h1>Комната ведущего</h1>
          <p className="lobby-copy">Войдите, чтобы собрать друзей в лобби.</p>

          <form className="lobby-form" onSubmit={signIn}>
            <label>
              Почта
              <input
                autoComplete="username"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>
            <label>
              Пароль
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
            <button className="lobby-primary-button" disabled={isBusy} type="submit">
              {isBusy ? 'Входим…' : 'Войти'}
            </button>
          </form>
        </section>
      </main>
    );
  }

  if (!lobby.session) {
    return (
      <main className="lobby-screen">
        <section className="lobby-card host-entry-card">
          <div className="lobby-brand-icon">
            <span>☕</span>
          </div>
          <p className="eyebrow">Олин домашний квест</p>
          <h1>Готовы собрать команду?</h1>
          <p className="lobby-copy">Создайте лобби и покажите друзьям QR-код.</p>
          <button className="lobby-primary-button" disabled={isBusy} onClick={createLobby}>
            Создать лобби
          </button>
          <button className="lobby-text-button" onClick={signOut}>
            Выйти из аккаунта
          </button>
        </section>
      </main>
    );
  }

  const joinUrl = `${origin}/join/${lobby.session.id}`;

  return (
    <main className="lobby-screen lobby-screen-room">
      <header className="lobby-topbar">
        <div className="lobby-title-lockup">
          <div className="lobby-brand-icon small">
            <span>☕</span>
          </div>
          <div>
            <p className="eyebrow">День рождения Оли</p>
            <h1>Команда собирается</h1>
          </div>
        </div>
        <button className="lobby-icon-button" onClick={signOut} aria-label="Выйти из аккаунта">
          <LogOut size={20} />
        </button>
      </header>

      <section className="lobby-layout">
        <article className="lobby-card lobby-invite-card">
          <div className="lobby-section-icon">
            <QrCode size={22} />
          </div>
          <p className="eyebrow">Пусть друзья присоединяются</p>
          <h2>Сканируйте QR-код</h2>
          <p className="lobby-copy">Откройте камеру телефона и наведите её на код.</p>
          <div className="lobby-qr-frame">
            {origin && <QRCodeSVG value={joinUrl} size={216} level="M" includeMargin />}
          </div>
          <div className="lobby-link-box">
            <span>Ссылка для входа</span>
            <strong>{joinUrl}</strong>
          </div>
        </article>

        <article className="lobby-card lobby-roster-card">
          <div className="lobby-roster-heading">
            <div className="lobby-section-icon">
              <Users size={22} />
            </div>
            <div>
              <p className="eyebrow">На месте</p>
              <h2>{lobby.guests.length} / 9 агентов</h2>
            </div>
          </div>
          <div className="lobby-guest-list" aria-live="polite">
            {lobby.guests.length ? (
              lobby.guests.map((guest) => (
                <div className="lobby-guest-row" key={guest.id}>
                  <span className="lobby-guest-number">
                    {String(guest.join_order).padStart(2, '0')}
                  </span>
                  <span className="lobby-guest-name">{guest.display_name}</span>
                  <span className="lobby-agent-code">{guest.agent_code}</span>
                </div>
              ))
            ) : (
              <div className="lobby-empty-state">
                <div className="lobby-empty-sparkle">
                  <Sparkles size={24} />
                </div>
                <p>Пока никто не вошёл</p>
                <span>Гости появятся здесь после регистрации.</span>
              </div>
            )}
          </div>
          <div className="lobby-host-footer">
            {error && (
              <p className="lobby-error" role="alert">
                {error}
              </p>
            )}
            <p>Можно начинать, когда команда будет готова.</p>
            <button
              className="lobby-primary-button"
              disabled={isBusy || lobby.guests.length === 0}
              onClick={startGame}
            >
              {isBusy ? 'Запускаем…' : 'Начать игру'}
            </button>
            {lobby.guests.length === 0 && (
              <span className="lobby-button-hint">Нужен хотя бы один агент</span>
            )}
          </div>
        </article>
      </section>
    </main>
  );
}
