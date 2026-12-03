import { describe, expect, it, vi } from 'vitest';
import { getHelperMaze, getMazeZones, mazeFinish, mazeSize, mazeStart, stepInMaze } from './rules';
import type { MazeDirection, MazePosition } from './rules';

vi.mock('server-only', () => ({}));

describe('maze movement', () => {
  it('moves one cell through a passage and resets on a wall', () => {
    const { walls } = getHelperMaze(getMazeZones(0, 1));
    const interiorWalls = new Set(
      walls.filter((wall) => wall.axis === 'horizontal').map(({ x, y }) => `${x},${y}`),
    );
    const coordinates = Array.from({ length: mazeSize * (mazeSize - 1) }, (_, index) => ({
      x: index % mazeSize,
      y: Math.floor(index / mazeSize) + 1,
    }));
    const wall = coordinates.find(({ x, y }) => interiorWalls.has(`${x},${y}`));
    const passage = coordinates.find(({ x, y }) => !interiorWalls.has(`${x},${y}`));
    if (!wall || !passage) throw new Error('The maze needs horizontal walls and passages.');

    expect(stepInMaze({ x: passage.x, y: passage.y - 1 }, 'down')).toEqual({
      outcome: 'moved',
      position: passage,
    });
    expect(stepInMaze({ x: wall.x, y: wall.y - 1 }, 'down')).toEqual({
      outcome: 'collision',
      position: mazeStart,
    });
  });

  it('requires crossing the configured top exit to complete', () => {
    expect(stepInMaze(mazeFinish, 'up')).toEqual({
      outcome: 'completed',
      position: mazeFinish,
    });
    const otherColumn = (mazeFinish.x + 1) % mazeSize;
    expect(stepInMaze({ x: otherColumn, y: 0 }, 'up').outcome).toBe('collision');
  });

  it('has a reachable exit from the configured start', () => {
    const directions: MazeDirection[] = ['up', 'down', 'left', 'right'];
    const queue: (MazePosition & { distance: number })[] = [{ ...mazeStart, distance: 0 }];
    const visited = new Set([JSON.stringify(mazeStart)]);
    let exitDistance: number | undefined;

    while (queue.length && exitDistance === undefined) {
      const { x, y, distance } = queue.shift()!;
      for (const direction of directions) {
        const result = stepInMaze({ x, y }, direction);
        if (result.outcome === 'completed') {
          exitDistance = distance + 1;
          break;
        }
        if (result.outcome === 'collision') continue;
        const key = JSON.stringify(result.position);
        if (visited.has(key)) continue;
        visited.add(key);
        queue.push({ ...result.position, distance: distance + 1 });
      }
    }

    expect(exitDistance).toBeDefined();
  });
});

describe('helper maze zones', () => {
  it('assigns all nine zones evenly in join order for each roster size', () => {
    for (let count = 1; count <= 9; count++) {
      const zones = Array.from({ length: count }, (_, index) => getMazeZones(index, count));
      expect(zones.flat()).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
      expect(zones.map((assigned) => assigned.length)).toEqual(
        Array.from(
          { length: count },
          (_, index) => Math.floor(9 / count) + Number(index < 9 % count),
        ),
      );
    }
  });

  it('omits walls outside the assigned zones', () => {
    const topLeft = getHelperMaze([0]);
    expect(topLeft.walls.every(({ x, y }) => x <= 3 && y <= 3)).toBe(true);
    expect(topLeft.walls.length).toBeLessThan(getHelperMaze(getMazeZones(0, 1)).walls.length);
    expect(getHelperMaze([]).walls).toHaveLength(0);
  });
});
