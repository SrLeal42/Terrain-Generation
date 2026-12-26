import { expect, test } from '@playwright/test';
import { deriveWorldSeeds, fnv1a32 } from '../../src/core/math';
import { DEFAULT_WORLD_SEED_TEXT } from '../../src/core/params';
import { PHASE0A_NAV_CONFIG } from '../../src/engine/config';
import { CHUNK_SIZE, generateTerrainChunk, hashFloat32Array } from '../../src/core/generation/terrain';

test('Fase 0a: R32F (criação + update + readback), foco suave, saltos aditivos e floating origin', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });

  await page.goto('/');
  const html = page.locator('html');

  const masterSeed = fnv1a32(DEFAULT_WORLD_SEED_TEXT);
  const terrainSeed = deriveWorldSeeds(masterSeed).terrain;

  // 1. Estado inicial no centro do chunk (0, 0)
  const expected00 = hashFloat32Array(generateTerrainChunk(terrainSeed, 0, 0, 0).heights)
    .toString(16)
    .padStart(8, '0');

  await expect(html).toHaveAttribute('data-webgl2', 'true');
  await expect(html).toHaveAttribute('data-r32f-ok', 'true');
  await expect(html).toHaveAttribute('data-r32f-readback-ok', 'true');
  await expect(html).toHaveAttribute('data-floating-origin-mode', 'true');
  await expect(html).toHaveAttribute('data-chunk-hash', expected00);

  // 2. Toque suave no botão → (avança exatamente nudgeMeters sem quebrar a cena)
  const initialFocusX = Number(await html.getAttribute('data-focus-x'));
  await page.locator('#btn-step-east').click();
  const nudgedFocusX = Number(await html.getAttribute('data-focus-x'));
  expect(nudgedFocusX).toBeCloseTo(initialFocusX + PHASE0A_NAV_CONFIG.nudgeMeters, 1);

  // 3. Saltos aditivos acumulativos (+1.000 km duas vezes -> ~2.000 km) + update R32F + floating origin
  await page.evaluate(() => {
    window.__PHASE0A__?.moveFocusBy(1_000_000, 0);
    window.__PHASE0A__?.moveFocusBy(1_000_000, 0);
  });

  const farFocusX = Number(await html.getAttribute('data-focus-x'));
  expect(farFocusX).toBeGreaterThan(2_000_000);

  const farChunkX = Math.floor(farFocusX / CHUNK_SIZE);
  const expectedFar = hashFloat32Array(generateTerrainChunk(terrainSeed, farChunkX, 0, 0).heights)
    .toString(16)
    .padStart(8, '0');

  await expect(html).toHaveAttribute('data-r32f-readback-ok', 'true');
  await expect(html).toHaveAttribute('data-chunk-hash', expectedFar);
  expect(Number(await html.getAttribute('data-update-count'))).toBeGreaterThanOrEqual(2);

  const offsetX = Number(await html.getAttribute('data-floating-origin-offset-x'));
  expect(Math.abs(offsetX)).toBeGreaterThan(1_999_000);

  // 4. Reset para origem (0, 0) restaura chunk (0, 0) e readback OK
  await page.evaluate(() => window.__PHASE0A__?.setFocusMeters(0, 0));
  await expect(html).toHaveAttribute('data-base-chunk-x', '0');
  await expect(html).toHaveAttribute('data-r32f-readback-ok', 'true');
  await expect(html).toHaveAttribute('data-chunk-hash', expected00);

  expect(errors).toEqual([]);
});
