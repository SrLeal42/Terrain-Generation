import { expect, test } from '@playwright/test';
import { deriveWorldSeeds, fnv1a32 } from '../../src/core/math';
import { generateTerrainChunk, hashFloat32Array } from '../../src/core/generation/terrain';

test('Fase 0a: textura R32F ativa e chunk (0,0) determinístico entre navegadores e Node', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });

  await page.goto('/');

  const webgl2 = await page.locator('html').getAttribute('data-webgl2');
  const r32fOk = await page.locator('html').getAttribute('data-r32f-ok');
  const browserChunkHash = await page.locator('html').getAttribute('data-chunk-hash');

  const masterSeed = fnv1a32('terrain-generation-phase0a');
  const terrainSeed = deriveWorldSeeds(masterSeed).terrain;
  const expectedChunk = generateTerrainChunk(terrainSeed, 0, 0, 0);
  const expectedHash = hashFloat32Array(expectedChunk.heights).toString(16).padStart(8, '0');

  expect(webgl2).toBe('true');
  expect(r32fOk).toBe('true');
  expect(browserChunkHash).toBe(expectedHash);
  expect(errors).toEqual([]);
});