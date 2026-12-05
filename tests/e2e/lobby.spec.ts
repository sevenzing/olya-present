import { expect, test } from '@playwright/test';
import { enterHelperCode } from './maze';
import { createClient } from '@supabase/supabase-js';
import { advanceOpeningDialogue } from './dialogue';

test.setTimeout(120_000);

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
  const thirdGuestContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const lateGuestContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const tv = await tvContext.newPage();
  const firstGuest = await firstGuestContext.newPage();
  const secondGuest = await secondGuestContext.newPage();
  const thirdGuest = await thirdGuestContext.newPage();
  const lateGuest = await lateGuestContext.newPage();

  try {
    await tv.goto('/');
    await tv.getByTestId('create-room-button').click();

    const joinUrl = await tv.locator('.lobby-link-row input').inputValue();
    expect(tv.url()).toMatch(/\/play\/[A-Z0-9]{6}$/);
    expect(joinUrl).toMatch(/\/join\/[A-Z0-9]{6}$/);
    if (!joinUrl) throw new Error('The lobby did not show a guest link.');
    const publicId = new URL(joinUrl).pathname.split('/').at(-1);
    if (!publicId) throw new Error('The guest URL did not contain a public room ID.');
    const sessionId = await tv.evaluate(async (id) => {
      const response = await fetch(`/api/lobby/${id}?host=1`);
      const body = (await response.json()) as { session: { id: string } };
      return body.session.id;
    }, publicId);
    await tv.goto('/');
    const resumeRoomLink = tv.getByRole('link', { name: new RegExp(publicId) });
    await expect(resumeRoomLink).toBeVisible();
    await resumeRoomLink.click();
    await expect(tv).toHaveURL(new RegExp(`/play/${publicId}$`));
    const resumedJoinUrl = await tv.locator('.lobby-link-row input').inputValue();
    expect(resumedJoinUrl).toBe(joinUrl);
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

    await thirdGuest.goto(joinUrl);
    await thirdGuest.getByLabel('Как тебя зовут?').fill('Катя');
    await thirdGuest.getByRole('button', { name: 'Присоединиться' }).click();
    await expect(thirdGuest.locator('.agent-identity-emoji')).toHaveText('🐸');
    await expect(tv.getByRole('heading', { name: '3 / 9 помощников' })).toBeVisible({
      timeout: 7000,
    });

    await firstGuest.reload();
    await expect(firstGuest.locator('.agent-identity-emoji')).toHaveText('🦄');
    await expect(tv.getByRole('heading', { name: '3 / 9 помощников' })).toBeVisible();

    await tv.getByRole('button', { name: 'Начать игру' }).click();
    await expect(tv.locator('[data-dialogue-scene="opening"]')).toBeVisible();
    await advanceOpeningDialogue(tv);
    await expect(tv.locator('canvas')).toBeVisible();
    await expect(firstGuest.getByTestId('helper-search-title')).toBeVisible();
    await expect(firstGuest.getByTestId('helper-code-input')).toBeVisible();

    const gameSnapshot = await tv.evaluate(async (sessionId) => {
      const response = await fetch(`/api/game/${sessionId}`);
      return (await response.json()) as {
        quests: {
          id: string;
          showCode: string;
          reward: number;
          helpers: { helper_emoji: string }[];
        }[];
        beanCount: number;
        beanTotal: number;
      };
    }, sessionId);
    const laptopQuest = gameSnapshot.quests.find((quest) => quest.id === 'laptop-pinned-messages');
    if (!laptopQuest) throw new Error('The laptop quest is missing from the game snapshot.');
    expect(laptopQuest?.showCode).toMatch(/^show-\d{4}$/);
    expect(laptopQuest?.helpers).toHaveLength(1);
    expect(gameSnapshot.beanCount).toBe(0);
    expect(gameSnapshot.beanTotal).toBe(
      gameSnapshot.quests.reduce((total, quest) => total + quest.reward, 0),
    );

    const guests = [firstGuest, secondGuest, thirdGuest];
    const guestIdentities = await Promise.all(
      guests.map(async (guest) => ({
        guest,
        emoji: await guest.locator('.agent-identity-emoji').innerText(),
      })),
    );
    const assignedGuests = guestIdentities.filter(({ emoji }) =>
      laptopQuest?.helpers.some((helper) => helper.helper_emoji === emoji),
    );
    const unassignedGuest = guestIdentities.find(({ emoji }) =>
      laptopQuest?.helpers.every((helper) => helper.helper_emoji !== emoji),
    )?.guest;
    expect(assignedGuests).toHaveLength(1);
    expect(unassignedGuest).toBeTruthy();

    const taskCode = laptopQuest?.showCode;
    if (!taskCode) throw new Error('The laptop quest has no task code.');
    const firstAssigned = assignedGuests[0].guest;
    const knownCodes = new Set(gameSnapshot.quests.map((quest) => quest.showCode));
    const unknownCode = Array.from({ length: 1000 }, (_, index) => `show-${9000 + index}`).find(
      (candidate) => !knownCodes.has(candidate),
    );
    if (!unknownCode) throw new Error('Could not choose an unknown task code.');
    await enterHelperCode(
      firstAssigned.getByTestId('helper-code-input'),
      unknownCode.replace(/^show-/, ''),
    );
    await firstAssigned.getByTestId('helper-code-submit').click();
    await expect(firstAssigned.getByRole('alertdialog')).toBeVisible();
    await firstAssigned.getByRole('button', { name: 'Понятно' }).click();
    for (const { guest } of assignedGuests) {
      await enterHelperCode(guest.getByTestId('helper-code-input'), taskCode.replace(/^show-/, ''));
      await guest.getByTestId('helper-code-submit').click();
      await expect(guest.getByTestId('helper-instruction')).toBeVisible();
      await expect(guest.getByTestId('helper-instruction-title')).not.toBeEmpty();
      await expect(guest.getByTestId('helper-instruction-body')).not.toBeEmpty();
    }

    await enterHelperCode(
      unassignedGuest!.getByTestId('helper-code-input'),
      taskCode.replace(/^show-/, ''),
    );
    await unassignedGuest!.getByTestId('helper-code-submit').click();
    await expect(unassignedGuest!.getByRole('alertdialog')).toBeVisible();
    await unassignedGuest!.getByRole('button', { name: 'Понятно' }).click();
    await expect(unassignedGuest!.getByTestId('helper-code-submit')).toBeDisabled();
    await unassignedGuest!.reload();
    await expect(unassignedGuest!.getByTestId('helper-code-submit')).toBeDisabled();

    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SECRET_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );
    const wrongAnswer = await tv.evaluate(async (id) => {
      const response = await fetch(`/api/game/${id}/answer`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ questId: 'laptop-pinned-messages', answer: '24' }),
      });
      return (await response.json()) as { status: string; seconds: number };
    }, sessionId);
    expect(wrongAnswer).toEqual({ status: 'incorrect', seconds: 180 });
    const lockedAnswer = await tv.evaluate(async (id) => {
      const response = await fetch(`/api/game/${id}/answer`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ questId: 'laptop-pinned-messages', answer: '26' }),
      });
      return (await response.json()) as { status: string; seconds: number };
    }, sessionId);
    expect(lockedAnswer.status).toBe('locked');

    const { error: expireLockError } = await admin
      .from('quest_answer_locks')
      .update({ locked_until: new Date(Date.now() - 1000).toISOString() })
      .eq('session_id', sessionId)
      .eq('quest_id', 'laptop-pinned-messages');
    if (expireLockError) throw expireLockError;

    const submitAnswer = () =>
      tv.evaluate(async (id) => {
        const response = await fetch(`/api/game/${id}/answer`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ questId: 'laptop-pinned-messages', answer: '26' }),
        });
        return (await response.json()) as {
          status: string;
          newlyCompleted: boolean;
          beanCount: number;
        };
      }, sessionId);
    expect(await submitAnswer()).toEqual({
      status: 'completed',
      newlyCompleted: true,
      beanCount: laptopQuest.reward,
    });
    expect(await submitAnswer()).toEqual({
      status: 'completed',
      newlyCompleted: false,
      beanCount: laptopQuest.reward,
    });
    await expect(tv.getByTestId('coffee-bean-count')).toHaveText(`${laptopQuest.reward} / 100`, {
      timeout: 7000,
    });
    await enterHelperCode(
      assignedGuests[0].guest.getByTestId('helper-code-input'),
      taskCode.replace(/^show-/, ''),
    );
    await assignedGuests[0].guest.getByTestId('helper-code-submit').click();
    await expect(assignedGuests[0].guest.getByRole('alertdialog')).toBeVisible();
    await assignedGuests[0].guest.getByRole('button', { name: 'Понятно' }).click();
    await expect(assignedGuests[0].guest.getByTestId('helper-instruction')).toBeVisible();

    await firstGuest.reload();
    await expect(firstGuest.getByTestId('helper-search-title')).toBeVisible();

    await lateGuest.goto(joinUrl);
    await lateGuest.getByLabel('Как тебя зовут?').fill('Катя');
    await lateGuest.getByRole('button', { name: 'Присоединиться' }).click();
    await expect(lateGuest.locator('.lobby-error')).toHaveText('Игра уже началась. Вход закрыт.');

    const privateSnapshotStatus = await lateGuest.evaluate(async (id) => {
      const response = await fetch(`/api/lobby/${id}`);
      return response.status;
    }, publicId);
    expect(privateSnapshotStatus).toBe(409);

    const forbiddenFinish = await lateGuest.evaluate(async (id) => {
      const response = await fetch('/api/lobby/finish', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sessionId: id }),
      });
      return response.status;
    }, sessionId);
    expect(forbiddenFinish).toBe(404);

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
      thirdGuestContext.close(),
      lateGuestContext.close(),
    ]);
  }
});
