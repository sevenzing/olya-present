import { X } from 'lucide-react';
import type { Ref, ReactNode } from 'react';
import { ru } from '../config/locale';

type QuestModalProps = {
  title: string;
  content: ReactNode;
  onClose: () => void;
  className?: string;
  scrimClassName?: string;
  closeDisabled?: boolean;
  cardRef?: Ref<HTMLElement>;
};

export function QuestModal({
  title,
  content,
  onClose,
  className = '',
  scrimClassName = '',
  closeDisabled = false,
  cardRef,
}: QuestModalProps) {
  return (
    <div
      className={`scrim ${scrimClassName}`.trim()}
      onMouseDown={(event) => event.target === event.currentTarget && !closeDisabled && onClose()}
    >
      <section
        ref={cardRef}
        className={`quest-card ${className}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <button
          className="close"
          type="button"
          onClick={onClose}
          disabled={closeDisabled}
          aria-label={ru.quest.close}
        >
          <X />
        </button>
        {content}
      </section>
    </div>
  );
}
