import { expect, type Page } from '@playwright/test';

export async function advanceOpeningDialogue(page: Page) {
  const startButton = page.getByRole('button', { name: 'Начать игру' });

  for (let step = 0; step < 30; step += 1) {
    if (await startButton.isVisible()) {
      await startButton.click();
      return;
    }

    const mapReveal = page.locator('[data-dialogue-event="mapReveal"]');
    if (await mapReveal.isVisible()) {
      await expect(mapReveal).toHaveAttribute('data-dialogue-scene-ready', 'true');
      await expect(mapReveal).toBeHidden({ timeout: 7000 });
      continue;
    }

    await page.getByRole('button', { name: 'Дальше' }).click();
  }

  throw new Error('Opening dialogue did not reach the game start button.');
}
