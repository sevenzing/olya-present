'use client';

import { Minus, Plus, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import App from '@/src/App';
import { AgentPhone } from '@/src/lobby/AgentPhone';
import { QUEST_IDS } from '@/src/game/quest-assignment';
import { ru } from '@/src/config/locale';

type TestHelper = {
  id: string;
  display_name: string;
  helper_slug: string;
  helper_emoji: string;
};

type TestRoomState = {
  session: { id: string; intro_complete: boolean };
  guests: TestHelper[];
  assignmentsByParticipant: Record<string, string[]>;
};

const questTitles: Record<(typeof QUEST_IDS)[number], string> = {
  'guitar-stickers': 'Наклейки на гитаре',
  'painting-brown-objects': 'Коричневые объекты на картине',
  'notebook-code': 'Код в открытой тетради',
  'phone-telegram-bio': 'Код в Telegram bio',
  'connect-four-red-counters': 'Красные фишки Connect Four',
  'red-book-last-page': 'Последняя страница красной книги',
  'laptop-pinned-messages': 'Закреплённые сообщения',
  'laptop-phone-number': 'Номер телефона Оли',
  'pill-time': 'Время приёма таблеток',
  'washing-machine-maze': 'Лабиринт',
  'exercise-book-question': 'Вопрос из тетради',
  'chicken-betrayal': 'Куриное предательство',
  'toaster-time-machine': 'Сломанная машина времени',
};

export function MockPage() {
  const [helperCount, setHelperCount] = useState(3);
  const [room, setRoom] = useState<TestRoomState | null>(null);
  const [introComplete, setIntroComplete] = useState(false);
  const [isLoading, setLoading] = useState(true);
  const [isSaving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [restartSignal, setRestartSignal] = useState(0);
  const [skipOpeningSignal, setSkipOpeningSignal] = useState(0);

  const loadRoom = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/test-room', { cache: 'no-store' });
      const result = (await response.json()) as { testRoom?: TestRoomState | null; error?: string };
      if (!response.ok) throw new Error(result.error || ru.testRoom.loadError);
      setRoom(result.testRoom ?? null);
      setIntroComplete(false);
      setSkipOpeningSignal(0);
      if (result.testRoom) setHelperCount(result.testRoom.guests.length);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : ru.testRoom.loadError);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRoom();
  }, [loadRoom]);

  useEffect(() => {
    if (!room || introComplete) return;

    let active = true;
    let introIsPending = false;
    const refreshIntroState = async () => {
      try {
        const response = await fetch('/api/test-room', { cache: 'no-store' });
        if (!response.ok) return;
        const result = (await response.json()) as { testRoom?: TestRoomState | null };
        if (!active || result.testRoom?.session.id !== room.session.id) return;
        if (!result.testRoom.session.intro_complete) {
          introIsPending = true;
        } else if (introIsPending) {
          setIntroComplete(true);
        }
      } catch {
        // Keep helper screens closed until the room state can be refreshed.
      }
    };

    void refreshIntroState();
    const timer = window.setInterval(() => void refreshIntroState(), 2000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [introComplete, room]);

  const startTest = async () => {
    setSaving(true);
    setError('');
    try {
      const response = await fetch('/api/test-room', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ helperCount }),
      });
      const result = (await response.json()) as { testRoom?: TestRoomState; error?: string };
      if (!response.ok || !result.testRoom) throw new Error(result.error || ru.testRoom.setupError);
      setRoom(result.testRoom);
      setIntroComplete(false);
      setHelperCount(result.testRoom.guests.length);
      setSkipOpeningSignal(0);
      setRestartSignal((value) => value + 1);
    } catch (startError) {
      setError(startError instanceof Error ? startError.message : ru.testRoom.setupError);
    } finally {
      setSaving(false);
    }
  };

  const skipDialogue = async () => {
    if (!room || introComplete || isSaving) return;

    setSaving(true);
    setError('');
    try {
      const response = await fetch('/api/lobby/intro-state', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sessionId: room.session.id, introComplete: true }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error || ru.testRoom.skipDialogueError);

      setIntroComplete(true);
      setSkipOpeningSignal((value) => value + 1);
    } catch (skipError) {
      setError(skipError instanceof Error ? skipError.message : ru.testRoom.skipDialogueError);
    } finally {
      setSaving(false);
    }
  };

  if (isLoading) return <main className="test-room-message">{ru.testRoom.loading}</main>;

  if (!room) {
    return (
      <main className="test-room-setup">
        <section className="lobby-card">
          <p className="eyebrow">РЕЖИМ РАЗРАБОТКИ</p>
          <h1>{ru.testRoom.title}</h1>
          <p className="lobby-copy">{ru.testRoom.subtitle}</p>
          <div className="test-room-count-control">
            <span>{ru.testRoom.helperCount}</span>
            <button
              type="button"
              aria-label="Убрать помощника"
              disabled={helperCount <= 1 || isSaving}
              onClick={() => setHelperCount((count) => Math.max(1, count - 1))}
            >
              <Minus size={17} />
            </button>
            <strong>{helperCount}</strong>
            <button
              type="button"
              aria-label="Добавить помощника"
              disabled={helperCount >= 9 || isSaving}
              onClick={() => setHelperCount((count) => Math.min(9, count + 1))}
            >
              <Plus size={17} />
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
          <button
            className="lobby-primary-button"
            type="button"
            onClick={startTest}
            disabled={isSaving}
          >
            {isSaving ? ru.lobby.connecting : ru.testRoom.create}
          </button>
        </section>
      </main>
    );
  }

  return (
    <div className="mock-layout">
      <section className="mock-player-pane" aria-label="Экран Оли">
        <App
          embedded
          restartSignal={restartSignal}
          skipOpeningSignal={skipOpeningSignal}
          liveSessionId={room.session.id}
        />
      </section>

      <aside className="mock-phones-pane" aria-label="Телефоны помощников">
        <header className="mock-toolbar">
          <div>
            <p className="eyebrow">РЕЖИМ РАЗРАБОТКИ</p>
            <h1>{ru.testRoom.title}</h1>
            <span>{ru.testRoom.subtitle}</span>
            <div className="mock-tools">
              <strong>{ru.testRoom.tools}</strong>
              <button
                className="mock-tool-button"
                data-testid="skip-dialogue"
                type="button"
                onClick={skipDialogue}
                disabled={introComplete || isSaving}
              >
                {introComplete ? ru.testRoom.dialogueCompleted : ru.testRoom.skipDialogue}
              </button>
            </div>
          </div>
          <div className="mock-actions">
            <div className="mock-count-control" aria-label={ru.testRoom.helperCount}>
              <button
                type="button"
                aria-label="Убрать помощника"
                disabled={helperCount <= 1 || isSaving}
                onClick={() => setHelperCount((count) => Math.max(1, count - 1))}
              >
                <Minus size={17} />
              </button>
              <button
                type="button"
                aria-label="Добавить помощника"
                disabled={helperCount >= 9 || isSaving}
                onClick={() => setHelperCount((count) => Math.min(9, count + 1))}
              >
                <Plus size={17} />
              </button>
            </div>
            <button className="mock-restart" type="button" onClick={startTest} disabled={isSaving}>
              <RotateCcw size={16} />
              <span>{ru.testRoom.restart}</span>
            </button>
          </div>
        </header>

        {error && (
          <p className="test-room-error" role="alert">
            {error}
          </p>
        )}
        <div className="mock-phone-grid">
          {room.guests.map((helper) => {
            const assignments = room.assignmentsByParticipant[helper.id] ?? [];
            return (
              <article className="mock-phone" key={helper.id}>
                <div className="mock-phone-topline">
                  <span>{helper.helper_emoji} · ПОМОЩНИК</span>
                  <span className="mock-phone-dot" aria-label="Подключён" />
                </div>
                <AgentPhone
                  displayName={helper.display_name}
                  helperSlug={helper.helper_slug}
                  helperEmoji={helper.helper_emoji}
                  phase={introComplete ? 'started' : 'opening'}
                  guestCount={room.guests.length}
                  sessionId={room.session.id}
                  testParticipantId={helper.id}
                />
                {introComplete && (
                  <div className="mock-assignment-list">
                    <p>Задания, которые можно открыть этим кодом</p>
                    <ol>
                      {assignments.map((questId) => (
                        <li key={questId}>
                          {questTitles[questId as keyof typeof questTitles] ?? questId}
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </aside>
    </div>
  );
}
