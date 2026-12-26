import type { TerrainGenConfig } from '@core/params';

export interface TerrainGoldenCase {
  readonly name: string;
  readonly masterSeed: number;
  readonly chunkX: number;
  readonly chunkZ: number;
  readonly lod: number;
  readonly heightsHash: string;
  readonly normalsHash: string;
}

export const EXPECTED_GENERATOR_VERSION = 1;

/**
 * Snapshot congelado de parâmetros para os golden tests.
 * Alterar DEFAULT_TERRAIN_PARAMS para demos visuais não quebra esta suíte;
 * alterar qualquer algoritmo de geração exige incrementar GENERATOR_VERSION e regravar os hashes.
 */
export const GOLDEN_TERRAIN_CONFIG: Readonly<TerrainGenConfig> = {
  baseWavelength: 256,
  amplitude: 36,
  octaves: 6,
  lacunarity: 2,
  persistence: 0.5,
};

export const TERRAIN_GOLDEN_CASES: readonly TerrainGoldenCase[] = [
  {
    name: 'seed-zero-origin',
    masterSeed: 0,
    chunkX: 0,
    chunkZ: 0,
    lod: 0,
    heightsHash: '1324b181',
    normalsHash: 'f17f05d2',
  },
  {
    name: 'seed-one-origin',
    masterSeed: 1,
    chunkX: 0,
    chunkZ: 0,
    lod: 0,
    heightsHash: '77cc57be',
    normalsHash: '4b3d6474',
  },
  {
    name: 'seed-int32-max',
    masterSeed: 2147483647,
    chunkX: 3,
    chunkZ: -2,
    lod: 0,
    heightsHash: '742d48a5',
    normalsHash: 'd4441bb9',
  },
  {
    name: 'seed-sign-bit',
    masterSeed: 2147483648,
    chunkX: -1,
    chunkZ: -1,
    lod: 0,
    heightsHash: 'fb3d40c2',
    normalsHash: 'f3c5a49c',
  },
  {
    name: 'seed-uint32-max',
    masterSeed: 4294967295,
    chunkX: 12,
    chunkZ: 34,
    lod: 0,
    heightsHash: '9586a902',
    normalsHash: '16057982',
  },
  {
    name: 'phase0a-c00-lod0',
    masterSeed: 3503187894,
    chunkX: 0,
    chunkZ: 0,
    lod: 0,
    heightsHash: 'db1ed89c',
    normalsHash: 'd3c99947',
  },
  {
    name: 'phase0a-c10-lod0',
    masterSeed: 3503187894,
    chunkX: 1,
    chunkZ: 0,
    lod: 0,
    heightsHash: 'ba08389e',
    normalsHash: '7e0f1c8b',
  },
  {
    name: 'phase0a-neg-chunk',
    masterSeed: 3503187894,
    chunkX: -15,
    chunkZ: -27,
    lod: 0,
    heightsHash: '33c50ede',
    normalsHash: 'd2ef58d7',
  },
  {
    name: 'far-1000km-lod0',
    masterSeed: 3571850106,
    chunkX: 7812,
    chunkZ: -7812,
    lod: 0,
    heightsHash: '712baaad',
    normalsHash: '1e17d50e',
  },
  {
    name: 'nyquist-lod1',
    masterSeed: 3503187894,
    chunkX: 0,
    chunkZ: 0,
    lod: 1,
    heightsHash: '9dd876c2',
    normalsHash: '18017c85',
  },
  {
    name: 'nyquist-lod2',
    masterSeed: 3503187894,
    chunkX: 0,
    chunkZ: 0,
    lod: 2,
    heightsHash: 'f764dc49',
    normalsHash: '42fcae83',
  },
  {
    name: 'nyquist-lod4',
    masterSeed: 3503187894,
    chunkX: -2,
    chunkZ: 5,
    lod: 4,
    heightsHash: '6253018f',
    normalsHash: 'a339a045',
  },
];