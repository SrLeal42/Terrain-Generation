import { describe, expect, it } from 'vitest';
import { deriveWorldSeeds } from '@core/math';
import {
  GENERATOR_VERSION,
  generateTerrainChunk,
  hashFloat32Array,
} from '@core/generation/terrain';
import {
  EXPECTED_GENERATOR_VERSION,
  GOLDEN_TERRAIN_CONFIG,
  TERRAIN_GOLDEN_CASES,
} from './terrain.golden.data';

describe('golden tests — terreno (DEV_GUIDE §4.1)', () => {
  it('mantém GENERATOR_VERSION sincronizado com os hashes dourados gravados', () => {
    expect(GENERATOR_VERSION).toBe(EXPECTED_GENERATOR_VERSION);
  });

  for (const entry of TERRAIN_GOLDEN_CASES) {
    it(`preserva hashes bit-a-bit: ${entry.name} (chunk ${entry.chunkX},${entry.chunkZ} lod ${entry.lod})`, () => {
      const terrainSeed = deriveWorldSeeds(entry.masterSeed).terrain;
      const chunk = generateTerrainChunk(
        terrainSeed,
        entry.chunkX,
        entry.chunkZ,
        entry.lod,
        GOLDEN_TERRAIN_CONFIG,
      );

      const heightsHash = hashFloat32Array(chunk.heights).toString(16).padStart(8, '0');
      const normalsHash = hashFloat32Array(chunk.normals).toString(16).padStart(8, '0');

      expect(heightsHash).toBe(entry.heightsHash);
      expect(normalsHash).toBe(entry.normalsHash);
    });
  }
});
