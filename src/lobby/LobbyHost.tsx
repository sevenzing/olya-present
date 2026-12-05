'use client';

import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, QrCode, Sparkles, Users } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { getSupabaseBrowserClient } from '@/src/server/supabase/browser';
import { ru } from '@/src/config/locale';
import { FinishedRoom } from './FinishedRoom';
import type { LobbySession, LobbySnapshot } from './types';
import { GameMusicPlayer, type GameMusicControls } from '@/src/ui/GameMusicPlayer';

const PrototypeGame = dynamic(() => import('../App'), {
  ssr: false,
  loading: () => <div className="scene-loading">{ru.app.loadingApartment}</div>,
});

type PublicLobbySnapshot = LobbySnapshot & { isOwner: boolean };
const emptyLobby: PublicLobbySnapshot = { session: null, guests: [], isOwner: false };

async function readResponse(response: Response) {
  const body = (await response.json()) as { error?: string } & PublicLobbySnapshot;
  if (!response.ok) throw new Error(body.error || ru.lobby.genericActionError);
  return body;
}

async function ensureUser() {
  const supabase = getSupabaseBrowserClient();
  const { data } = await supabase.auth.getSession();
  if (data.session) return;

  const { data: anonymous, error } = await supabase.auth.signInAnonymously();
  if (error || !anonymous.user) throw new Error(ru.lobby.sessionSetupError);
}

export function LobbyHost({ publicId }: { publicId?: string }) {
  const router = useRouter();
  const [lobby, setLobby] = useState<PublicLobbySnapshot>(emptyLobby);
  const [isChecking, setChecking] = useState(true);
  const [isBusy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [origin, setOrigin] = useState('');
  const [isConfigured, setConfigured] = useState(true);
  const [isLinkCopied, setLinkCopied] = useState(false);
  const [rooms, setRooms] = useState<LobbySession[]>([]);
  const musicControls = useRef<GameMusicControls | null>(null);
  const registerMusicControls = useCallback((controls: GameMusicControls) => {
    musicControls.current = controls;
  }, []);

  const refreshLobby = useCallback(async () => {
    await ensureUser();
    const response = await fetch(publicId ? `/api/lobby/${publicId}?host=1` : '/api/lobby', {
      cache: 'no-store',
    });
    if (!publicId) {
      const body = (await response.json()) as { rooms?: LobbySession[]; error?: string };
      if (!response.ok) throw new Error(body.error || ru.lobby.genericActionError);
      setRooms(body.rooms ?? []);
      return;
    }
    const nextLobby = await readResponse(response);
    setLobby((current) =>
      current.session?.phase === 'finished' && !nextLobby.session ? current : nextLobby,
    );
  }, [publicId]);

  useEffect(() => {
    setOrigin(window.location.origin);
    setConfigured(
      Boolean(
        process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      ),
    );
    refreshLobby()
      .catch((loadError) =>
        setError(loadError instanceof Error ? loadError.message : ru.lobby.connectError),
      )
      .finally(() => setChecking(false));
  }, [refreshLobby]);

  useEffect(() => {
    if (!publicId) {
      const refreshInterval = window.setInterval(() => void refreshLobby(), 5000);
      return () => window.clearInterval(refreshInterval);
    }
    if (!lobby.session || !lobby.isOwner || lobby.session.phase === 'finished') return;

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
  }, [lobby.isOwner, lobby.session, publicId, refreshLobby]);

  const createLobby = async () => {
    musicControls.current?.start();
    setBusy(true);
    setError('');

    try {
      await ensureUser();
      const nextLobby = await readResponse(
        await fetch('/api/lobby', { method: 'POST', cache: 'no-store' }),
      );
      if (nextLobby.session?.public_id) {
        router.push(`/play/${nextLobby.session.public_id}`);
      }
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
      await musicControls.current?.fadeOut();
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

  const copyJoinUrl = async () => {
    await navigator.clipboard.writeText(joinUrl);
    setLinkCopied(true);
    window.setTimeout(() => setLinkCopied(false), 1600);
  };

  if (publicId && lobby.session?.phase === 'started' && lobby.isOwner) {
    return <PrototypeGame onEndGame={finishGame} liveSessionId={lobby.session.id} />;
  }

  if (publicId && lobby.session?.phase === 'finished' && lobby.isOwner) {
    return (
      <FinishedRoom isHost isBusy={isBusy} error={error} onCreateRoom={() => void createLobby()} />
    );
  }

  if (isChecking) {
    return (
      <main className="lobby-screen">
        <div className="lobby-loading">{ru.lobby.loading}</div>
      </main>
    );
  }

  if (!isConfigured) {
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

  if (!publicId) {
    return (
      <main className="lobby-screen">
        <GameMusicPlayer
          autoPlay={false}
          className="game-music-player-host-entry"
          mode="lobby"
          onRegisterControls={registerMusicControls}
        />
        <section className="lobby-card host-entry-card">
          <div className="lobby-brand-icon">
            <span>☕</span>
          </div>
          <p className="eyebrow">{ru.lobby.birthday}</p>
          <h1>{ru.lobby.createTitle}</h1>
          {rooms.length > 0 && (
            <div className="lobby-guest-list" aria-label="Активные комнаты">
              {rooms.map((room) => (
                <a className="lobby-guest-row" key={room.id} href={`/play/${room.public_id}`}>
                  <span>
                    {ru.admin.createdAt(new Date(room.created_at).toLocaleString('ru-RU'))}
                  </span>
                  <span>{room.public_id}</span>
                </a>
              ))}
            </div>
          )}
          {error && (
            <p className="lobby-error" role="alert">
              {error}
            </p>
          )}
          <button
            className="lobby-primary-button"
            data-testid="create-room-button"
            disabled={isBusy}
            onClick={createLobby}
          >
            {isBusy ? ru.lobby.creatingNewRoom : ru.lobby.createRoom}
          </button>
        </section>
      </main>
    );
  }

  if (!lobby.session || lobby.session.phase === 'finished') {
    return (
      <main className="lobby-screen">
        <div className="lobby-loading">{ru.lobby.roomNotFound}</div>
      </main>
    );
  }

  const joinUrl = `${origin}/join/${lobby.session.public_id}`;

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
        <GameMusicPlayer mode="lobby" onRegisterControls={registerMusicControls} />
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
              disabled={isBusy || !lobby.isOwner || lobby.guests.length === 0}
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
