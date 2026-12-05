import { expect, test } from '@playwright/test';

function setSliderValue(slider: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(slider, value);
  slider.dispatchEvent(new Event('input', { bubbles: true }));
  slider.dispatchEvent(new Event('change', { bubbles: true }));
}

test('host music starts in the lobby, resumes the next track in game, and keeps pause and volume', async ({
  page,
  browser,
}) => {
  const guestContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const guest = await guestContext.newPage();
  const musicRequests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/audio/music/')) musicRequests.push(request.url());
  });
  let sessionId = '';

  try {
    await page.goto('/');
    const player = page.getByTestId('game-music-player');
    await expect(player).toBeVisible();
    await page.getByTestId('create-room-button').click();
    await expect(page).toHaveURL(/\/play\/[A-Z0-9]{6}$/);

    const audio = player.locator('audio');
    await expect(player.locator('.game-music-player-track')).toHaveText("01 - It's the Sims");
    await expect
      .poll(() => audio.evaluate((element: HTMLAudioElement) => element.paused))
      .toBe(false);
    await expect
      .poll(() => audio.evaluate((element: HTMLAudioElement) => element.currentTime))
      .toBeGreaterThan(0);
    await expect(player.getByRole('button', { name: 'Следующий трек' })).toBeDisabled();

    const volume = player.getByRole('slider', { name: 'Громкость музыки' });
    await volume.evaluate(setSliderValue, '0.31');
    await expect(volume).toHaveValue('0.31');
    await player.getByRole('button', { name: 'Пауза' }).click();
    await expect
      .poll(() => audio.evaluate((element: HTMLAudioElement) => element.paused))
      .toBe(true);

    const joinUrl = await page.locator('.lobby-link-row input').inputValue();
    const publicId = new URL(joinUrl).pathname.split('/').at(-1);
    if (!publicId) throw new Error('The lobby did not show a guest link.');
    sessionId = await page.evaluate(async (id) => {
      const response = await fetch(`/api/lobby/${id}?host=1`);
      const result = (await response.json()) as { session: { id: string } };
      return result.session.id;
    }, publicId);

    await guest.goto(joinUrl);
    await guest.getByLabel('Как тебя зовут?').fill('Агент музыки');
    await guest.getByRole('button', { name: 'Присоединиться' }).click();
    await expect(page.getByRole('button', { name: 'Начать игру' })).toBeEnabled();
    await page.getByRole('button', { name: 'Начать игру' }).click();

    await expect(
      page.getByTestId('game-music-player').locator('.game-music-player-track'),
    ).toHaveText('03 - Test Card 44');
    const gamePlayer = page.getByTestId('game-music-player');
    const gameAudio = gamePlayer.locator('audio');
    await expect
      .poll(() => gameAudio.evaluate((element: HTMLAudioElement) => element.paused))
      .toBe(true);
    await expect(gamePlayer.getByRole('slider', { name: 'Громкость музыки' })).toHaveValue('0.31');

    await gamePlayer.getByRole('button', { name: 'Включить музыку' }).click();
    await expect
      .poll(() => gameAudio.evaluate((element: HTMLAudioElement) => element.paused))
      .toBe(false);
    await gamePlayer.getByRole('button', { name: 'Следующий трек' }).click();
    await expect(gamePlayer.locator('.game-music-player-track')).toHaveText('04 - Breakfast');
    await expect
      .poll(() => gameAudio.evaluate((element: HTMLAudioElement) => element.paused))
      .toBe(false);
    const requestedTracks = [
      ...new Set(
        musicRequests.map((url) =>
          decodeURIComponent(new URL(url).pathname.split('/').at(-1) ?? ''),
        ),
      ),
    ].sort();
    expect(requestedTracks).toEqual(
      ["01 - It's the Sims.mp3", '03 - Test Card 44.mp3', '04 - Breakfast.mp3'].sort(),
    );
  } finally {
    if (sessionId) {
      await page
        .evaluate(async (id) => {
          await fetch('/api/lobby/finish', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ sessionId: id }),
          });
        }, sessionId)
        .catch(() => {});
    }
    await guestContext.close();
  }
});
