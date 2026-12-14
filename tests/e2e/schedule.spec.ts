import { expect, test } from '@playwright/test';

test.use({ deviceScaleFactor: 2 });

test('出发时间跨菜单保存，飞行时间表按 UTC 跨日显示节点和交会预报', async ({ page }, info) => {
  await page.goto('/');
  const el = (id: string) => page.getByTestId(id);
  const click = (id: string) => el(id).click();
  await click('quality-low');
  await el('epoch-picker').locator('summary').click();
  await el('epoch-input').fill('2052-01-01T12:34');
  await expect(el('epoch-apply')).toBeDisabled();
  await el('epoch-input').fill('2028-02-29T23:59:55');
  await click('epoch-apply');
  await page.reload();
  await click('tab-sandbox');
  await expect(el('epoch-picker')).toContainText('2028-02-29 23:59:55 UTC');
  await click('vehicle-atlas-v-401');
  await click('start-orbit');
  await click('enter-rendezvous');
  await click('pause-button');
  await click('plan-rendezvous');
  await expect(el('maneuver-status')).toBeVisible();
  await click('timeline-toggle');
  await expect(el('timeline-start')).toHaveText('2028-02-29 23:59:55');
  await expect(el('eta-node')).toContainText('2028-03-01');
  await expect(el('eta-ignite')).toBeVisible();
  await expect(el('eta-approach')).toBeVisible();
  await page.screenshot({ path: info.outputPath('飞行时间表.png') });
  await click('layout-edit');
  const grip = (await el('drag-schedule').boundingBox())!;
  await page.mouse.move(grip.x + 12, grip.y + 8);
  await page.mouse.down();
  await page.mouse.move(grip.x + 152, grip.y + 28, { steps: 4 });
  await page.mouse.up();
  await click('layout-edit');
  await expect(el('drag-schedule')).toHaveCount(0);
  expect((await el('flight-timeline').boundingBox())!.x).toBeGreaterThan(grip.x + 100);
  await click('menu-button');
  await el('epoch-picker').locator('summary').click();
  await click('epoch-reset');
  await expect(el('epoch-picker')).toContainText('2026-04-12');
});

test('知识库配平实验调整升力方向', async ({ page }, info) => {
  await page.goto('/');
  await page.getByTestId('tab-wiki').click();
  await page.getByTestId('wiki-lifting-entry').click();
  await page.getByTestId('trim-bank').fill('45');
  await expect(page.getByTestId('trim-up')).toContainText('0.1');
  await page.screenshot({ path: info.outputPath('升力实验.png') });
});
