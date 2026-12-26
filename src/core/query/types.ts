import type { TerrainChunkData } from '@core/generation/terrain';

export const DEFAULT_Y_HINT_TOLERANCE = 0.5;

export enum SurfaceType {
  Grass = 0,
  Dirt = 1,
  Rock = 2,
  Sand = 3,
  Asphalt = 4,
  Concrete = 5,
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface BiomeWeights {
  plains: number;
  mountain: number;
  desert: number;
}

export interface SurfaceSample {
  height: number;
  normal: Vec3;
  /** Seno do ângulo de inclinação: sqrt(1 - normal.y^2) ∈ [0, 1] (0 = plano, 1 = 90°). */
  slope: number;
  surface: SurfaceType;
  biome: BiomeWeights;
  roadSegment?: string;
  /** 0 = solo; > 0 = estrutura elevada (futuro: pontes/viadutos). */
  layer: number;
}

export interface SurfaceLayerCandidate {
  height: number;
  normalX: number;
  normalY: number;
  normalZ: number;
  surface: SurfaceType;
  layer: number;
  roadSegment?: string;
}

export interface TerrainChunkProvider {
  getChunk(chunkX: number, chunkZ: number): TerrainChunkData | undefined;
}