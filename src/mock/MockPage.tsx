'use client';

import { Minus, Plus, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import App from '@/src/App';
import { AgentPhone } from '@/src/lobby/AgentPhone';
import { MOCK_KEY } from '@/src/game/storage';

const helpers = [
  { slug: 'unicorn', emoji: '🦄' },
  { slug: 'duck', emoji: '🦆' },
  { slug: 'frog', emoji: '🐸' },
  { slug: 'bunny', emoji: '🐰' },
  { slug: 'fox', emoji: '🦊' },
  { slug: 'fix', emoji: '🐠' },
  { slug: 'lion', emoji: '🦁' },
  { slug: 'whale', emoji: '🐳' },
  { slug: 'hedgehog', emoji: '🦔' },
];

export function MockPage() {
  const [phoneCount, setPhoneCount] = useState(3);
  const [restartSignal, setRestartSignal] = useState(0);

  const restart = () => {
    window.localStorage.removeItem(MOCK_KEY);
    setPhoneCount(3);
    setRestartSignal((value) => value + 1);
  };

  return (
    <div className="mock-layout">
      <section className="mock-player-pane" aria-label="Экран Оли">
        <App embedded restartSignal={restartSignal} storageKey={MOCK_KEY} />
      </section>

      <aside className="mock-phones-pane" aria-label="Телефоны помощников">
        <header className="mock-toolbar">
          <div>
            <p className="eyebrow">РЕЖИМ РАЗРАБОТКИ</p>
            <h1>Телефоны помощников</h1>
            <span>{phoneCount} из 9 подключено</span>
          </div>
          <div className="mock-actions">
            <div className="mock-count-control" aria-label="Количество телефонов">
              <button
                type="button"
                aria-label="Убрать телефон"
                title="Убрать телефон"
                disabled={phoneCount <= 1}
                onClick={() => setPhoneCount((count) => Math.max(1, count - 1))}
              >
                <Minus size={17} />
              </button>
              <button
                type="button"
                aria-label="Добавить телефон"
                title="Добавить телефон"
                disabled={phoneCount >= helpers.length}
                onClick={() => setPhoneCount((count) => Math.min(helpers.length, count + 1))}
              >
                <Plus size={17} />
              </button>
            </div>
            <button className="mock-restart" type="button" onClick={restart}>
              <RotateCcw size={16} />
              <span>Перезапустить</span>
            </button>
          </div>
        </header>

        <div className="mock-phone-grid">
          {helpers.slice(0, phoneCount).map((helper, index) => (
            <article className="mock-phone" key={helper.slug}>
              <div className="mock-phone-topline">
                <span>ТЕЛЕФОН {String(index + 1).padStart(2, '0')}</span>
                <span className="mock-phone-dot" aria-label="Подключён" />
              </div>
              <AgentPhone
                displayName={`Гость ${index + 1}`}
                helperSlug={helper.slug}
                helperEmoji={helper.emoji}
                phase="started"
                guestCount={phoneCount}
                assignmentCount={2}
              />
            </article>
          ))}
        </div>
      </aside>
    </div>
  );
}
