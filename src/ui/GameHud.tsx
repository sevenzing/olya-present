import type { CSSProperties } from 'react';
import { MousePointer2, Settings, Sparkles } from 'lucide-react';
import type { InteractiveObject } from '../game/quests';
import { ru } from '../config/locale';
import { CoffeeBeanIcon } from './CoffeeBeanIcon';
import { playGameSound } from './gameAudio';

export type InteractionChoice = {
  label: string;
  tone: 'mint' | 'sky';
  offset: { x: number; y: number };
  disabled?: boolean;
  onChoose: () => void;
};

type GameHudProps = {
  beanCount: number;
  beanTotal: number;
  beanGoal?: number;
  hoveredObject: InteractiveObject | null;
  selectedObject: InteractiveObject | null;
  selectedDoor: { id: string; label: string } | null;
  menuPoint: { x: number; y: number };
  menuChoices: InteractionChoice[];
  notice: string;
  onOpenSettings: () => void;
  embedded?: boolean;
  hideHints?: boolean;
};

export function GameHud({
  beanCount,
  beanTotal,
  beanGoal = beanTotal,
  hoveredObject,
  selectedObject,
  selectedDoor,
  menuPoint,
  menuChoices,
  notice,
  onOpenSettings,
  embedded = false,
  hideHints = false,
}: GameHudProps) {
  const gameElement =
    embedded && typeof document !== 'undefined' ? document.querySelector('.game--embedded') : null;
  const viewportWidth =
    typeof window === 'undefined' ? 0 : (gameElement?.clientWidth ?? window.innerWidth);
  const viewportHeight =
    typeof window === 'undefined' ? 0 : (gameElement?.clientHeight ?? window.innerHeight);
  const menuX = Math.max(190, Math.min(viewportWidth - 190, menuPoint.x));
  const menuY = Math.max(150, Math.min(viewportHeight - 140, menuPoint.y));
  const progress = beanGoal ? Math.min((beanCount / beanGoal) * 100, 100) : 0;

  return (
    <>
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon">☕</div>
          <div>
            <strong>{ru.game.title}</strong>
            <span>{ru.game.subtitle}</span>
          </div>
        </div>

        <div className="bean-card" data-testid="coffee-bean-counter-target">
          <div className="bean-icon">
            <CoffeeBeanIcon />
          </div>
          <div>
            <strong data-testid="coffee-bean-count">
              {beanCount} <small>/ {beanGoal}</small>
            </strong>
            <span>{ru.game.beans}</span>
          </div>
          <div className="bean-track">
            <i style={{ width: `${progress}%` }} />
          </div>
        </div>

        <button
          className="icon-button settings-btn"
          data-testid="open-settings"
          aria-label={ru.quest.settings}
          onClick={onOpenSettings}
        >
          <Settings size={19} />
        </button>
      </header>

      {!hideHints && (
        <div className="hint-pill">
          <MousePointer2 size={14} /> {ru.game.clickHint}
        </div>
      )}

      {!hideHints && (
        <div className="camera-dock">
          <span>{ru.game.cameraControls}</span>
        </div>
      )}

      {hoveredObject && !selectedObject && (
        <div className="hover-label" data-testid={`hover-object-${hoveredObject.id}`}>
          {hoveredObject.label}
          <span>
            {hoveredObject.id.startsWith('door-hinge-') ? ru.game.doorHint : ru.game.objectHint}
          </span>
        </div>
      )}

      {(selectedObject || selectedDoor) && (
        <div className="interaction-menu" style={{ left: menuX, top: menuY }}>
          {menuChoices.map((choice, index) => (
            <button
              key={`${choice.label}-${index}`}
              aria-label={`${(selectedDoor || selectedObject)?.label}: ${choice.label}`}
              data-testid={
                selectedDoor
                  ? `interaction-${selectedDoor.id}-${choice.tone}`
                  : `interaction-${selectedObject?.id}-${choice.tone}`
              }
              disabled={choice.disabled}
              className={`interaction-choice interaction-choice--${choice.tone}${choice.disabled ? ' interaction-choice--disabled' : ''}`}
              style={
                {
                  '--choice-x': `${choice.offset.x}px`,
                  '--choice-y': `${choice.offset.y}px`,
                  '--choice-delay': `${index * 55}ms`,
                } as CSSProperties
              }
              onClick={() => {
                playGameSound('select-action');
                choice.onChoose();
              }}
            >
              {choice.label}
              <span>›</span>
            </button>
          ))}
        </div>
      )}

      {notice && (
        <div className="toast" data-testid="game-notice">
          <Sparkles size={17} />
          {notice}
        </div>
      )}

      <div className="brand-stamp">
        <span>{ru.game.brandStamp}</span> ♡
      </div>
    </>
  );
}
