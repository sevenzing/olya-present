import { expect, type Locator, type Page } from '@playwright/test';

type Cell = { x: number; y: number };
type Wall = Cell & { axis: 'horizontal' | 'vertical' };
type Direction = 'up' | 'down' | 'left' | 'right';

type HelperMap = {
  size: number;
  finish: Cell;
  zones: number[];
  walls: Wall[];
};

type MazeScenario = {
  sessionId: string;
  showCode: string;
  zoneCounts: number[];
  canvasBounds: Cell & { width: number; height: number };
  beanCount: number;
  beanTotal: number;
};

const directions = [
  { name: 'up', x: 0, y: -1 },
  { name: 'down', x: 0, y: 1 },
  { name: 'left', x: -1, y: 0 },
  { name: 'right', x: 1, y: 0 },
] as const;

export async function enterHelperCode(input: Locator, code: string) {
  await input.click();
  await input.press('ControlOrMeta+A');
  await input.pressSequentially(code);
  await expect(input).toHaveValue(code);
  await expect(input).toBeFocused();
}

function wallKey({ x, y, axis }: Wall) {
  return `${x},${y},${axis}`;
}

function crossedWall(from: Cell, to: Cell): Wall {
  if (from.y === to.y) {
    return { x: Math.max(from.x, to.x), y: from.y, axis: 'vertical' };
  }
  return { x: from.x, y: Math.max(from.y, to.y), axis: 'horizontal' };
}

function findPath(size: number, start: Cell, finish: Cell, walls: ReadonlySet<string>) {
  const queue: { cell: Cell; path: Direction[] }[] = [{ cell: start, path: [] }];
  const seen = new Set([JSON.stringify(start)]);

  for (const { cell, path } of queue) {
    if (cell.x === finish.x && cell.y === finish.y) return path;

    for (const direction of directions) {
      const next = { x: cell.x + direction.x, y: cell.y + direction.y };
      const key = JSON.stringify(next);
      if (next.x < 0 || next.x >= size || next.y < 0 || next.y >= size || seen.has(key)) continue;
      if (walls.has(wallKey(crossedWall(cell, next)))) continue;
      seen.add(key);
      queue.push({ cell: next, path: [...path, direction.name] });
    }
  }

  throw new Error('The helper maps do not describe a route from start to finish.');
}

export async function verifyCooperativeMaze(page: Page, scenario: MazeScenario) {
  const { sessionId, showCode, zoneCounts, canvasBounds, beanCount } = scenario;
  const helperPhones = page.locator('.mock-phone');
  const tv = page.locator('.mock-player-pane');
  const helperMaps: HelperMap[] = [];

  for (const [index, count] of zoneCounts.entries()) {
    const phone = helperPhones.nth(index);
    await expect(phone.getByTestId('maze-board')).toHaveCount(0);
    await enterHelperCode(phone.getByTestId('helper-code-input'), showCode.replace(/^show-/, ''));
    const lookup = page.waitForResponse(
      (response) => response.url().endsWith('/helper') && response.request().method() === 'POST',
    );
    await phone.getByTestId('helper-code-submit').click();
    const response = await lookup;
    expect(response.ok()).toBe(true);
    const payload = (await response.json()) as { maze: HelperMap; mazePosition: Cell };
    expect(payload.maze.zones).toHaveLength(count);
    const { size, zones, walls } = payload.maze;
    const hasAssignedZone = ({ x, y }: Cell) =>
      x >= 0 &&
      x < size &&
      y >= 0 &&
      y < size &&
      zones.includes(Math.floor(y / 3) * 3 + Math.floor(x / 3));

    for (const wall of walls) {
      const oppositeCell =
        wall.axis === 'horizontal' ? { x: wall.x, y: wall.y - 1 } : { x: wall.x - 1, y: wall.y };
      expect(hasAssignedZone(wall) || hasAssignedZone(oppositeCell)).toBe(true);
    }
    helperMaps.push(payload.maze);
    await expect(phone.getByTestId('maze-board')).toBeVisible();
    await expect(phone.locator('[data-testid^="maze-zone-"]')).toHaveCount(count);
    for (const zone of payload.maze.zones) {
      await expect(phone.getByTestId(`maze-zone-${zone}`)).toBeVisible();
    }
    await expect(phone.getByTestId('maze-player')).toHaveAttribute(
      'data-x',
      String(payload.mazePosition.x),
    );
    await expect(phone.getByTestId('maze-player')).toHaveAttribute(
      'data-y',
      String(payload.mazePosition.y),
    );
    await expect(phone.getByTestId('maze-move-up')).toHaveCount(0);
  }

  const assignedZones = helperMaps.flatMap((map) => map.zones);
  expect(assignedZones.slice().sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);

  await page.mouse.click(
    canvasBounds.x + (canvasBounds.width * 3) / 4,
    canvasBounds.y + canvasBounds.height / 2,
  );
  await tv.getByTestId('interaction-washing-machine-mint').click();
  await expect(tv.getByTestId('maze-board')).toBeVisible();
  await expect(tv.locator('.maze-wall')).toHaveCount(0);

  const stateResponse = await page.request.get(`/api/game/${sessionId}/maze`);
  expect(stateResponse.ok()).toBe(true);
  const initialState = await stateResponse.json();
  expect(initialState).not.toHaveProperty('walls');
  expect(initialState).not.toHaveProperty('zones');

  const player = tv.getByTestId('maze-player');
  await expect(player).toHaveAttribute('data-x', '4');
  await expect(player).toHaveAttribute('data-y', '4');
  const start = { x: 4, y: 4 };
  const [{ size, finish }] = helperMaps;
  const walls = new Set(helperMaps.flatMap((map) => map.walls.map(wallKey)));

  const winningPath = findPath(size, start, finish, walls);
  const move = async (direction: Direction) => {
    const pending = page.waitForResponse(
      (response) => response.url().endsWith('/maze') && response.request().method() === 'POST',
    );
    await tv.getByTestId(`maze-move-${direction}`).click();
    const response = await pending;
    expect(response.ok()).toBe(true);
    return (await response.json()) as { outcome: string; newlyCompleted: boolean };
  };

  let current = start;
  let collision: Direction | undefined;
  let checkedLivePosition = false;
  for (const step of winningPath) {
    const direction = directions.find((entry) => entry.name === step)!;
    current = { x: current.x + direction.x, y: current.y + direction.y };
    expect((await move(step)).outcome).toBe('moved');
    if (!checkedLivePosition) {
      await expect(helperPhones.nth(0).getByTestId('maze-player')).toHaveAttribute(
        'data-x',
        String(current.x),
        { timeout: 7000 },
      );
      checkedLivePosition = true;
    }
    collision = directions.find((candidate) => {
      const next = { x: current.x + candidate.x, y: current.y + candidate.y };
      return walls.has(wallKey(crossedWall(current, next)));
    })?.name;
    if (collision) break;
  }

  if (!collision) throw new Error('The winning path needs a wall to exercise collision recovery.');
  expect((await move(collision)).outcome).toBe('collision');
  await expect(tv.getByTestId('maze-collision')).toHaveCount(1);
  await expect(tv.getByTestId('maze-collision')).toHaveCount(0);
  await expect(player).toHaveAttribute('data-x', String(current.x));
  await expect(player).toHaveAttribute('data-y', String(current.y));

  await tv.getByTestId('maze-restart').click();
  await expect(player).toHaveAttribute('data-x', String(start.x));
  await expect(player).toHaveAttribute('data-y', String(start.y));
  await expect(helperPhones.nth(0).getByTestId('maze-player')).toHaveAttribute(
    'data-x',
    String(start.x),
    { timeout: 7000 },
  );

  for (const step of winningPath) {
    expect((await move(step)).outcome).toBe('moved');
  }
  expect(await move('up')).toMatchObject({ outcome: 'completed', newlyCompleted: true });

  await expect(tv.getByTestId('maze-complete')).toBeVisible();
  const beanCounter = tv.getByTestId('coffee-bean-count');
  await expect(beanCounter).toHaveText(`${beanCount} / 100`, { timeout: 7_000 });

  const completedState = await page.request.get(`/api/game/${sessionId}/maze`);
  expect(completedState.ok()).toBe(true);
  const { revision } = await completedState.json();
  const repeat = await page.request.post(`/api/game/${sessionId}/maze`, {
    data: { direction: 'up', revision },
  });
  expect(repeat.ok()).toBe(true);
  expect(await repeat.json()).toMatchObject({ completed: true, newlyCompleted: false });
  await expect(beanCounter).toHaveText(`${beanCount} / 100`);
}
