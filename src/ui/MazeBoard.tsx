import type { CSSProperties } from 'react';
import { ru } from '../config/locale';

export type MazeDirection = 'up' | 'right' | 'down' | 'left';
export type MazePoint = { x: number; y: number };
export type MazeWall = MazePoint & { axis: 'horizontal' | 'vertical' };
export type MazeCollision = { from: MazePoint; direction: MazeDirection };
export type MazeHelperMap = {
  size: number;
  finish: MazePoint;
  zones: number[];
  walls: MazeWall[];
};

type MazeBoardProps = {
  size: number;
  finish: MazePoint;
  position?: MazePoint;
  zones?: number[];
  walls?: MazeWall[];
  collision?: MazeCollision | null;
};

const cellSize = 32;

const directions: Record<MazeDirection, MazePoint> = {
  up: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
};

function collisionWall({ from, direction }: MazeCollision): MazeWall {
  return {
    x: from.x + Number(direction === 'right'),
    y: from.y + Number(direction === 'down'),
    axis: direction === 'up' || direction === 'down' ? 'horizontal' : 'vertical',
  };
}

function Wall({ wall }: { wall: MazeWall }) {
  const { x, y, axis } = wall;
  return (
    <line
      className="maze-wall"
      x1={x * cellSize}
      x2={(x + Number(axis === 'horizontal')) * cellSize}
      y1={y * cellSize}
      y2={(y + Number(axis === 'vertical')) * cellSize}
    />
  );
}

function CollisionWall({ collision }: { collision: MazeCollision }) {
  const { x, y, axis } = collisionWall(collision);
  const horizontal = axis === 'horizontal';
  const thickness = 4;

  return (
    <rect
      className="maze-wall-hit"
      data-testid="maze-collision"
      x={x * cellSize - (horizontal ? 0 : thickness / 2)}
      y={y * cellSize - (horizontal ? thickness / 2 : 0)}
      width={horizontal ? cellSize : thickness}
      height={horizontal ? thickness : cellSize}
      rx={thickness / 2}
    />
  );
}

export function MazeBoard({ size, finish, position, zones, walls, collision }: MazeBoardProps) {
  const extent = size * cellSize;
  const zoneSize = extent / 3;
  const marker = collision?.from ?? position;
  const bump = collision && directions[collision.direction];

  return (
    <svg
      className="maze-board"
      data-testid="maze-board"
      viewBox={`-2 -18 ${extent + 4} ${extent + 20}`}
      role="img"
      aria-label={ru.maze.boardLabel}
    >
      <rect className="maze-board-base" width={extent} height={extent} />
      {zones?.map((zone) => (
        <rect
          key={zone}
          data-testid={`maze-zone-${zone}`}
          className="maze-zone"
          x={(zone % 3) * zoneSize}
          y={Math.floor(zone / 3) * zoneSize}
          width={zoneSize}
          height={zoneSize}
        />
      ))}
      {Array.from({ length: size - 1 }, (_, index) => {
        const offset = (index + 1) * cellSize;
        return (
          <path
            key={index}
            className="maze-grid"
            d={`M ${offset} 0 V ${extent} M 0 ${offset} H ${extent}`}
          />
        );
      })}
      {walls?.map((wall) => (
        <Wall key={`${wall.x}:${wall.y}:${wall.axis}`} wall={wall} />
      ))}
      {collision && <CollisionWall collision={collision} />}
      <path
        className="maze-flag"
        d="M -6 9 V -10 H 8 L 5 -5 L 8 0 H -6"
        transform={`translate(${(finish.x + 0.5) * cellSize} ${finish.y * cellSize - 4})`}
      />
      {marker && (
        <g
          className="maze-marker"
          style={{
            transform: `translate(${(marker.x + 0.5) * cellSize}px, ${(marker.y + 0.5) * cellSize}px)`,
          }}
        >
          <circle
            data-testid="maze-player"
            data-x={marker.x}
            data-y={marker.y}
            className={collision ? 'maze-player maze-player--collision' : 'maze-player'}
            r={9}
            style={
              bump
                ? ({
                    '--maze-bump-x': `${bump.x * 9}px`,
                    '--maze-bump-y': `${bump.y * 9}px`,
                  } as CSSProperties)
                : undefined
            }
          />
        </g>
      )}
    </svg>
  );
}
