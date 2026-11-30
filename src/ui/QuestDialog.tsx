import { X } from 'lucide-react';
import type { Quest } from '../game/quests';
import { QuestContent } from '../game/QuestContent';
import { ru } from '../config/locale';

type QuestDialogProps = {
  quest: Quest;
  isCompleted: boolean;
  draft: string;
  onClose: () => void;
  onComplete: () => void;
  onDraftChange: (value: string) => void;
};

export function QuestDialog({
  quest,
  isCompleted,
  draft,
  onClose,
  onComplete,
  onDraftChange,
}: QuestDialogProps) {
  return (
    <div
      className="scrim"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <section className="quest-card">
        <button className="close" onClick={onClose} aria-label={ru.quest.close}>
          <X />
        </button>
        <div className="quest-eyebrow">
          {quest.kind === 'phone' ? ru.quest.phoneEyebrow : ru.quest.defaultEyebrow}
        </div>
        <div className="quest-art">{quest.kind === 'phone' ? '📱' : '✦'}</div>
        <h1>{quest.title}</h1>
        <p>{quest.description}</p>
        <QuestContent
          quest={quest}
          completed={isCompleted}
          onComplete={onComplete}
          draft={draft}
          onDraftChange={onDraftChange}
        />
      </section>
    </div>
  );
}
