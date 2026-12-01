'use client';

import { Minus, Plus, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import App from '@/src/App';
import { AgentPhone } from '@/src/lobby/AgentPhone';
import { MOCK_KEY } from '@/src/game/storage';
import {
  createQuestAssignments,
  HELPERS_PER_STANDARD_QUEST,
  QUEST_IDS,
} from '@/src/game/quest-assignment';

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
};

export function MockPage() {
  const [phoneCount, setPhoneCount] = useState(3);
  const [restartSignal, setRestartSignal] = useState(0);
  const [assignmentSeed, setAssignmentSeed] = useState(1337);

  const visibleHelpers = helpers.slice(0, phoneCount);
  const assignments = useMemo(
    () =>
      createQuestAssignments(
        visibleHelpers.map((_, index) => `mock-helper-${index + 1}`),
        assignmentSeed,
      ),
    [assignmentSeed, phoneCount],
  );
  const assignmentsByHelper = new Map<string, (typeof assignments)[number]['quest_id'][]>(
    visibleHelpers.map((_, index) => [`mock-helper-${index + 1}`, []]),
  );

  assignments.forEach(({ participant_id, quest_id }) => {
    assignmentsByHelper.get(participant_id)?.push(quest_id);
  });

  const restart = () => {
    window.localStorage.removeItem(MOCK_KEY);
    setPhoneCount(3);
    setAssignmentSeed((seed) => seed + 1);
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
            <span className="mock-assignment-total">
              Обычных квестов: {QUEST_IDS.length - 1} × {HELPERS_PER_STANDARD_QUEST} помощника ·
              лабиринт: всем
            </span>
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
          {visibleHelpers.map((helper, index) => {
            const helperAssignments = assignmentsByHelper.get(`mock-helper-${index + 1}`) ?? [];

            return (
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
                  assignmentCount={helperAssignments.length}
                />
                <div className="mock-assignment-list">
                  <p>Назначенные квесты</p>
                  <ol>
                    {helperAssignments.map((questId) => (
                      <li key={questId}>{questTitles[questId]}</li>
                    ))}
                  </ol>
                </div>
              </article>
            );
          })}
        </div>
      </aside>
    </div>
  );
}
