import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
const browser = await chromium.launch({ channel: process.env.CI ? undefined : 'msedge' });
await mkdir('docs/images', { recursive: true });
const page = await browser.newPage({
  viewport: { width: 1600, height: 1200 },
  deviceScaleFactor: 1,
});
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
await page.goto('http://127.0.0.1:4173');
await page.getByText('FAULT ACTIVE', { exact: true }).waitFor();
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: 'docs/images/aftershock-desktop.png', fullPage: true });
await page.getByRole('checkbox', { name: 'Retry budget' }).check();
await page.getByRole('button', { name: 'Compare defenses' }).click();
await page.getByRole('heading', { name: 'Did the defenses help?' }).waitFor();
await page.getByRole('button', { name: 'Pause playback' }).click();
await page.getByRole('slider', { name: 'Scrub experiment timeline' }).fill('96');
await page.screenshot({ path: 'docs/images/aftershock-comparison.png', fullPage: true });
await page.setViewportSize({ width: 390, height: 844 });
await page.goto('http://127.0.0.1:4173');
await page.getByText('FAULT ACTIVE', { exact: true }).waitFor();
await page.screenshot({ path: 'docs/images/aftershock-mobile.png', fullPage: true });
console.log(JSON.stringify({ browserErrors: errors }));
await browser.close();
