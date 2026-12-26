import { CHUNK_SIZE } from '@core/generation/terrain';
import type { TerrainChunkData } from '@core/generation/terrain';
import { DEFAULT_Y_HINT_TOLERANCE, SurfaceType } from './types';
import type {
  SurfaceLayerCandidate,
  SurfaceSample,
  TerrainChunkProvider,
  Vec3,
} from './types';

const LAYER0_SCRATCH: [SurfaceLayerCandidate] = [
  {
    height: 0,
    normalX: 0,
    normalY: 1,
    normalZ: 0,
    surface: SurfaceType.Grass,
    layer: 0,
  },
];

export function createSurfaceSample(): SurfaceSample {
  return {
    height: 0,
    normal: { x: 0, y: 1, z: 0 },
    slope: 0,
    surface: SurfaceType.Grass,
    biome: { plains: 1, mountain: 0, desert: 0 },
    layer: 0,
  };
}

export function selectSurfaceLayer(
  candidates: readonly SurfaceLayerCandidate[],
  count: number,
  yHint: number | undefined,
  out: SurfaceSample,
  tolerance = DEFAULT_Y_HINT_TOLERANCE,
): boolean {
  if (count <= 0) {
    return false;
  }

  let bestIdx = -1;
  let bestH = -Infinity;
  let groundIdx = -1;
  let groundH = -Infinity;

  for (let i = 0; i < count; i++) {
    const c = candidates[i]!;
    if (c.layer === 0 && c.height > groundH) {
      groundH = c.height;
      groundIdx = i;
    }
    if (yHint !== undefined && c.height > yHint + tolerance) {
      continue;
    }
    if (c.height > bestH) {
      bestH = c.height;
      bestIdx = i;
    }
  }

  const chosenIdx = bestIdx !== -1 ? bestIdx : groundIdx !== -1 ? groundIdx : 0;
  const chosen = candidates[chosenIdx]!;

  out.height = chosen.height;
  out.normal.x = chosen.normalX;
  out.normal.y = chosen.normalY;
  out.normal.z = chosen.normalZ;
  out.slope = Math.sqrt(Math.max(0, 1 - chosen.normalY * chosen.normalY));
  out.surface = chosen.surface;
  out.layer = chosen.layer;
  out.roadSegment = chosen.roadSegment;

  return true;
}

export function sampleChunkSurfaceLocal(
  chunk: TerrainChunkData,
  localX: number,
  localZ: number,
  out: SurfaceSample,
  yHint?: number,
): SurfaceSample {
  const maxLocal = (chunk.samplesPerSide - 1) * chunk.spacing;
  const cx = Math.min(Math.max(localX, 0), maxLocal);
  const cz = Math.min(Math.max(localZ, 0), maxLocal);

  const gx = cx / chunk.spacing;
  const gz = cz / chunk.spacing;
  const maxCell = chunk.samplesPerSide - 2;

  const ix = Math.min(Math.floor(gx), maxCell);
  const iz = Math.min(Math.floor(gz), maxCell);
  const fx = gx - ix;
  const fz = gz - iz;

  const side = chunk.samplesPerSide;
  const i00 = iz * side + ix;
  const i10 = i00 + 1;
  const i01 = i00 + side;
  const i11 = i01 + 1;

  let w00: number;
  let w10: number;
  let w01: number;
  let w11: number;

  if (fx >= fz) {
    // Triângulo (v00, v10, v11)
    w00 = 1 - fx;
    w10 = fx - fz;
    w11 = fz;
    w01 = 0;
  } else {
    // Triângulo (v00, v11, v01)
    w00 = 1 - fz;
    w11 = fx;
    w01 = fz - fx;
    w10 = 0;
  }

  const h =
    chunk.heights[i00]! * w00 +
    chunk.heights[i10]! * w10 +
    chunk.heights[i01]! * w01 +
    chunk.heights[i11]! * w11;

  const n00 = i00 * 3;
  const n10 = i10 * 3;
  const n01 = i01 * 3;
  const n11 = i11 * 3;

  const nxRaw =
    chunk.normals[n00]! * w00 +
    chunk.normals[n10]! * w10 +
    chunk.normals[n01]! * w01 +
    chunk.normals[n11]! * w11;
  const nyRaw =
    chunk.normals[n00 + 1]! * w00 +
    chunk.normals[n10 + 1]! * w10 +
    chunk.normals[n01 + 1]! * w01 +
    chunk.normals[n11 + 1]! * w11;
  const nzRaw =
    chunk.normals[n00 + 2]! * w00 +
    chunk.normals[n10 + 2]! * w10 +
    chunk.normals[n01 + 2]! * w01 +
    chunk.normals[n11 + 2]! * w11;

  const invLen = 1 / Math.sqrt(nxRaw * nxRaw + nyRaw * nyRaw + nzRaw * nzRaw);

  const candidate = LAYER0_SCRATCH[0];
  candidate.height = h;
  candidate.normalX = nxRaw * invLen;
  candidate.normalY = nyRaw * invLen;
  candidate.normalZ = nzRaw * invLen;
  candidate.surface = SurfaceType.Grass;
  candidate.layer = 0;
  candidate.roadSegment = undefined;

  selectSurfaceLayer(LAYER0_SCRATCH, 1, yHint, out);
  out.biome.plains = 1;
  out.biome.mountain = 0;
  out.biome.desert = 0;

  return out;
}

export function querySurfaceLocal(
  provider: TerrainChunkProvider,
  chunkX: number,
  chunkZ: number,
  localX: number,
  localZ: number,
  out: SurfaceSample,
  yHint?: number,
): boolean {
  const chunk = provider.getChunk(chunkX | 0, chunkZ | 0);
  if (chunk === undefined) {
    return false;
  }
  sampleChunkSurfaceLocal(chunk, localX, localZ, out, yHint);
  return true;
}

export function querySurface(
  provider: TerrainChunkProvider,
  x: number,
  z: number,
  yHint?: number,
  out?: SurfaceSample,
): SurfaceSample | null {
  const chunkX = Math.floor(x / CHUNK_SIZE);
  const chunkZ = Math.floor(z / CHUNK_SIZE);
  const localX = x - chunkX * CHUNK_SIZE;
  const localZ = z - chunkZ * CHUNK_SIZE;

  const target = out ?? createSurfaceSample();
  if (!querySurfaceLocal(provider, chunkX, chunkZ, localX, localZ, target, yHint)) {
    return null;
  }
  return target;
}

export function sampleTriangleGeometricNormal(
  chunk: TerrainChunkData,
  localX: number,
  localZ: number,
  out: Vec3,
): Vec3 {
  const s = chunk.spacing;
  const maxLocal = (chunk.samplesPerSide - 1) * s;
  const cx = Math.min(Math.max(localX, 0), maxLocal);
  const cz = Math.min(Math.max(localZ, 0), maxLocal);

  const gx = cx / s;
  const gz = cz / s;
  const maxCell = chunk.samplesPerSide - 2;

  const ix = Math.min(Math.floor(gx), maxCell);
  const iz = Math.min(Math.floor(gz), maxCell);
  const fx = gx - ix;
  const fz = gz - iz;

  const side = chunk.samplesPerSide;
  const i00 = iz * side + ix;
  const i10 = i00 + 1;
  const i01 = i00 + side;
  const i11 = i01 + 1;

  const h00 = chunk.heights[i00]!;
  const h11 = chunk.heights[i11]!;

  let dhdx: number;
  let dhdz: number;

  if (fx >= fz) {
    const h10 = chunk.heights[i10]!;
    dhdx = (h10 - h00) / s;
    dhdz = (h11 - h10) / s;
  } else {
    const h01 = chunk.heights[i01]!;
    dhdx = (h11 - h01) / s;
    dhdz = (h01 - h00) / s;
  }

  const nx = -dhdx;
  const ny = 1;
  const nz = -dhdz;
  const invLen = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);

  out.x = nx * invLen;
  out.y = ny * invLen;
  out.z = nz * invLen;
  return out;
}