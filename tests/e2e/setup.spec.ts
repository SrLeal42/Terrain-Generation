import { expect, test } from '@playwright/test';
import { computeMathSelfTestDigest } from '../../src/core/math';

test('crossOriginIsolated ativo e determinismo bit-a-bit com Node', async ({ page }) => {
  await page.goto('/');

  const isolated = await page.evaluate(() => window.crossOriginIsolated);
  expect(isolated).toBe(true);

  const browserDigest = await page.locator('html').getAttribute('data-math-digest');
  const nodeDigest = computeMathSelfTestDigest();
  expect(browserDigest).toBe(nodeDigest);
});