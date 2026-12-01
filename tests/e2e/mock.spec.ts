import { expect, test } from '@playwright/test';

async function assignmentCounts(page: import('@playwright/test').Page) {
  const counts = await page
    .locator('.mock-phone [data-assignment-count]')
    .evaluateAll((nodes) =>
      nodes.map((node) => Number(node.getAttribute('data-assignment-count'))),
    );

  return counts;
}

test('mock assigns all quests across the selected helper roster', async ({ page }) => {
  await page.goto('/mock');

  await expect(page.locator('.mock-assignment-total')).toHaveText('Назначено квестов: 11 / 11');
  await expect.poll(() => assignmentCounts(page)).toEqual([4, 4, 3]);

  const threeHelperQuests = await page.locator('.mock-assignment-list li').allTextContents();
  expect(threeHelperQuests).toHaveLength(11);
  expect(new Set(threeHelperQuests).size).toBe(11);

  const addHelper = page.getByRole('button', { name: 'Добавить телефон' });
  for (let helperCount = 3; helperCount < 7; helperCount += 1) {
    await addHelper.click();
  }
  await expect.poll(() => assignmentCounts(page)).toEqual([2, 2, 2, 2, 1, 1, 1]);

  for (let helperCount = 7; helperCount < 9; helperCount += 1) {
    await addHelper.click();
  }
  await expect.poll(() => assignmentCounts(page)).toEqual([2, 2, 1, 1, 1, 1, 1, 1, 1]);
  await expect(page.locator('.mock-assignment-list li')).toHaveCount(11);
});
