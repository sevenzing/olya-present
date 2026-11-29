import { RotateCcw, X } from 'lucide-react';

type SettingsDialogProps = {
  wallsCutaway: boolean;
  onWallsCutawayChange: (visible: boolean) => void;
  onClose: () => void;
  onResetCamera: () => void;
  onResetProgress: () => void;
};

export function SettingsDialog({
  wallsCutaway,
  onWallsCutawayChange,
  onClose,
  onResetCamera,
  onResetProgress,
}: SettingsDialogProps) {
  return (
    <div
      className="scrim"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <section className="settings-card">
        <button className="close" onClick={onClose} aria-label="Close settings">
          <X />
        </button>
        <div className="quest-eyebrow">YOUR LITTLE CORNER</div>
        <h2>Settings</h2>
        <p>Progress is saved in this browser.</p>
        <label className="toggle-row">
          <input
            type="checkbox"
            checked={wallsCutaway}
            onChange={(event) => onWallsCutawayChange(event.target.checked)}
          />
          <span>Show short walls (Sims-style)</span>
        </label>
        <button className="secondary wide" onClick={onResetCamera}>
          Reset camera view <RotateCcw size={16} />
        </button>
        <button className="danger wide" onClick={onResetProgress}>
          Reset game progress <RotateCcw size={16} />
        </button>
        <small className="muted">Mouse: left click · right drag · middle drag · scroll</small>
      </section>
    </div>
  );
}
