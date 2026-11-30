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
    'Coffee machine',
  );
  await page.mouse.click(bounds.x + bounds.width * 0.72, bounds.y + bounds.height * 0.5);
  await page.getByRole('button', { name: 'Coffee machine: Check coffee progress' }).click();
  await expect(page.getByText('The coffee machine needs 1 more bean.')).toBeVisible();

  await hoverObject(
    page,
    bounds.x + bounds.width * 0.28,
    bounds.y + bounds.height * 0.5,
    bounds.x + bounds.width * 0.05,
    bounds.y + bounds.height * 0.5,
    'Laptop',
  );
  await page.mouse.click(bounds.x + bounds.width * 0.28, bounds.y + bounds.height * 0.5);
  await page.getByRole('button', { name: 'Laptop: Start quest' }).click();
  await page.getByLabel("Olya's Serbian phone number").fill('063 123 456');
  await page.getByRole('button', { name: 'I remembered it' }).click();
  await expect(progress).toHaveText('1 / 1');
  await expect(page.getByText('Coffee bean collected!')).toBeVisible();

  await hoverObject(
    page,
    bounds.x + bounds.width * 0.72,
    bounds.y + bounds.height * 0.5,
    bounds.x + bounds.width * 0.05,
    bounds.y + bounds.height * 0.5,
    'Coffee machine',
  );
  await page.mouse.click(bounds.x + bounds.width * 0.72, bounds.y + bounds.height * 0.5);
  await page.getByRole('button', { name: 'Coffee machine: Brew coffee' }).click();
  await expect(page.getByRole('heading', { name: 'Coffee is ready!' })).toBeVisible();
  await page.getByRole('button', { name: 'Pour a cup' }).click();
  await expect(page.getByText('Fresh coffee brewed. Happy birthday, Olya!')).toBeVisible();

  await page.reload();
  await expect(progress).toHaveText('1 / 1');
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('olya-sims-quest-v1')))
    .toContain('"completed":["remember-number"],"brewed":true');
});
