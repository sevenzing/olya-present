import { mazeMap } from './map';

export const mazeSize = 9;
export const mazeStart = mazeMap.start;
export const mazeFinish = mazeMap.finish;

export type MazePosition = { x: number; y: number };
type MazeWall = MazePosition & { axis: 'horizontal' | 'vertical' };

const movement = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export type MazeDirection = keyof typeof movement;

export function isMazeDirection(value: unknown): value is MazeDirection {
  return typeof value === 'string' && Object.hasOwn(movement, value);
}

function isInside({ x, y }: MazePosition) {
  return x >= 0 && y >= 0 && x < mazeSize && y < mazeSize;
}

const walls: MazeWall[] = [];

for (let y = 0; y <= mazeSize; y++) {
  for (let x = 0; x <= mazeSize; x++) {
    if (x < mazeSize && mazeMap.diagram[y * 2][x * 4 + 2] === '-') {
      walls.push({ x, y, axis: 'horizontal' });
    }
    if (y < mazeSize && mazeMap.diagram[y * 2 + 1][x * 4] === '|') {
      walls.push({ x, y, axis: 'vertical' });
    }
  }
}

export function stepInMaze(from: MazePosition, direction: MazeDirection) {
  const delta = movement[direction];
  const next = { x: from.x + delta.x, y: from.y + delta.y };
  const edge = {
    x: Math.max(from.x, next.x),
    y: Math.max(from.y, next.y),
    axis: delta.x === 0 ? 'horizontal' : 'vertical',
  };
  const blocked = walls.some(
    ({ x, y, axis }) => x === edge.x && y === edge.y && axis === edge.axis,
  );
  const finish = direction === 'up' && from.x === mazeFinish.x && from.y === mazeFinish.y;

  if (finish && !blocked) return { outcome: 'completed', position: from } as const;
  if (blocked || !isInside(next)) return { outcome: 'collision', position: from } as const;
  return { outcome: 'moved', position: next } as const;
}

export function getMazeZones(helperIndex: number, helperCount: number): number[] {
  if (helperCount < 1 || helperCount > 9 || helperIndex < 0 || helperIndex >= helperCount) {
    return [];
  }

  if (helperCount <= 3) {
    const first = helperCount === 2 ? helperIndex * 3 : helperIndex * 3;
    const end = helperCount === 1 ? 9 : helperCount === 2 && helperIndex === 1 ? 9 : first + 3;
    return Array.from({ length: end - first }, (_, index) => first + index);
  }
  if (helperIndex >= 3) return [];
  return Array.from({ length: 3 }, (_, index) => helperIndex * 3 + index);
}

export function getHelperMaze(zones: number[]) {
  const visible = new Set(zones);
  const canSeeCell = (cell: MazePosition) =>
    isInside(cell) && visible.has(Math.floor(cell.y / 3) * 3 + Math.floor(cell.x / 3));

  return {
    size: mazeSize,
    finish: mazeFinish,
    zones,
    walls: walls.filter(({ x, y, axis }) => {
      const otherCell = axis === 'horizontal' ? { x, y: y - 1 } : { x: x - 1, y };
      return canSeeCell({ x, y }) || canSeeCell(otherCell);
    }),
  };
}
