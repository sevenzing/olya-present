import { expect, test } from '@playwright/test';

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
  await expect(page.getByText('Кофемашине нужно ещё зёрен: 1.')).toBeVisible();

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
  await page.getByRole('button', { name: 'Кофемашина: Сварить кофе' }).click();
  await expect(page.getByRole('heading', { name: 'Кофе готов!' })).toBeVisible();
  await expect(
    page.getByText(
      'Ты собрала все зёрнышки и сварила праздничный кофе. За новые уютные дни вместе!',
    ),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Налить чашечку' }).click();
  await expect(page.getByText('Кофе готов! С днём рождения, Оля!')).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('olya-sims-quest-v1')))
    .toContain('"brewed":true');

  await page.reload();
  await expect(progress).toHaveText('1 / 1');
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('olya-sims-quest-v1')))
    .toContain('"completed":["remember-number"],"brewed":true');
});
