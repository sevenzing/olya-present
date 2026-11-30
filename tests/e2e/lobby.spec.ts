import { expect, test } from '@playwright/test';

test('host gathers guests, reconnects them without duplicates, and closes entry on start', async ({
  browser,
}) => {
  const tvContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const firstGuestContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const secondGuestContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const lateGuestContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const tv = await tvContext.newPage();
  const firstGuest = await firstGuestContext.newPage();
  const secondGuest = await secondGuestContext.newPage();
  const lateGuest = await lateGuestContext.newPage();

  try {
    await tv.goto('/');
    await tv.getByLabel('Почта').fill('host@example.test');
    await tv.getByLabel('Пароль').fill('host-test-password');
    await tv.getByRole('button', { name: 'Войти' }).click();
    await tv.getByRole('button', { name: 'Создать лобби' }).click();

    const joinUrl = (await tv.locator('.lobby-link-box strong').textContent())?.trim();
    expect(joinUrl).toMatch(/\/join\/[0-9a-f-]+$/);
    if (!joinUrl) throw new Error('The lobby did not show a guest link.');
    const startButton = tv.getByRole('button', { name: 'Начать игру' });
    await expect(startButton).toBeDisabled();

    await firstGuest.goto(joinUrl);
    await firstGuest.getByLabel('Как тебя зовут?').fill('Наташа');
    await firstGuest.getByRole('button', { name: 'Войти' }).click();
    const firstAgentCode = (
      await firstGuest.locator('.agent-code-card strong').textContent()
    )?.trim();
    expect(firstAgentCode).toBe('agent-1111');
    const firstRosterRow = tv.locator('.lobby-guest-row').filter({ hasText: 'Наташа' });
    await expect(firstRosterRow).toBeVisible({ timeout: 7000 });
    await expect
      .poll(() => firstRosterRow.evaluate((row) => getComputedStyle(row).opacity))
      .toBe('1');
    await expect(startButton).toBeEnabled();

    await secondGuest.goto(joinUrl);
    await secondGuest.getByLabel('Как тебя зовут?').fill('Маша');
    await secondGuest.getByRole('button', { name: 'Войти' }).click();
    await expect(secondGuest.locator('.agent-code-card strong')).toHaveText('agent-6666');
    await expect(tv.getByRole('heading', { name: '2 / 9 агентов' })).toBeVisible({ timeout: 7000 });

    await firstGuest.reload();
    await expect(firstGuest.locator('.agent-code-card strong')).toHaveText('agent-1111');
    await expect(tv.getByRole('heading', { name: '2 / 9 агентов' })).toBeVisible();

    await tv.getByRole('button', { name: 'Начать игру' }).click();
    await expect(tv.locator('canvas')).toBeVisible();

    await lateGuest.goto(joinUrl);
    await lateGuest.getByLabel('Как тебя зовут?').fill('Катя');
    await lateGuest.getByRole('button', { name: 'Войти' }).click();
    await expect(lateGuest.locator('.lobby-error')).toHaveText('Игра уже началась. Вход закрыт.');
  } finally {
    await Promise.all([
      tvContext.close(),
      firstGuestContext.close(),
      secondGuestContext.close(),
      lateGuestContext.close(),
    ]);
  }
});
