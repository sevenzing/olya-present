'use client';

import { ru } from '../config/locale';
import { QuestModal } from './QuestModal';
import { ToasterQuestPanel } from './ToasterQuestPanel';
import type { LiveGameSnapshot, LiveQuest } from './quest-types';

type ToasterQuestModalProps = {
  sessionId: string;
  quest: LiveQuest;
  onClose: () => void;
  onRefresh: () => Promise<LiveGameSnapshot | undefined>;
  onReward: (amount: number, source: DOMRect) => Promise<void>;
};

export function ToasterQuestModal({
  sessionId,
  quest,
  onClose,
  onRefresh,
  onReward,
}: ToasterQuestModalProps) {
  const content = (
    <>
      <div className="quest-eyebrow">{ru.quest.defaultEyebrow}</div>
      <div className="quest-art">🍞</div>
      <h1>{quest.title}</h1>
      <p>{ru.gameplay.questInstructions}</p>
      <div className="live-quest-helpers">
        <span>{ru.gameplay.taskFor}</span>
        <div>
          {quest.helpers.map((helper) => (
            <span key={helper.helper_slug} role="img" aria-label={helper.helper_slug}>
              {helper.helper_emoji}
            </span>
          ))}
        </div>
      </div>
      <div className="live-quest-code">
        <span>{ru.gameplay.taskCode}</span>
        <strong>{quest.showCode.replace(/^show-/, '')}</strong>
      </div>
      <p className="live-quest-reward">{ru.quest.reward(quest.reward)}</p>
      <ToasterQuestPanel
        sessionId={sessionId}
        reward={quest.reward}
        completed={quest.completed}
        lockSeconds={quest.answerLockSeconds}
        onRefresh={onRefresh}
        onReward={onReward}
      />
    </>
  );

  return (
    <QuestModal
      title={quest.title}
      content={content}
      className="live-quest-card live-quest-card--toaster"
      onClose={onClose}
    />
  );
}
