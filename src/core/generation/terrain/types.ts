import type { Seed } from '@core/math';
import { DEFAULT_TERRAIN_PARAMS } from '@core/params';
import type { TerrainGenConfig } from '@core/params';

export const CHUNK_SIZE = 128;
export const CHUNK_SAMPLES = 129;
export const CHUNK_MARGIN = 1;
export const CHUNK_PADDED_SAMPLES = CHUNK_SAMPLES + CHUNK_MARGIN * 2; // 131

export type { TerrainGenConfig };
export const DEFAULT_TERRAIN_GEN_CONFIG: Readonly<TerrainGenConfig> = DEFAULT_TERRAIN_PARAMS;

export interface TerrainChunkData {
  readonly chunkX: number;
  readonly chunkZ: number;
  readonly lod: number;
  readonly spacing: number;
  readonly samplesPerSide: number;
  readonly margin: number;
  /** Alturas 129 × 129: heights[iz * 129 + ix], origem no canto mínimo do chunk. */
  readonly heights: Float32Array;
  /** Alturas 131 × 131 com margem de 1 amostra: padded[(iz + 1) * 131 + (ix + 1)]. */
  readonly paddedHeights: Float32Array;
  /** Normais suavizadas 129 × 129 × 3: normals[(iz * 129 + ix) * 3 + {0,1,2}]. */
  readonly normals: Float32Array;
  minHeight: number;
  maxHeight: number;
}

export type TerrainSeed = Seed;