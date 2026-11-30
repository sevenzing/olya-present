import { X } from 'lucide-react';
import { ru } from '../config/locale';

type EndGameDialogProps = {
  isBusy: boolean;
  error: string;
  onConfirm: () => void;
  onClose: () => void;
};

export function EndGameDialog({ isBusy, error, onConfirm, onClose }: EndGameDialogProps) {
  return (
    <div
      className="scrim"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <section
        aria-labelledby="end-game-title"
        aria-modal="true"
        className="settings-card"
        role="dialog"
      >
        <button className="close" onClick={onClose} aria-label={ru.quest.close} disabled={isBusy}>
          <X />
        </button>
        <div className="quest-eyebrow">{ru.quest.settingsEyebrow}</div>
        <h2 id="end-game-title">{ru.lobby.endGameTitle}</h2>
        <p>{ru.lobby.endGameDescription}</p>
        {error && (
          <p className="lobby-error" role="alert">
            {error}
          </p>
        )}
        <div className="end-game-actions">
          <button className="lobby-primary-button" disabled={isBusy} onClick={onConfirm}>
            {isBusy ? ru.lobby.endingGame : ru.lobby.confirmEndGame}
          </button>
          <button className="lobby-text-button" disabled={isBusy} onClick={onClose}>
            {ru.lobby.continueGame}
          </button>
        </div>
      </section>
    </div>
  );
}
