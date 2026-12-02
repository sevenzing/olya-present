'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useState } from 'react';
import { QrCode, Users, LogOut, Sparkles, Copy, Check } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { getSupabaseBrowserClient } from '@/src/server/supabase/browser';
import { ru } from '@/src/config/locale';
import { FinishedRoom } from './FinishedRoom';
import type { LobbySession, LobbySnapshot } from './types';

const PrototypeGame = dynamic(() => import('../App'), {
  ssr: false,
  loading: () => <div className="scene-loading">{ru.app.loadingApartment}</div>,
});

const emptyLobby: LobbySnapshot = { session: null, guests: [] };

async function readResponse(response: Response) {
  const body = (await response.json()) as { error?: string } & LobbySnapshot;
  if (!response.ok) throw new Error(body.error || ru.lobby.genericActionError);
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
  const [isLinkCopied, setLinkCopied] = useState(false);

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
    if (!lobby.session || lobby.session.phase === 'finished') return;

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
      if (signInError) throw new Error(ru.lobby.signInError);
      await refreshLobby();
      setPassword('');
    } catch (signInError) {
      setError(signInError instanceof Error ? signInError.message : ru.lobby.genericSignInError);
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
      setError(createError instanceof Error ? createError.message : ru.lobby.createError);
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
      setError(startError instanceof Error ? startError.message : ru.lobby.startError);
    } finally {
      setBusy(false);
    }
  };

  const finishGame = async () => {
    if (!lobby.session) return;
    const response = await fetch('/api/lobby/finish', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sessionId: lobby.session.id }),
    });
    const body = (await readResponse(response)) as { session: LobbySession };
    setLobby((current) => ({ ...current, session: body.session }));
  };

  const signOut = async () => {
    await getSupabaseBrowserClient().auth.signOut();
    setSignedIn(false);
    setLobby(emptyLobby);
    setError('');
  };

  const copyJoinUrl = async () => {
    await navigator.clipboard.writeText(joinUrl);
    setLinkCopied(true);
    window.setTimeout(() => setLinkCopied(false), 1600);
  };

  if (lobby.session?.phase === 'started') {
    return <PrototypeGame onEndGame={finishGame} liveSessionId={lobby.session.id} />;
  }

  if (isChecking) {
    return (
      <main className="lobby-screen">
        <div className="lobby-loading">{ru.lobby.loading}</div>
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
          <p className="eyebrow">{ru.lobby.brand}</p>
          <h1>{ru.lobby.notConfiguredTitle}</h1>
          <p className="lobby-copy">{ru.lobby.notConfiguredText}</p>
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
          <p className="eyebrow">{ru.lobby.brand}</p>
          <h1>{ru.lobby.hostRoom}</h1>
          <p className="lobby-copy">{ru.lobby.hostLoginIntro}</p>

          <form className="lobby-form" onSubmit={signIn}>
            <label>
              {ru.lobby.email}
              <input
                autoComplete="username"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>
            <label>
              {ru.lobby.password}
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
              {isBusy ? ru.lobby.signingIn : ru.lobby.signIn}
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
          <p className="eyebrow">{ru.lobby.brand}</p>
          <h1>{ru.lobby.createTitle}</h1>
          <p className="lobby-copy">{ru.lobby.createText}</p>
          <button className="lobby-primary-button" disabled={isBusy} onClick={createLobby}>
            {ru.lobby.createRoom}
          </button>
          <button className="lobby-text-button" onClick={signOut}>
            {ru.lobby.signOut}
          </button>
        </section>
      </main>
    );
  }

  if (lobby.session.phase === 'finished') {
    return (
      <FinishedRoom
        isHost
        isBusy={isBusy}
        error={error}
        onCreateRoom={createLobby}
        onSignOut={signOut}
      />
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
            <p className="eyebrow">{ru.lobby.birthday}</p>
            <h1>{ru.lobby.gathering}</h1>
          </div>
        </div>
        <button
          className="lobby-icon-button lobby-signout"
          onClick={signOut}
          aria-label={ru.lobby.signOut}
          title={ru.lobby.signOut}
        >
          <LogOut size={20} />
        </button>
      </header>

      <section className="lobby-layout">
        <article className="lobby-card lobby-invite-card">
          <div className="lobby-section-icon">
            <QrCode size={22} />
          </div>
          <p className="eyebrow">{ru.lobby.inviteEyebrow}</p>
          <h2>{ru.lobby.qrTitle}</h2>
          <p className="lobby-copy">{ru.lobby.qrDescription}</p>
          <div className="lobby-qr-frame">
            {origin && <QRCodeSVG value={joinUrl} size={216} level="M" includeMargin />}
          </div>
          <div className="lobby-link-box">
            <span>{ru.lobby.joinLink}</span>
            <div className="lobby-link-row">
              <input
                aria-label={ru.lobby.joinLink}
                readOnly
                value={joinUrl}
                onFocus={(event) => event.currentTarget.select()}
              />
              <button
                className="lobby-copy-link"
                type="button"
                onClick={copyJoinUrl}
                aria-label={isLinkCopied ? ru.lobby.copied : ru.lobby.copyLink}
                title={isLinkCopied ? ru.lobby.copied : ru.lobby.copyLink}
              >
                {isLinkCopied ? <Check size={16} /> : <Copy size={16} />}
              </button>
            </div>
          </div>
        </article>

        <article className="lobby-card lobby-roster-card">
          <div className="lobby-roster-heading">
            <div className="lobby-section-icon">
              <Users size={22} />
            </div>
            <div>
              <p className="eyebrow">{ru.lobby.rosterEyebrow}</p>
              <h2>{ru.lobby.helpersCount(lobby.guests.length, 9)}</h2>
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
                  <span
                    className="lobby-helper-emoji"
                    role="img"
                    aria-label={guest.helper_slug}
                    title={guest.helper_slug}
                  >
                    {guest.helper_emoji}
                  </span>
                </div>
              ))
            ) : (
              <div className="lobby-empty-state">
                <div className="lobby-empty-sparkle">
                  <Sparkles size={24} />
                </div>
                <p>{ru.lobby.nobodyJoined}</p>
                <span>{ru.lobby.guestsWillAppear}</span>
              </div>
            )}
          </div>
          <div className="lobby-host-footer">
            {error && (
              <p className="lobby-error" role="alert">
                {error}
              </p>
            )}
            <p>{ru.lobby.startWhenReady}</p>
            <button
              className="lobby-primary-button"
              disabled={isBusy || lobby.guests.length === 0}
              onClick={startGame}
            >
              {isBusy ? ru.lobby.starting : ru.lobby.start}
            </button>
            {lobby.guests.length === 0 && (
              <span className="lobby-button-hint">{ru.lobby.needOneHelper}</span>
            )}
          </div>
        </article>
      </section>
    </main>
  );
}
