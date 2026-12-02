import { expect, test } from '@playwright/test';
import { advanceOpeningDialogue } from './dialogue';

async function hoverObject(
  page: import('@playwright/test').Page,
  x: number,
  y: number,
  blankX: number,
  blankY: number,
  label: string,
) {
  const hoverLabel = page.locator('.hover-label');

  for (let attempt = 0; attempt < 8; attempt += 1) {
    await page.mouse.move(blankX, blankY);
    await page.waitForTimeout(80);
    await page.mouse.move(x, y);
    await page.waitForTimeout(500);
    if ((await hoverLabel.textContent().catch(() => ''))?.includes(label)) return;
  }

  throw new Error(`Could not hover ${label} at (${x}, ${y})`);
}

test('completes one quest, persists its single bean, and brews coffee', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/preview');

  const progress = page.locator('.bean-card strong');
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
  await page.getByRole('button', { name: 'Дальше' }).click();
  await expect(page.getByRole('img', { name: 'Оля' })).toHaveCSS('background-position', '60% 0%');
  await expect(page.getByRole('img', { name: 'Злой Злюкинс' })).toHaveCSS(
    'background-position',
    '0% 0%',
  );
  await page.getByRole('button', { name: 'Дальше' }).click();
  await expect(page.getByRole('img', { name: 'Злой Злюкинс' })).toHaveCSS(
    'background-position',
    '66.6667% 0%',
  );
  await page.getByRole('button', { name: 'Дальше' }).click();
  await page.getByRole('button', { name: 'Дальше' }).click();
  await page.getByRole('button', { name: 'Дальше' }).click();
  await page.getByRole('button', { name: 'Дальше' }).click();
  await page.getByRole('button', { name: 'Дальше' }).click();
  await expect(page.getByRole('img', { name: 'Оля' })).toHaveCSS('background-position', '100% 0%');
  const longDialogueLine = page.locator('.dialogue-line');
  await expect(longDialogueLine).toHaveAttribute('aria-label', /И вообще, это неправда/);
  await expect
    .poll(() =>
      longDialogueLine.evaluate((element) => {
        return element.clientHeight > 68 && element.scrollWidth <= element.clientWidth;
      }),
    )
    .toBe(true);
  const fullDialogueText = await longDialogueLine.getAttribute('aria-label');
  if (!fullDialogueText) throw new Error('Dialogue text is missing its accessible label.');
  await expect
    .poll(() => longDialogueLine.evaluate((element) => element.textContent?.length ?? 0))
    .toBe(Array.from(fullDialogueText).length);
  await page.screenshot({ path: 'test-results/task-011-dialogue-wrap.png' });
  await advanceOpeningDialogue(page);

  await expect(scene).toBeVisible();
  await expect(progress).toHaveText('0 / 1');
  await page.getByRole('button', { name: 'Настройки' }).click();
  await expect(page.getByRole('button', { name: 'Сбросить камеру' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Закрыть' }).click();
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
    'Кофемашина',
  );
  await page.mouse.click(bounds.x + bounds.width * 0.72, bounds.y + bounds.height * 0.5);
  await page.getByRole('button', { name: 'Кофемашина: Проверить запас зёрен' }).click();
  await expect(page.getByText('Для кофе не хватает 1 зерна!')).toBeVisible();

  await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  const openDoor = page.getByRole('button', { name: 'Межкомнатная дверь: Открыть' });
  const closeDoor = page.getByRole('button', { name: 'Межкомнатная дверь: Закрыть' });
  await expect(openDoor).toBeEnabled();
  await expect(closeDoor).toBeDisabled();
  await openDoor.click();
  await expect(openDoor).toBeDisabled();
  await expect(closeDoor).toBeEnabled();
  await closeDoor.click();

  await hoverObject(
    page,
    bounds.x + bounds.width * 0.28,
    bounds.y + bounds.height * 0.5,
    bounds.x + bounds.width * 0.05,
    bounds.y + bounds.height * 0.5,
    'Ноутбук',
  );
  await page.mouse.click(bounds.x + bounds.width * 0.28, bounds.y + bounds.height * 0.5);
  await page.getByRole('button', { name: 'Ноутбук: Начать задание' }).click();
  await page.getByLabel('Сербский номер телефона Оли').fill('063 123 456');
  await page.getByRole('button', { name: 'Вспомнила!' }).click();
  await expect(progress).toHaveText('1 / 1');
  await expect(page.getByText('Кофейное зёрнышко получено!')).toBeVisible();

  await hoverObject(
    page,
    bounds.x + bounds.width * 0.72,
    bounds.y + bounds.height * 0.5,
    bounds.x + bounds.width * 0.05,
    bounds.y + bounds.height * 0.5,
    'Кофемашина',
  );
  await page.mouse.click(bounds.x + bounds.width * 0.72, bounds.y + bounds.height * 0.5);
  await page.getByRole('button', { name: 'Кофемашина: Сварить кофу' }).click();
  await expect(page.locator('[data-dialogue-scene="ending"]')).toBeVisible();
  await expect(page.getByText('Ого, у тебя получилось?!')).toBeVisible();
  await expect
    .poll(() =>
      page
        .locator('.dialogue-line span')
        .last()
        .evaluate((element) => {
          return getComputedStyle(element).opacity;
        }),
    )
    .toBe('1');
  await page.screenshot({ path: 'test-results/task-011-ending-dialogue.png' });
  await expect(page.getByRole('img', { name: 'Оля' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Злой Злюкинс' })).toBeVisible();
  await page.getByRole('button', { name: 'Дальше' }).click();
  await page.getByRole('button', { name: 'Дальше' }).click();
  await page.getByRole('button', { name: 'Дальше' }).click();
  await page.getByRole('button', { name: 'Дальше' }).click();
  await expect(
    page.getByText('Думаю, тебе стоит заглянуть в круглый красный пуфик в своей комнате...'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Завершить' }).click();
  await expect(page.locator('[data-dialogue-event="giftReveal"]')).toBeVisible();
  await expect(page.locator('[data-dialogue-event="giftReveal"]')).toBeHidden({ timeout: 10_000 });
  await expect(page.locator('[data-dialogue-scene="complete"]')).toBeVisible();
  await page.screenshot({ path: 'test-results/task-011-game-complete.png' });
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('olya-sims-quest-v1')))
    .toContain('"brewed":true');

  await page.reload();
  await expect(page.locator('[data-dialogue-scene="complete"]')).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('olya-sims-quest-v1')))
    .toContain('"completed":["remember-number"],"brewed":true,"endingSeen":true');
});
