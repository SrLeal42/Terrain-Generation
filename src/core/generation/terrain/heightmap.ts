import type { Seed } from '@core/math';
import { sampleBaseHeight } from './noise';
import {
  CHUNK_MARGIN,
  CHUNK_PADDED_SAMPLES,
  CHUNK_SAMPLES,
  CHUNK_SIZE,
  DEFAULT_TERRAIN_GEN_CONFIG,
} from './types';
import type { TerrainChunkData, TerrainGenConfig } from './types';

interface MutableTerrainChunkData {
  chunkX: number;
  chunkZ: number;
  lod: number;
  spacing: number;
  readonly samplesPerSide: number;
  readonly margin: number;
  readonly heights: Float32Array;
  readonly paddedHeights: Float32Array;
  readonly normals: Float32Array;
  minHeight: number;
  maxHeight: number;
}

export function allocateTerrainChunkData(
  chunkX: number,
  chunkZ: number,
  lod = 0,
): TerrainChunkData {
  const safeLod = Math.max(0, lod | 0);
  return {
    chunkX: chunkX | 0,
    chunkZ: chunkZ | 0,
    lod: safeLod,
    spacing: 1 << safeLod,
    samplesPerSide: CHUNK_SAMPLES,
    margin: CHUNK_MARGIN,
    heights: new Float32Array(CHUNK_SAMPLES * CHUNK_SAMPLES),
    paddedHeights: new Float32Array(CHUNK_PADDED_SAMPLES * CHUNK_PADDED_SAMPLES),
    normals: new Float32Array(CHUNK_SAMPLES * CHUNK_SAMPLES * 3),
    minHeight: 0,
    maxHeight: 0,
  };
}

export function generateTerrainChunk(
  seed: Seed,
  chunkX: number,
  chunkZ: number,
  lod = 0,
  config: Readonly<TerrainGenConfig> = DEFAULT_TERRAIN_GEN_CONFIG,
  out?: TerrainChunkData,
): TerrainChunkData {
  const safeLod = Math.max(0, lod | 0);
  const spacing = 1 << safeLod;
  const cx = chunkX | 0;
  const cz = chunkZ | 0;

  const target: MutableTerrainChunkData = (out as MutableTerrainChunkData | undefined) ??
    (allocateTerrainChunkData(cx, cz, safeLod) as MutableTerrainChunkData);

  target.chunkX = cx;
  target.chunkZ = cz;
  target.lod = safeLod;
  target.spacing = spacing;

  const padded = target.paddedHeights;
  const heights = target.heights;
  const normals = target.normals;

  const originX = cx * CHUNK_SIZE * spacing;
  const originZ = cz * CHUNK_SIZE * spacing;
  const paddedSide = CHUNK_PADDED_SAMPLES;

  for (let pz = 0; pz < paddedSide; pz++) {
    const wz = originZ + (pz - CHUNK_MARGIN) * spacing;
    const rowOffset = pz * paddedSide;
    for (let px = 0; px < paddedSide; px++) {
      const wx = originX + (px - CHUNK_MARGIN) * spacing;
      padded[rowOffset + px] = Math.fround(sampleBaseHeight(seed, wx, wz, spacing, config));
    }
  }

  const twoSpacing = 2 * spacing;
  let minH = Infinity;
  let maxH = -Infinity;

  for (let iz = 0; iz < CHUNK_SAMPLES; iz++) {
    const pRow = (iz + CHUNK_MARGIN) * paddedSide;
    const pDown = iz * paddedSide;
    const pUp = (iz + CHUNK_MARGIN * 2) * paddedSide;
    const hRow = iz * CHUNK_SAMPLES;

    for (let ix = 0; ix < CHUNK_SAMPLES; ix++) {
      const h = padded[pRow + ix + CHUNK_MARGIN]!;
      heights[hRow + ix] = h;
      if (h < minH) minH = h;
      if (h > maxH) maxH = h;

      const nx = padded[pRow + ix]! - padded[pRow + ix + 2]!;
      const ny = twoSpacing;
      const nz = padded[pDown + ix + CHUNK_MARGIN]! - padded[pUp + ix + CHUNK_MARGIN]!;
      const invLen = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);

      const nIdx = (hRow + ix) * 3;
      normals[nIdx] = nx * invLen;
      normals[nIdx + 1] = ny * invLen;
      normals[nIdx + 2] = nz * invLen;
    }
  }

  target.minHeight = minH;
  target.maxHeight = maxH;
  return target;
}