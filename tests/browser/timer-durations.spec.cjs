const { test, expect } = require('@playwright/test');

async function ready(page) {
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
}

async function expectDurations(page, focus, shortBreak, longBreak) {
  await expect(page.getByRole('spinbutton', { name: 'Focus minutes', exact: true })).toHaveValue(
    String(focus)
  );
  await expect(
    page.getByRole('spinbutton', { name: 'Short break minutes', exact: true })
  ).toHaveValue(String(shortBreak));
  await expect(
    page.getByRole('spinbutton', { name: 'Long break minutes', exact: true })
  ).toHaveValue(String(longBreak));
}

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date('2026-10-27T04:00:00Z') });
  await page.goto('/index.html');
  await ready(page);
});

test('custom durations persist, run each session type, and restore defaults', async ({ page }) => {
  await expectDurations(page, 25, 5, 15);
  await page.getByRole('spinbutton', { name: 'Focus minutes', exact: true }).fill('30');
  await page.getByRole('spinbutton', { name: 'Short break minutes', exact: true }).fill('7');
  await page.getByRole('spinbutton', { name: 'Long break minutes', exact: true }).fill('20');
  await page.getByRole('button', { name: 'Save durations', exact: true }).click();
  await expect(page.locator('#timer-display')).toHaveText('30:00');
  await page.reload();
  await ready(page);
  await expectDurations(page, 30, 7, 20);

  await page.getByRole('button', { name: 'Start focus session', exact: true }).click();
  await expect(page.getByRole('spinbutton', { name: 'Focus minutes', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Use defaults', exact: true })).toBeDisabled();
  await expect(page.locator('#timer-settings-hint')).toHaveText(
    'Pause the timer to edit durations.'
  );
  await page.clock.fastForward(30 * 60000);
  await expect(page.locator('#timer-kind')).toHaveValue('short-break');
  await expect(page.locator('#timer-display')).toHaveText('07:00');
  await expect(page.locator('#focus-goal-label')).toHaveText('1 / 4 sessions today');

  await page.getByRole('button', { name: 'Start break', exact: true }).click();
  await page.clock.fastForward(7 * 60000);
  await expect(page.locator('#timer-kind')).toHaveValue('focus');
  await expect(page.locator('#timer-display')).toHaveText('30:00');
  await page.locator('#timer-kind').selectOption('long-break');
  await expect(page.locator('#timer-display')).toHaveText('20:00');
  await page.getByRole('button', { name: 'Start break', exact: true }).click();
  await page.clock.fastForward(20 * 60000);
  await expect(page.locator('#timer-kind')).toHaveValue('focus');
  await expect(page.locator('#focus-goal-label')).toHaveText('1 / 4 sessions today');

  await page.getByRole('button', { name: 'Use defaults', exact: true }).click();
  await expect(page.locator('#timer-display')).toHaveText('25:00');
  await expectDurations(page, 25, 5, 15);
  await page.reload();
  await ready(page);
  await expectDurations(page, 25, 5, 15);
});

test('invalid durations cannot replace saved values', async ({ page }) => {
  for (const [name, values, valid] of [
    ['Focus minutes', ['', '0', '121', '2.5'], '25'],
    ['Short break minutes', ['0', '31'], '5'],
    ['Long break minutes', ['0', '61'], '15'],
  ]) {
    const input = page.getByRole('spinbutton', { name, exact: true });
    for (const value of values) {
      await input.fill(value);
      await page.getByRole('button', { name: 'Save durations', exact: true }).click();
      expect(await input.evaluate((element) => element.validity.valid)).toBe(false);
      await expect(page.locator('#timer-display')).toHaveText('25:00');
    }
    await input.fill(valid);
  }
  await page.reload();
  await ready(page);
  await expectDurations(page, 25, 5, 15);
});

test('editing a break preserves paused focus time and mobile controls fit', async ({ page }) => {
  await page.getByRole('button', { name: 'Start focus session', exact: true }).click();
  await page.clock.fastForward(60000);
  await page.getByRole('button', { name: 'Pause session', exact: true }).click();
  await expect(page.locator('#timer-display')).toHaveText('24:00');
  await page.getByRole('spinbutton', { name: 'Short break minutes', exact: true }).fill('8');
  await page.getByRole('button', { name: 'Save durations', exact: true }).click();
  await expect(page.locator('#timer-display')).toHaveText('24:00');
  await expect(page.getByRole('button', { name: 'Resume session', exact: true })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expectDurations(page, 25, 8, 15);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true
  );
  await page.locator('#focus-card').scrollIntoViewIfNeeded();
  await page.getByRole('spinbutton', { name: 'Focus minutes', exact: true }).focus();
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('spinbutton', { name: 'Short break minutes', exact: true })
  ).toBeFocused();
});
