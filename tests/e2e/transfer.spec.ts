import { expect, test } from '@playwright/test';

test.use({ deviceScaleFactor: 2 });

test('独立 GTO 简报和发射台只要求两个轨道目标', async ({ page }, info) => {
  await page.goto('/');
  const el = (id: string) => page.getByTestId(id);
  await el('quality-low').click();
  await expect(el('mission-gto-injection')).toHaveAttribute('data-state', 'locked');
  await el('unlock-all').check();
  await el('mission-gto-injection').click();
  await expect(el('briefing-scoring')).toContainText('远地点精度');
  await page.screenshot({ path: info.outputPath('同步转移任务.png') });
  await el('start-mission').click();
  await expect(el('mission-title')).toContainText('地球同步转移轨道注入');
  await expect(el('vehicle-panel')).toContainText('宇宙神V 401');
  await expect(el('objective-parking')).toBeVisible();
  await expect(el('objective-gto')).toBeVisible();
  await expect(el('objective-geo')).toHaveCount(0);
  await el('stage-button').click();
  await expect(el('stage-button')).not.toHaveText('点火起飞');
});

test('联盟号 MS-25 在轨启用服务舱后分离返回舱', async ({ page }, info) => {
  await page.goto('/');
  const el = (id: string) => page.getByTestId(id);
  await el('quality-low').click();
  await el('tab-sandbox').click();
  await el('vehicle-soyuz-ms-25').click();
  await el('site-baikonur').click();
  await el('start-orbit').click();
  await el('enter-flight').click();
  await expect(el('vehicle-panel')).toContainText('联盟号 MS-25');
  await expect(el('stage-button')).toContainText('启动服务舱');
  await el('stage-button').click();
  await expect(el('stage-button')).toContainText('分离服务舱');
  await el('pause-button').click();
  await el('camera-chase').click();
  // 等待全景切换到跟随相机（过渡最长 3.6 秒）。
  await page.waitForTimeout(4100);
  await page.screenshot({ path: info.outputPath('联盟号在轨.png') });
  await el('pause-button').click();
  await el('stage-button').click();
  await expect(el('stage-button')).toHaveText('无后续分级');
});
