import { X } from 'lucide-react';
import type { Save } from '../game/storage';
import { ru } from '../config/locale';

type EndingDialogProps = {
  save: Save;
  onClose: () => void;
  onBrew: () => void;
};

export function EndingDialog({ save, onClose, onBrew }: EndingDialogProps) {
  return (
    <div className="scrim">
      <section className="quest-card ending-card">
        <button className="close" onClick={onClose} aria-label={ru.quest.close}>
          <X />
        </button>
        <div className="quest-eyebrow">{ru.quest.endingEyebrow}</div>
        <div className="ending-cup">☕</div>
        <h1>{save.brewed ? ru.quest.oneMoreSip : ru.quest.coffeeReady}</h1>
        <p>{save.brewed ? ru.quest.apartmentWarmer : ru.quest.allBeansCollected}</p>
        {!save.brewed && (
          <button className="primary" onClick={onBrew}>
            {ru.quest.pourCup} <span>♡</span>
          </button>
        )}
      </section>
    </div>
  );
}
