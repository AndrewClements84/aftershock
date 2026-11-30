import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { defaultExperiment } from '../../src/shared/schema';

test('explore, compare, save, export and replay an incident', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByText('57.7', { exact: false })).toBeVisible();
  await expect(page.getByText('FAULT ACTIVE', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Payments.*success/ }).click();
  await expect(page.getByText('Payment processing', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Close inspector' }).click();
  await page.getByRole('slider', { name: 'Scrub experiment timeline' }).fill('0');
  await expect(page.getByText('BASELINE', { exact: true })).toBeVisible();
  await page.getByRole('checkbox', { name: 'Retry budget' }).check();
  await expect(page.getByText('Setup changed.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Compare defenses' }).click();
  await expect(page.getByRole('heading', { name: 'Did the defenses help?' })).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Experiment summary' }).getByText('81.5%', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Pause playback' }).click();
  await page.getByRole('button', { name: 'Save experiment', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('saved');
  await page.getByRole('button', { name: 'Experiments', exact: false }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(
    page.getByRole('dialog').getByText('The payment domino', { exact: true }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export JSON' }).click();
  expect((await downloadPromise).suggestedFilename()).toBe('aftershock-experiment.json');
  await page.reload();
  await page.getByRole('button', { name: 'Experiments', exact: false }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^The payment domino/ })
    .click();
  await expect(page.getByRole('checkbox', { name: 'Retry budget' })).toBeChecked();
  expect(errors).toEqual([]);
});

test('model dialog supports keyboard dismissal and returns focus', async ({ page }) => {
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'The model', exact: true });
  await trigger.click();
  await expect(page.getByRole('dialog')).toContainText('individual deadlines');
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});

test('valid imports run; malicious and oversized imports are rejected', async ({ page }) => {
  await page.goto('/');
  await page.locator('input[type=file]').setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"__proto__": {"admin": true}}'),
  });
  await expect(page.getByRole('alert')).toContainText('Invalid experiment file');
  await page.getByRole('button', { name: 'Dismiss error' }).click();
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'huge.json', mimeType: 'application/json', buffer: Buffer.alloc(5000) });
  await expect(page.getByRole('alert')).toContainText('4 KB');
  await page.getByRole('button', { name: 'Dismiss error' }).click();
  await page.locator('input[type=file]').setInputFiles({
    name: 'valid.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        ...defaultExperiment,
        name: 'Imported resilience check',
        retryBudget: true,
      }),
    ),
  });
  await expect(
    page.getByRole('heading', { name: 'Imported resilience check', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Retry budget' })).toBeChecked();
});

test('backend errors are visible and a retry recovers', async ({ page }) => {
  await page.route('**/api/simulate', (route) =>
    route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }),
  );
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('Simulation failed (503)');
  await page.unroute('**/api/simulate');
  await page.getByRole('button', { name: 'Run experiment', exact: true }).click();
  await expect(page.getByText('57.7', { exact: false })).toBeVisible();
});

test('mobile has no page overflow and every control remains usable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Run experiment', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Outage', exact: true }).click();
  await page.getByLabel('Target service').selectOption('inventory');
  await page.getByRole('button', { name: 'Run experiment', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Pause playback' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});

test('desktop and mobile have no detected WCAG A/AA violations', async ({ page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/');
    await expect(page.getByText('FAULT ACTIVE', { exact: true })).toBeVisible();
    const report = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(report.violations).toEqual([]);
  }
});
