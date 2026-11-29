import { X } from 'lucide-react';
import type { Save } from '../game/storage';

type EndingDialogProps = {
  save: Save;
  onClose: () => void;
  onBrew: () => void;
};

export function EndingDialog({ save, onClose, onBrew }: EndingDialogProps) {
  return (
    <div className="scrim">
      <section className="quest-card ending-card">
        <button className="close" onClick={onClose} aria-label="Close ending">
          <X />
        </button>
        <div className="quest-eyebrow">A PERFECT LITTLE MOMENT</div>
        <div className="ending-cup">☕</div>
        <h1>{save.brewed ? 'One more cozy sip' : 'Coffee is ready!'}</h1>
        <p>
          {save.brewed
            ? 'The apartment feels a little warmer with you here.'
            : 'You collected every bean and made your birthday coffee. Here’s to more cozy days together.'}
        </p>
        {!save.brewed && (
          <button className="primary" onClick={onBrew}>
            Pour a cup <span>♡</span>
          </button>
        )}
      </section>
    </div>
  );
}
