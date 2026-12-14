import { expect, test } from '@playwright/test';
interface DebugApi {
  perf(): { fps: number };
  snapshot(): { vehicle: { mass: number } } | null;
  sim(): { telemetry: { altitude: number } | null };
}

test.use({ deviceScaleFactor: 2 });
test('内置火箭试飞、真实耗料、曲线持久化与回看', async ({ page }, info) => {
  test.setTimeout(180_000);
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  await page.goto('/');
  await expect(page.getByTestId('tab-design')).toHaveCount(0);
  await page.getByTestId('tab-sandbox').click();
  await page.getByTestId('vehicle-mercury-redstone').click();
  await page.getByTestId('enter-flight').click();
  await expect(page.getByTestId('vehicle-panel')).toContainText('水星-红石');
  await expect.poll(() => page.evaluate(() => (window as unknown as { __orbitalFrontier: DebugApi }).__orbitalFrontier.snapshot()?.vehicle.mass).then((mass) => Math.round(mass ?? 0))).toBe(29_937);
  await page.getByTestId('stage-button').click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __orbitalFrontier: DebugApi }).__orbitalFrontier.sim().telemetry?.altitude ?? 0)).toBeGreaterThan(100);
  expect(await page.evaluate(() => (window as unknown as { __orbitalFrontier: DebugApi }).__orbitalFrontier.snapshot()!.vehicle.mass)).toBeLessThan(29_937);
  await page.getByTestId('throttle-cut').click();
  await page.getByTestId('warp-5').click();
  await expect(page.getByTestId('flight-summary')).toBeVisible();
  await page.getByTestId('summary-menu').click();
  await page.getByTestId('tab-logbook').click();
  await expect(page.getByTestId('archive-notice')).toContainText('曲线已保存');
  await page.reload();
  await expect(page.getByTestId('logbook-entry')).toHaveCount(1);
  await expect(page.getByTestId('logbook-entry').first()).toContainText('水星-红石');
  await page.getByRole('button', { name: '查看遥测曲线' }).first().click();
  await expect(page.getByTestId('archive-playback')).toBeVisible();
  const slider = page.getByTestId('archive-time');
  const initial = await page.getByTestId('archive-reading').textContent();
  const max = await slider.getAttribute('max');
  expect(Number(max)).toBeGreaterThan(Number(await slider.getAttribute('min')));
  await expect(slider).toBeEnabled();
  // 用键盘把滑块拖到末端（End 键）：比 fill() 写入浮点数更接近真实操作，也不受 step="any" 的取整影响
  await slider.focus();
  await page.keyboard.press('End');
  await expect(slider).toHaveValue(max!);
  await expect(page.getByTestId('archive-reading')).not.toHaveText(initial!);
  await page.getByRole('button', { name: '从头回看', exact: true }).click();
  await expect(page.getByRole('button', { name: '暂停回看', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '暂停回看', exact: true }).click();
  await page.getByTestId('archive-playback').scrollIntoViewIfNeeded();
  const playbackBox = await page.getByTestId('archive-playback').boundingBox();
  const settingsBox = await page.getByTestId('menu-settings').boundingBox();
  expect(settingsBox!.y).toBeGreaterThanOrEqual(playbackBox!.y + playbackBox!.height);
  await page.screenshot({ path: info.outputPath('阶段七遥测回看.png') });
  // 用存储接口破坏档案来验证校验路径，不改物理状态。
  await page.evaluate(async () => {
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open('orbital-frontier/flights', 1);
      request.onsuccess = () => {
        const db = request.result, tx = db.transaction('telemetry', 'readwrite'), store = tx.objectStore('telemetry');
        const cursor = store.openCursor();
        cursor.onsuccess = () => { const item = cursor.result; if (item) item.update({ ...item.value, version: 999 }); };
        tx.oncomplete = () => { db.close(); resolve(); }; tx.onerror = () => reject(tx.error);
      };
      request.onerror = () => reject(request.error);
    });
  });
  await page.getByRole('button', { name: '关闭遥测回看' }).click();
  await page.getByRole('button', { name: '查看遥测曲线' }).click();
  await expect(page.getByTestId('archive-viewer')).toContainText('已损坏');
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByTestId('reset-career').click();
  await expect(page.getByTestId('logbook-empty')).toBeVisible();
  await expect(page.getByTestId('archive-notice')).toContainText('已清空');
  expect(problems).toEqual([]);
});
