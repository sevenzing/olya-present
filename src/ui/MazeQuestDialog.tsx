import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { ru } from '../config/locale';
import type { LiveQuest } from './LiveQuestDialog';
import { MazeBoard, type MazeCollision, type MazeDirection, type MazePoint } from './MazeBoard';

type MazeState = {
  size: number;
  position: MazePoint;
  finish: MazePoint;
  revision: number;
  completed: boolean;
};

type MazeMove = MazeState & {
  collision?: MazeCollision;
  newlyCompleted: boolean;
};

type MazeQuestDialogProps = {
  sessionId: string;
  quest: LiveQuest;
  onClose: () => void;
  onRefresh: () => Promise<unknown>;
  onReward: (amount: number, source: DOMRect) => Promise<void>;
};

const directions = ['up', 'left', 'right', 'down'] as const;
const collisionDurationMs = 1600;

export function MazeQuestDialog({
  sessionId,
  quest,
  onClose,
  onRefresh,
  onReward,
}: MazeQuestDialogProps) {
  const titleId = useId();
  const card = useRef<HTMLElement>(null);
  const collisionTimer = useRef<number | undefined>(undefined);
  const [state, setState] = useState<MazeState | null>(null);
  const [collision, setCollision] = useState<MazeCollision | null>(null);
  const [isMoving, setIsMoving] = useState(false);
  const [error, setError] = useState(false);
  const endpoint = `/api/game/${sessionId}/maze`;

  const load = useCallback(
    async (signal?: AbortSignal) => {
      setError(false);
      try {
        const response = await fetch(endpoint, { cache: 'no-store', signal });
        if (!response.ok) throw new Error();
        setState((await response.json()) as MazeState);
      } catch {
        if (!signal?.aborted) setError(true);
      }
    },
    [endpoint],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => {
      controller.abort();
      window.clearTimeout(collisionTimer.current);
    };
  }, [load]);

  const move = async (direction: MazeDirection) => {
    if (!state || state.completed || isMoving || collision) return;

    setIsMoving(true);
    setError(false);

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ direction, revision: state.revision }),
      });
      if (!response.ok) throw new Error();

      const next = (await response.json()) as MazeMove;
      setState(next);

      if (next.collision) {
        setCollision(next.collision);
        collisionTimer.current = window.setTimeout(() => setCollision(null), collisionDurationMs);
      }

      if (next.completed) {
        const source = card.current?.getBoundingClientRect();
        if (next.newlyCompleted && source) await onReward(quest.reward, source);
        await onRefresh();
      }
    } catch {
      setError(true);
    } finally {
      setIsMoving(false);
    }
  };

  return (
    <div
      className="scrim maze-scrim"
      onMouseDown={(event) => event.target === event.currentTarget && !isMoving && onClose()}
    >
      <section
        ref={card}
        className="quest-card maze-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <button
          className="close"
          type="button"
          onClick={onClose}
          disabled={isMoving}
          aria-label={ru.quest.close}
        >
          <X />
        </button>
        <h1 id={titleId}>{quest.title}</h1>
        <p>{ru.maze.playerInstructions}</p>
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
          <strong>{quest.showCode}</strong>
        </div>
        <p className="live-quest-reward">{ru.quest.reward(quest.reward)}</p>

        {state && (
          <div className="maze-controls">
            <MazeBoard
              size={state.size}
              finish={state.finish}
              position={state.position}
              collision={collision}
            />
            {directions.map((direction) => (
              <button
                key={direction}
                type="button"
                className={`maze-move maze-move--${direction}`}
                data-testid={`maze-move-${direction}`}
                aria-label={ru.maze.direction[direction]}
                disabled={state.completed || isMoving || Boolean(collision)}
                onClick={() => void move(direction)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M 12 4 L 22 20 H 2 Z" />
                </svg>
              </button>
            ))}
          </div>
        )}
        {!state && !error && <p role="status">{ru.maze.loading}</p>}
        {error && (
          <div className="maze-error" role="alert">
            <p>{ru.gameplay.actionError}</p>
            {!state && (
              <button className="lobby-primary-button" type="button" onClick={() => void load()}>
                {ru.maze.retry}
              </button>
            )}
          </div>
        )}
        {state?.completed && (
          <p className="maze-complete" data-testid="maze-complete" role="status">
            {ru.maze.victory}
          </p>
        )}
      </section>
    </div>
  );
}
