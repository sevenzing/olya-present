import { expect, test } from '@playwright/test';

test('the no-login test room runs helper lookup and quest completion against Supabase', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 1100 });
  await page.goto('/mock');
  await expect(page.getByRole('heading', { name: 'Тестовая комната' })).toBeVisible();
  const createButton = page.getByRole('button', { name: 'Создать тестовую игру' });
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
  await expect(page.locator('.mock-phone')).toHaveCount(3);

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
  const assignedQuestIds = Object.values(room.assignmentsByParticipant).flat();
  expect(assignedQuestIds).toHaveLength(23);
  expect(new Set(assignedQuestIds).size).toBe(11);
  expect(assignedQuestIds.filter((questId) => questId === 'washing-machine-maze')).toHaveLength(3);

  const gameState = await page.evaluate(async (sessionId) => {
    const response = await fetch(`/api/game/${sessionId}`);
    return (await response.json()) as {
      quests: unknown[];
      beanCount: number;
      beanTotal: number;
    };
  }, room.session.id);
  expect(gameState.beanCount).toBe(0);
  expect(gameState.beanTotal).toBe(11);
  expect(gameState.quests).toHaveLength(1);

  const laptopHelperIndex = room.guests.findIndex((helper) =>
    room.assignmentsByParticipant[helper.id]?.includes('laptop-pinned-messages'),
  );
  expect(laptopHelperIndex).toBeGreaterThanOrEqual(0);

  const helperPhone = page.locator('.mock-phone').nth(laptopHelperIndex);
  await helperPhone.getByLabel('Код задания').fill('show-4242');
  await helperPhone.getByRole('button', { name: 'Открыть задание' }).click();
  await expect(helperPhone.getByText(/сообщений закреплено/)).toBeVisible();

  const completion = await page.evaluate(async (sessionId) => {
    const response = await fetch(`/api/game/${sessionId}/answer`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ questId: 'laptop-pinned-messages', answer: '26' }),
    });
    return (await response.json()) as { status: string; beanCount: number };
  }, room.session.id);
  expect(completion).toEqual({ status: 'completed', beanCount: 1 });
  await expect(helperPhone.getByText('1 / 11 кофейных зёрен')).toBeVisible();

  const resetResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/test-room') && response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Начать тест заново' }).click();
  expect((await resetResponse).ok()).toBe(true);
  await expect(page.locator('.mock-phone')).toHaveCount(3);
  const resetState = await page.evaluate(async (sessionId) => {
    const response = await fetch(`/api/game/${sessionId}`);
    return (await response.json()) as {
      quests: unknown[];
      beanCount: number;
      beanTotal: number;
    };
  }, room.session.id);
  expect(resetState.beanCount).toBe(0);
  expect(resetState.beanTotal).toBe(11);
  expect(resetState.quests).toHaveLength(1);
});
