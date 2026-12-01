import { expect, test } from '@playwright/test';

async function assignmentCounts(page: import('@playwright/test').Page) {
  const counts = await page
    .locator('.mock-phone [data-assignment-count]')
    .evaluateAll((nodes) =>
      nodes
        .map((node) => Number(node.getAttribute('data-assignment-count')))
        .sort((left, right) => left - right),
    );

  return counts;
}

test('mock assigns all quests across the selected helper roster', async ({ page }) => {
  await page.goto('/mock');

  await expect(page.locator('.mock-assignment-total')).toHaveText(
    'Обычных квестов: 10 × 2 помощника · лабиринт: всем',
  );
  await expect.poll(() => assignmentCounts(page)).toEqual([7, 8, 8]);

  const threeHelperQuests = await page.locator('.mock-assignment-list li').allTextContents();
  expect(threeHelperQuests).toHaveLength(23);
  expect(new Set(threeHelperQuests).size).toBe(11);
  expect(threeHelperQuests.filter((title) => title === 'Лабиринт')).toHaveLength(3);
  expect(threeHelperQuests.filter((title) => title === 'Наклейки на гитаре')).toHaveLength(2);

  const addHelper = page.getByRole('button', { name: 'Добавить телефон' });
  for (let helperCount = 3; helperCount < 7; helperCount += 1) {
    await addHelper.click();
  }
  await expect.poll(() => assignmentCounts(page)).toEqual([3, 4, 4, 4, 4, 4, 4]);

  for (let helperCount = 7; helperCount < 9; helperCount += 1) {
    await addHelper.click();
  }
  await expect.poll(() => assignmentCounts(page)).toEqual([3, 3, 3, 3, 3, 3, 3, 4, 4]);
  await expect(page.locator('.mock-assignment-list li')).toHaveCount(29);
});
