import { expect, type Page } from '@playwright/test';

export async function advanceOpeningDialogue(page: Page) {
  for (let step = 0; step < 30; step += 1) {
    const mapReveal = page.locator('[data-dialogue-event="mapReveal"]');
    if (await mapReveal.isVisible()) {
      await expect(mapReveal).toHaveAttribute('data-dialogue-scene-ready', 'true');
      await expect(mapReveal).toBeHidden({ timeout: 7000 });
      continue;
    }

    if (!(await page.locator('[data-dialogue-scene="opening"]').isVisible())) return;

    await expectDialogueLineToFinish(page);
    await page.getByTestId('dialogue-next').click();
  }

  throw new Error('Opening dialogue did not reach the game start button.');
}

async function expectDialogueLineToFinish(page: Page) {
  const line = page.getByTestId('dialogue-line');
  await expect
    .poll(() =>
      line.evaluate((element) => {
        const fullText = element.getAttribute('aria-label') ?? '';
        const visibleText = element.textContent ?? '';
        return (
          Array.from(visibleText).length === Array.from(fullText).length &&
          element.scrollWidth <= element.clientWidth
        );
      }),
    )
    .toBe(true);
}
