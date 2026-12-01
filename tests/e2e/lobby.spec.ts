import { expect, test } from '@playwright/test';
import { advanceOpeningDialogue } from './dialogue';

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
    await tv.getByRole('button', { name: 'Создать комнату' }).click();

    const joinUrl = await tv.locator('.lobby-link-row input').inputValue();
    expect(joinUrl).toMatch(/\/join\/[0-9a-f-]+$/);
    if (!joinUrl) throw new Error('The lobby did not show a guest link.');
    const startButton = tv.getByRole('button', { name: 'Начать игру' });
    await expect(startButton).toBeDisabled();

    await firstGuest.goto(joinUrl);
    await firstGuest.getByLabel('Как тебя зовут?').fill('Наташа');
    const firstJoinResponse = firstGuest.waitForResponse((response) =>
      response.url().endsWith('/api/lobby/join'),
    );
    await firstGuest.getByRole('button', { name: 'Присоединиться' }).click();
    const firstJoin = await firstJoinResponse;
    expect(firstJoin.ok(), await firstJoin.text()).toBe(true);
    await expect(firstGuest.locator('.agent-identity-emoji')).toHaveText('🦄');
    const firstRosterRow = tv.locator('.lobby-guest-row').filter({ hasText: 'Наташа' });
    await expect(firstRosterRow).toBeVisible({ timeout: 7000 });
    await expect
      .poll(() => firstRosterRow.evaluate((row) => getComputedStyle(row).opacity))
      .toBe('1');
    await expect(startButton).toBeEnabled();

    await secondGuest.goto(joinUrl);
    await secondGuest.getByLabel('Как тебя зовут?').fill('Маша');
    await secondGuest.getByRole('button', { name: 'Присоединиться' }).click();
    await expect(secondGuest.locator('.agent-identity-emoji')).toHaveText('🦆');
    await expect(tv.getByRole('heading', { name: '2 / 9 помощников' })).toBeVisible({
      timeout: 7000,
    });

    await firstGuest.reload();
    await expect(firstGuest.locator('.agent-identity-emoji')).toHaveText('🦄');
    await expect(tv.getByRole('heading', { name: '2 / 9 помощников' })).toBeVisible();

    await tv.getByRole('button', { name: 'Начать игру' }).click();
    await expect(tv.locator('[data-dialogue-scene="opening"]')).toBeVisible();
    await advanceOpeningDialogue(tv);
    await expect(tv.locator('canvas')).toBeVisible();
    await expect(firstGuest.locator('[data-assignment-count]')).toHaveAttribute(
      'data-assignment-count',
      '11',
    );
    await expect(secondGuest.locator('[data-assignment-count]')).toHaveAttribute(
      'data-assignment-count',
      '11',
    );

    await firstGuest.reload();
    await expect(firstGuest.locator('[data-assignment-count]')).toHaveAttribute(
      'data-assignment-count',
      '11',
    );

    await lateGuest.goto(joinUrl);
    await lateGuest.getByLabel('Как тебя зовут?').fill('Катя');
    await lateGuest.getByRole('button', { name: 'Присоединиться' }).click();
    await expect(lateGuest.locator('.lobby-error')).toHaveText('Игра уже началась. Вход закрыт.');

    const sessionId = new URL(joinUrl).pathname.split('/').at(-1);
    const privateSnapshotStatus = await lateGuest.evaluate(async (id) => {
      const response = await fetch(`/api/lobby/${id}`);
      return response.status;
    }, sessionId);
    expect(privateSnapshotStatus).toBe(403);

    const forbiddenFinish = await lateGuest.evaluate(async (id) => {
      const response = await fetch('/api/lobby/finish', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sessionId: id }),
      });
      return response.status;
    }, sessionId);
    expect(forbiddenFinish).toBe(401);

    await tv.getByRole('button', { name: 'Настройки' }).click();
    await tv.getByRole('button', { name: 'Закончить игру' }).click();
    await expect(tv.getByRole('heading', { name: 'Закончить эту игру?' })).toBeVisible();
    await expect(tv.locator('.scrim')).toHaveCSS('opacity', '1');
    await tv.screenshot({ path: 'test-results/task-012-confirm-end.png' });
    await tv.getByRole('button', { name: 'Продолжить игру' }).click();
    await expect(tv.locator('canvas')).toBeVisible();

    await tv.getByRole('button', { name: 'Настройки' }).click();
    await tv.getByRole('button', { name: 'Закончить игру' }).click();
    const finishResponse = tv.waitForResponse((response) =>
      response.url().endsWith('/api/lobby/finish'),
    );
    await tv.getByRole('button', { name: 'Да, закончить игру' }).click();
    const finishResult = await finishResponse;
    expect(finishResult.ok(), await finishResult.text()).toBe(true);
    await expect(tv.getByRole('heading', { name: 'Игра завершена' })).toBeVisible({
      timeout: 15_000,
    });
    await tv.screenshot({ path: 'test-results/task-012-finished-host.png' });
    await expect(firstGuest.getByRole('heading', { name: 'Игра завершена' })).toBeVisible({
      timeout: 15_000,
    });
    await firstGuest.screenshot({ path: 'test-results/task-012-finished-helper.png' });
    await expect(secondGuest.getByRole('heading', { name: 'Игра завершена' })).toBeVisible({
      timeout: 15_000,
    });
    await firstGuest.reload();
    await expect(firstGuest.getByRole('heading', { name: 'Игра завершена' })).toBeVisible();

    const repeatedFinish = await tv.evaluate(async (id) => {
      const sendFinish = async () => {
        const response = await fetch('/api/lobby/finish', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ sessionId: id }),
        });
        return (await response.json()) as { session: { finished_at: string } };
      };
      const first = await sendFinish();
      const second = await sendFinish();
      return [first.session.finished_at, second.session.finished_at];
    }, sessionId);
    expect(repeatedFinish[1]).toBe(repeatedFinish[0]);

    await lateGuest.getByRole('button', { name: 'Присоединиться' }).click();
    await expect(lateGuest.locator('.lobby-error')).toHaveText(
      'Эта игра уже завершена. Войти в неё нельзя.',
    );

    await tv.getByRole('button', { name: 'Создать новую комнату' }).click();
    await expect(tv.getByRole('button', { name: 'Начать игру' })).toBeVisible();
    const newJoinUrl = await tv.locator('.lobby-link-row input').inputValue();
    expect(newJoinUrl).not.toBe(joinUrl);
  } finally {
    await Promise.all([
      tvContext.close(),
      firstGuestContext.close(),
      secondGuestContext.close(),
      lateGuestContext.close(),
    ]);
  }
});
