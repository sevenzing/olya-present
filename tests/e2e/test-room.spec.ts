import { expect, test } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { verifyCooperativeMaze } from './maze';

test('the no-login test room runs helper lookup and quest completion against Supabase', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1600, height: 1100 });
  await page.goto('/mock');
  await expect(page.getByRole('heading', { name: 'Тестовая комната' })).toBeVisible({
    timeout: 15_000,
  });
  const createButton = page.getByRole('button', { name: 'Создать тестовую игру' });
  const existingHelperCount = await page.locator('.mock-phone').count();
  if (existingHelperCount === 1) {
    await page.getByRole('button', { name: 'Добавить помощника' }).click();
  }
  const setupResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/test-room') && response.request().method() === 'POST',
  );
  if (await createButton.isVisible()) {
    await createButton.click();
  } else {
    await page.getByRole('button', { name: 'Начать тест заново' }).click();
  }
  expect((await setupResponse).ok()).toBe(true);
  const room = await page.evaluate(async () => {
    const response = await fetch('/api/test-room');
    const result = (await response.json()) as {
      testRoom: {
        session: { id: string };
        guests: { id: string }[];
        assignmentsByParticipant: Record<string, string[]>;
      };
    };
    return result.testRoom;
  });
  const helperCount = room.guests.length;
  expect(helperCount).toBeGreaterThanOrEqual(2);
  await expect(page.locator('.mock-phone')).toHaveCount(helperCount);

  const assignedQuestIds = Object.values(room.assignmentsByParticipant).flat();
  const uniqueAssignedQuestIds = new Set(assignedQuestIds);
  expect(uniqueAssignedQuestIds.size).toBeGreaterThan(0);
  expect(assignedQuestIds).toHaveLength(uniqueAssignedQuestIds.size + helperCount - 1);
  expect(assignedQuestIds.filter((questId) => questId === 'washing-machine-maze')).toHaveLength(
    helperCount,
  );
  for (const questId of new Set(assignedQuestIds)) {
    const assignmentCount = assignedQuestIds.filter((assignedId) => assignedId === questId).length;
    expect(assignmentCount).toBe(questId === 'washing-machine-maze' ? helperCount : 1);
  }

  await expect(page.getByTestId('skip-dialogue')).toBeVisible();
  await expect(page.getByTestId('helper-search-title').first()).toHaveCount(0);
  await page.getByTestId('skip-dialogue').click();
  await expect(page.getByTestId('skip-dialogue')).toBeDisabled();
  await expect(page.getByTestId('helper-search-title').first()).toBeVisible();

  const tv = page.locator('.mock-player-pane');
  const gameCanvas = tv.locator('canvas');
  await expect(gameCanvas).toBeVisible();
  const canvasBounds = await gameCanvas.boundingBox();
  if (!canvasBounds) throw new Error('The mock game canvas is not measurable.');
  await page.mouse.click(
    canvasBounds.x + canvasBounds.width / 2,
    canvasBounds.y + canvasBounds.height / 2,
  );

  const openDoor = page.getByRole('button', { name: 'Межкомнатная дверь: Открыть' });
  const closeDoor = page.getByRole('button', { name: 'Межкомнатная дверь: Закрыть' });
  await expect(openDoor).toBeEnabled();
  await expect(closeDoor).toBeDisabled();
  await openDoor.click();
  await expect(openDoor).toHaveCount(0);
  await expect(closeDoor).toHaveCount(0);
  await page.mouse.click(
    canvasBounds.x + canvasBounds.width / 2,
    canvasBounds.y + canvasBounds.height / 2,
  );
  await expect(openDoor).toBeDisabled();
  await expect(closeDoor).toBeEnabled();
  await closeDoor.click();
  await expect(closeDoor).toHaveCount(0);

  await page.mouse.click(
    canvasBounds.x + (canvasBounds.width * 3) / 4,
    canvasBounds.y + canvasBounds.height / 2,
  );
  await tv.getByTestId('interaction-washing-machine-sky').click();
  await expect(tv.getByTestId('object-dialogue')).toBeVisible();
  await expect(tv.getByTestId('object-dialogue-line')).not.toBeEmpty();
  await expect(tv.locator('.dialogue-character-villain')).toHaveCount(0);
  await expect(tv.getByTestId('game-notice')).toHaveCount(0);
  await tv.getByTestId('object-dialogue-close').click();
  await expect(tv.getByTestId('object-dialogue')).toHaveCount(0);

  await page.mouse.click(
    canvasBounds.x + canvasBounds.width / 4,
    canvasBounds.y + canvasBounds.height / 2,
  );
  await tv.getByTestId('interaction-tv-mint').click();
  const olyaPortrait = tv.locator('.dialogue-character-olya');
  await expect(tv.locator('.dialogue-character-villain')).toHaveCount(0);
  await expect(olyaPortrait).toHaveAttribute('data-character-state', 'talk');
  await tv.getByTestId('object-dialogue-next').click();
  await expect(tv.getByTestId('object-dialogue-line')).not.toBeEmpty();
  await expect(olyaPortrait).toHaveAttribute('data-character-state', 'surprise');
  const tvDialogueLine = tv.getByTestId('object-dialogue-line');
  await expect
    .poll(() =>
      tvDialogueLine.evaluate((element) => {
        const fullText = element.getAttribute('aria-label') ?? '';
        return Array.from(element.textContent ?? '').length === Array.from(fullText).length;
      }),
    )
    .toBe(true);
  await tv.getByTestId('object-dialogue-next').click();
  const villainPortrait = tv.locator('.dialogue-character-villain');
  await expect(olyaPortrait).toHaveCount(0);
  await expect(villainPortrait).toHaveAttribute('data-character-state', 'talk');
  await tv.getByTestId('object-dialogue-close').click();
  await expect(tv.getByTestId('object-dialogue')).toHaveCount(0);

  const gameState = await page.evaluate(async (sessionId) => {
    const response = await fetch(`/api/game/${sessionId}`);
    return (await response.json()) as {
      quests: { id: string; showCode: string; reward: number }[];
      beanCount: number;
      beanTotal: number;
    };
  }, room.session.id);
  expect(gameState.beanCount).toBe(0);
  expect(gameState.beanTotal).toBe(
    gameState.quests.reduce((total, quest) => total + quest.reward, 0),
  );
  expect(new Set(gameState.quests.map((quest) => quest.id)).size).toBe(gameState.quests.length);

  const laptopHelperIndex = room.guests.findIndex((helper) =>
    room.assignmentsByParticipant[helper.id]?.includes('laptop-pinned-messages'),
  );
  expect(laptopHelperIndex).toBeGreaterThanOrEqual(0);

  const helperPhone = page.locator('.mock-phone').nth(laptopHelperIndex);
  const laptopQuest = gameState.quests.find((quest) => quest.id === 'laptop-pinned-messages');
  if (!laptopQuest) throw new Error('The laptop quest is missing from the test room.');
  await helperPhone.getByTestId('helper-code-input').fill(laptopQuest.showCode);
  await helperPhone.getByTestId('helper-code-submit').click();
  await expect(helperPhone.getByTestId('helper-instruction')).toBeVisible();
  await expect(helperPhone.getByTestId('helper-instruction-title')).not.toBeEmpty();
  await expect(helperPhone.getByTestId('helper-instruction-body')).not.toBeEmpty();

  const toasterQuest = gameState.quests.find((quest) => quest.id === 'toaster-time-machine');
  if (!toasterQuest) throw new Error('The toaster quest is missing from the test room.');
  const toasterHelperIndex = room.guests.findIndex((helper) =>
    room.assignmentsByParticipant[helper.id]?.includes(toasterQuest.id),
  );
  expect(toasterHelperIndex).toBeGreaterThanOrEqual(0);
  const toasterHelper = page.locator('.mock-phone').nth(toasterHelperIndex);
  await toasterHelper.getByTestId('helper-code-input').fill(toasterQuest.showCode);
  await toasterHelper.getByTestId('helper-code-submit').click();
  const helperMapping = toasterHelper.getByTestId('toaster-helper-mapping');
  await expect(helperMapping).toBeVisible();

  const toasterStateResponse = await page.request.get(`/api/game/${room.session.id}/toaster`);
  expect(toasterStateResponse.ok()).toBe(true);
  const toasterState = (await toasterStateResponse.json()) as {
    photos: { index: number; src: string }[];
    terminals: string[];
    connections: Record<string, string>;
    helperMapping?: unknown;
    correctConnections?: unknown;
  };
  expect(toasterState.photos.map(({ index }) => index)).toEqual(
    Array.from({ length: toasterState.photos.length }, (_, index) => index),
  );
  expect(toasterState.terminals).toHaveLength(toasterState.photos.length);
  expect(toasterState).not.toHaveProperty('helperMapping');
  expect(toasterState).not.toHaveProperty('correctConnections');

  const savedToasterState = await page.request.post(`/api/game/${room.session.id}/toaster`, {
    data: { action: 'save', connections: { 0: toasterState.terminals[0] } },
  });
  expect(await savedToasterState.json()).toMatchObject({
    status: 'saved',
    connections: { 0: toasterState.terminals[0] },
  });
  const restoredToasterState = await page.request.get(`/api/game/${room.session.id}/toaster`);
  expect(await restoredToasterState.json()).toMatchObject({
    connections: { 0: toasterState.terminals[0] },
  });

  const completion = await page.evaluate(async (sessionId) => {
    const response = await fetch(`/api/game/${sessionId}/answer`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ questId: 'laptop-pinned-messages', answer: '26' }),
    });
    return (await response.json()) as {
      status: string;
      newlyCompleted: boolean;
      beanCount: number;
    };
  }, room.session.id);
  expect(completion).toEqual({
    status: 'completed',
    newlyCompleted: true,
    beanCount: laptopQuest.reward,
  });
  await expect(page.getByTestId('coffee-bean-count')).toHaveText(
    `${laptopQuest.reward} / ${gameState.beanTotal}`,
    { timeout: 7000 },
  );

  const maze = gameState.quests.find((quest) => quest.id === 'washing-machine-maze');
  if (!maze) throw new Error('The maze quest is missing from the test room.');
  await verifyCooperativeMaze(page, {
    sessionId: room.session.id,
    showCode: maze.showCode,
    zoneCounts: room.guests.map((_, index) => {
      return Math.floor(9 / helperCount) + Number(index < 9 % helperCount);
    }),
    canvasBounds,
    beanCount: laptopQuest.reward + maze.reward,
    beanTotal: gameState.beanTotal,
  });

  const blockedBrew = await page.request.post(`/api/game/${room.session.id}/ending`, {
    data: { action: 'brew' },
  });
  expect(blockedBrew.status()).toBe(409);
  expect(await blockedBrew.json()).toMatchObject({ beanCount: laptopQuest.reward + maze.reward });

  const chickenQuest = gameState.quests.find((quest) => quest.id === 'chicken-betrayal');
  if (!chickenQuest) throw new Error('The chicken quest is missing from the test room.');
  const chickenHelperIndex = room.guests.findIndex((helper) =>
    room.assignmentsByParticipant[helper.id]?.includes(chickenQuest.id),
  );
  expect(chickenHelperIndex).toBeGreaterThanOrEqual(0);
  const chickenHelper = page.locator('.mock-phone').nth(chickenHelperIndex);
  await chickenHelper.getByTestId('helper-code-input').fill(chickenQuest.showCode);
  await chickenHelper.getByTestId('helper-code-submit').click();
  await expect(chickenHelper.getByTestId('helper-instruction')).toBeVisible();

  const chickenCompletion = await page.request.post(`/api/game/${room.session.id}/answer`, {
    data: { questId: chickenQuest.id, answer: 'aks-1050' },
  });
  expect(await chickenCompletion.json()).toMatchObject({
    status: 'completed',
    newlyCompleted: true,
    beanCount: laptopQuest.reward + maze.reward + chickenQuest.reward,
  });
  const repeatedChickenCompletion = await page.request.post(`/api/game/${room.session.id}/answer`, {
    data: { questId: chickenQuest.id, answer: '1050' },
  });
  expect(await repeatedChickenCompletion.json()).toMatchObject({
    status: 'completed',
    newlyCompleted: false,
    beanCount: laptopQuest.reward + maze.reward + chickenQuest.reward,
  });

  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  const { error: completionSeedError } = await admin.from('quest_completions').upsert(
    gameState.quests.map(({ id }) => ({ session_id: room.session.id, quest_id: id })),
    { onConflict: 'session_id,quest_id', ignoreDuplicates: true },
  );
  if (completionSeedError) throw completionSeedError;

  const brewResponse = await page.request.post(`/api/game/${room.session.id}/ending`, {
    data: { action: 'brew' },
  });
  expect(brewResponse.ok()).toBe(true);
  expect(await brewResponse.json()).toMatchObject({
    ending: { coffeeBrewed: true, endingSeen: false },
  });

  await expect(tv.locator('[data-dialogue-scene="ending"]')).toBeVisible({ timeout: 7000 });
  const nextLine = tv.getByTestId('dialogue-next');
  for (let index = 0; index < 5; index += 1) await nextLine.click();
  await expect(tv.locator('[data-dialogue-event="giftReveal"]')).toBeVisible();
  await expect(tv.locator('[data-dialogue-scene="complete"]')).toBeVisible({ timeout: 5000 });

  const repeatedBrew = await page.request.post(`/api/game/${room.session.id}/ending`, {
    data: { action: 'brew' },
  });
  expect(repeatedBrew.ok()).toBe(true);
  expect(await repeatedBrew.json()).toMatchObject({
    ending: { coffeeBrewed: true, endingSeen: true },
  });

  await page.reload();
  await expect(page.locator('.mock-player-pane [data-dialogue-scene="complete"]')).toBeVisible({
    timeout: 15_000,
  });

  const resetResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/test-room') && response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Начать тест заново' }).click();
  expect((await resetResponse).ok()).toBe(true);
  await expect(page.locator('.mock-phone')).toHaveCount(helperCount);
  const resetState = await page.evaluate(async (sessionId) => {
    const response = await fetch(`/api/game/${sessionId}`);
    return (await response.json()) as {
      quests: { id: string; reward: number }[];
      beanCount: number;
      beanTotal: number;
      ending: { coffeeBrewed: boolean; endingSeen: boolean };
    };
  }, room.session.id);
  expect(resetState.beanCount).toBe(0);
  expect(resetState.beanTotal).toBe(
    resetState.quests.reduce((total, quest) => total + quest.reward, 0),
  );
  expect(resetState.ending).toEqual({ coffeeBrewed: false, endingSeen: false });
  expect(new Set(resetState.quests.map((quest) => quest.id)).size).toBe(resetState.quests.length);

  const resetMaze = await page.request.get(`/api/game/${room.session.id}/maze`);
  expect(resetMaze.ok()).toBe(true);
  expect(await resetMaze.json()).toMatchObject({
    completed: false,
    revision: 0,
    position: { x: 4, y: 4 },
  });
});
