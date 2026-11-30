import { RotateCcw, X } from 'lucide-react';
import { ru } from '../config/locale';

type SettingsDialogProps = {
  wallsCutaway: boolean;
  onWallsCutawayChange: (visible: boolean) => void;
  onClose: () => void;
  onResetProgress: () => void;
};

export function SettingsDialog({
  wallsCutaway,
  onWallsCutawayChange,
  onClose,
  onResetProgress,
}: SettingsDialogProps) {
  return (
    <div
      className="scrim"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <section className="settings-card">
        <button className="close" onClick={onClose} aria-label={ru.quest.close}>
          <X />
        </button>
        <div className="quest-eyebrow">{ru.quest.settingsEyebrow}</div>
        <h2>{ru.quest.settings}</h2>
        <p>{ru.quest.savedLocally}</p>
        <label className="toggle-row">
          <input
            type="checkbox"
            checked={wallsCutaway}
            onChange={(event) => onWallsCutawayChange(event.target.checked)}
          />
          <span>{ru.quest.showShortWalls}</span>
        </label>
        <button className="danger wide" onClick={onResetProgress}>
          {ru.quest.resetProgress} <RotateCcw size={16} />
        </button>
        <small className="muted">{ru.quest.mouseHelp}</small>
      </section>
    </div>
  );
}
