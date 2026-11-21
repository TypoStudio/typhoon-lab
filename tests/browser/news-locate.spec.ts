import { test, expect, type Page } from '@playwright/test';

/** Load a replay that has city damage news (each carries a place) and open the news tab. */
async function openPlaceNews(page: Page, size: { width: number; height: number }) {
  await page.setViewportSize(size);
  await page.goto('/?renderer=canvas&lang=en&seed=20261022&help=0&start=2026-08-01');
  await expect(page.getByTestId('app')).toHaveAttribute('data-ready', 'true');
  const replay = await page.evaluate(async () => {
    const enginePath = '/src/simulation/engine.ts';
    const storagePath = '/src/ui/storage.ts';
    const { createGame, placeTool, stepGame } = await import(enginePath);
    const { buildReplay } = await import(storagePath);
    const state = createGame();
    for (const type of ['warm', 'moisture', 'low']) placeTool(state, type, 130, 18);
    for (let tick = 0; tick < 800; tick++) stepGame(state);
    return buildReplay(state);
  });
  if (!(await page.getByTestId('sidebar').isVisible())) await page.getByTestId('sidebar-toggle').click();
  await page.getByTestId('tab-replay').click();
  await page.getByTestId('import-replay-input').setInputFiles({ name: 'news.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(replay)) });
  await expect(page.getByTestId('replay-message')).toContainText(String(replay.untilTick));
  await page.getByTestId('tab-news').click();
  const row = page.locator('.news--place').first();
  await expect(row).toBeVisible();
  // Park the camera far from anywhere the news can point at.
  await page.evaluate(() => (window as any).__typhoonLab.mapView.centerOn(-150, -40));
  return row;
}

const centre = (page: Page) => page.evaluate(() => (window as any).__typhoonLab.mapView.centerLonLat() as [number, number]);

test('on phones a news item with a place closes the sidebar and moves the map', async ({ page }) => {
  test.setTimeout(90_000);
  const row = await openPlaceNews(page, { width: 390, height: 844 });
  await row.click();
  await expect(page.getByTestId('sidebar')).toBeHidden();
  await expect(page.getByTestId('sidebar-toggle')).toBeFocused();
  const [lon, lat] = await centre(page);
  expect(Math.hypot(lon + 150, lat + 40)).toBeGreaterThan(5);
});

test('on phones Enter on a news item closes the sidebar and it stays closed', async ({ page }) => {
  test.setTimeout(90_000);
  const row = await openPlaceNews(page, { width: 390, height: 844 });
  await row.focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  await expect(page.getByTestId('sidebar')).toBeHidden();
  const [lon, lat] = await centre(page);
  expect(Math.hypot(lon + 150, lat + 40)).toBeGreaterThan(5);
});

test('on desktop a news item with a place moves the map and keeps the sidebar open', async ({ page }) => {
  test.setTimeout(90_000);
  const row = await openPlaceNews(page, { width: 1440, height: 900 });
  await row.click();
  await expect(page.getByTestId('sidebar')).toBeVisible();
  const [lon, lat] = await centre(page);
  expect(Math.hypot(lon + 150, lat + 40)).toBeGreaterThan(5);
});
