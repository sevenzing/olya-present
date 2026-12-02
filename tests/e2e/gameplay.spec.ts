import { expect, test } from '@playwright/test';
import { advanceEndingDialogue, advanceOpeningDialogue } from './dialogue';

async function hoverObject(
  page: import('@playwright/test').Page,
  x: number,
  y: number,
  blankX: number,
  blankY: number,
  objectId: string,
) {
  const hoverLabel = page.getByTestId(`hover-object-${objectId}`);

  for (let attempt = 0; attempt < 8; attempt += 1) {
    await page.mouse.move(blankX, blankY);
    await page.waitForTimeout(80);
    await page.mouse.move(x, y);
    await page.waitForTimeout(500);
    if (await hoverLabel.isVisible()) return;
  }

  throw new Error(`Could not hover object ${objectId} at (${x}, ${y})`);
}

test('completes one quest, persists its single bean, and brews coffee', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/preview');

  const progress = page.getByTestId('coffee-bean-count');
  const scene = page.locator('canvas');
  await expect(page.locator('[data-dialogue-scene="opening"]')).toBeVisible();
  await expect(scene).toBeVisible();
  await expect(page.locator('.scene-loading')).toBeHidden();
  await expect(scene).toHaveCSS('opacity', '0');
  await expect(page.locator('.dialogue-progress')).toHaveCount(0);
  await expect(page.getByRole('img', { name: 'Злой Злюкинс' })).toHaveCSS(
    'background-position',
    '16.6667% 0%',
  );
  await expect(page.getByRole('img', { name: 'Злой Злюкинс' })).toHaveCSS(
    'background-size',
    '700% 100%',
  );
  const dialoguePanel = await page.locator('.dialogue-panel').boundingBox();
  const olyaPortrait = await page.getByRole('img', { name: 'Оля' }).boundingBox();
  const villainPortrait = await page.getByRole('img', { name: 'Злой Злюкинс' }).boundingBox();
  if (!dialoguePanel || !olyaPortrait || !villainPortrait) {
    throw new Error('Dialogue panel or character portraits are missing.');
  }
  expect(dialoguePanel.width).toBeGreaterThan(1000);
  expect(olyaPortrait.y).toBeLessThan(dialoguePanel.y);
  expect(villainPortrait.y).toBeLessThan(dialoguePanel.y);
  expect(olyaPortrait.y + olyaPortrait.height).toBeGreaterThan(dialoguePanel.y);
  expect(villainPortrait.y + villainPortrait.height).toBeGreaterThan(dialoguePanel.y);
  await page.screenshot({ path: 'test-results/task-011-opening-dialogue.png' });
  await page.getByTestId('dialogue-next').click();
  await expect(page.getByRole('img', { name: 'Оля' })).toHaveCSS('background-position', '60% 0%');
  await expect(page.getByRole('img', { name: 'Злой Злюкинс' })).toHaveCSS(
    'background-position',
    '0% 0%',
  );
  await page.getByTestId('dialogue-next').click();
  await expect(page.getByRole('img', { name: 'Злой Злюкинс' })).toHaveCSS(
    'background-position',
    '66.6667% 0%',
  );
  await page.getByTestId('dialogue-next').click();
  await page.getByTestId('dialogue-next').click();
  await page.getByTestId('dialogue-next').click();
  await page.getByTestId('dialogue-next').click();
  await page.getByTestId('dialogue-next').click();
  await expect(page.getByRole('img', { name: 'Оля' })).toHaveCSS('background-position', '100% 0%');
  const dialogueLine = page.getByTestId('dialogue-line');
  await expect
    .poll(() =>
      dialogueLine.evaluate((element) => {
        const fullText = element.getAttribute('aria-label') ?? '';
        const visibleText = element.textContent ?? '';
        const style = getComputedStyle(element);
        return (
          fullText.length > 0 &&
          Array.from(visibleText).length === Array.from(fullText).length &&
          style.overflowWrap === 'anywhere' &&
          element.scrollWidth <= element.clientWidth
        );
      }),
    )
    .toBe(true);
  await page.screenshot({ path: 'test-results/task-011-dialogue-wrap.png' });
  await advanceOpeningDialogue(page);

  await expect(scene).toBeVisible();
  await expect(progress).toHaveText('0 / 1');
  await page.getByTestId('open-settings').click();
  await expect(page.getByRole('button', { name: 'Сбросить камеру' })).toHaveCount(0);
  await page.getByTestId('close-settings').click();
  await page.waitForFunction(() => {
    const canvas = document.querySelector('canvas');
    const rect = canvas?.getBoundingClientRect();
    return (
      rect !== undefined &&
      rect.width >= window.innerWidth - 1 &&
      rect.height >= window.innerHeight - 1
    );
  });

  const bounds = await scene.boundingBox();
  if (!bounds) throw new Error('Apartment canvas is not visible');

  await hoverObject(
    page,
    bounds.x + bounds.width * 0.72,
    bounds.y + bounds.height * 0.5,
    bounds.x + bounds.width * 0.05,
    bounds.y + bounds.height * 0.5,
    'coffee-machine',
  );
  await page.mouse.click(bounds.x + bounds.width * 0.72, bounds.y + bounds.height * 0.5);
  await page.getByTestId('interaction-coffee-machine-mint').click();
  await expect(page.getByTestId('game-notice')).toBeVisible();

  await hoverObject(
    page,
    bounds.x + bounds.width * 0.28,
    bounds.y + bounds.height * 0.5,
    bounds.x + bounds.width * 0.05,
    bounds.y + bounds.height * 0.5,
    'laptop-work-room-model',
  );
  await page.mouse.click(bounds.x + bounds.width * 0.28, bounds.y + bounds.height * 0.5);
  await page.getByTestId('interaction-laptop-work-room-model-mint').click();
  await page.getByTestId('quest-answer-input').fill('063 123 456');
  await page.getByTestId('quest-answer-submit').click();
  await expect(progress).toHaveText('1 / 1');
  await expect(page.getByTestId('game-notice')).toBeVisible();

  await hoverObject(
    page,
    bounds.x + bounds.width * 0.72,
    bounds.y + bounds.height * 0.5,
    bounds.x + bounds.width * 0.05,
    bounds.y + bounds.height * 0.5,
    'coffee-machine',
  );
  await page.mouse.click(bounds.x + bounds.width * 0.72, bounds.y + bounds.height * 0.5);
  await page.getByTestId('interaction-coffee-machine-mint').click();
  await expect(page.locator('[data-dialogue-scene="ending"]')).toBeVisible();
  await expect(dialogueLine).toBeVisible();
  await page.screenshot({ path: 'test-results/task-011-ending-dialogue.png' });
  await expect(page.locator('.dialogue-character-olya')).toBeVisible();
  await expect(page.locator('.dialogue-character-villain')).toBeVisible();
  await advanceEndingDialogue(page);
  await expect(page.locator('[data-dialogue-scene="complete"]')).toBeVisible();
  await page.screenshot({ path: 'test-results/task-011-game-complete.png' });
  const savedState = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('olya-sims-quest-v1') ?? '{}'),
  );
  expect(savedState.brewed).toBe(true);
  expect(savedState.completed).toContain('remember-number');
  expect(savedState.endingSeen).toBe(true);

  await page.reload();
  await expect(page.locator('[data-dialogue-scene="complete"]')).toBeVisible();
  const restoredState = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('olya-sims-quest-v1') ?? '{}'),
  );
  expect(restoredState.brewed).toBe(true);
  expect(restoredState.completed).toContain('remember-number');
  expect(restoredState.endingSeen).toBe(true);
});
