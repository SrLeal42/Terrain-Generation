import { hash1i, hash2i } from '@core/math';
import type { Seed } from '@core/math';
import { DEFAULT_TERRAIN_GEN_CONFIG } from './types';
import type { TerrainGenConfig } from './types';

const INV_SQRT2 = Math.SQRT1_2;
const GRAD_X = [1, -1, 0, 0, INV_SQRT2, -INV_SQRT2, INV_SQRT2, -INV_SQRT2] as const;
const GRAD_Z = [0, 0, 1, -1, INV_SQRT2, INV_SQRT2, -INV_SQRT2, -INV_SQRT2] as const;

const FNV_OFFSET_BASIS_32 = 0x811c9dc5;
const FNV_PRIME_32 = 0x01000193;
const HASH_SCRATCH_BUFFER = new ArrayBuffer(4);
const HASH_SCRATCH_VIEW = new DataView(HASH_SCRATCH_BUFFER);

function gradDot(seed: Seed, ix: number, iz: number, dx: number, dz: number): number {
  const g = hash2i(seed, ix, iz) & 7;
  return GRAD_X[g]! * dx + GRAD_Z[g]! * dz;
}

export function gradientNoise2D(seed: Seed, x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;

  // Quintic smoothstep (continuidade C2 para normais suaves)
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const v = fz * fz * fz * (fz * (fz * 6 - 15) + 10);

  const n00 = gradDot(seed, ix, iz, fx, fz);
  const n10 = gradDot(seed, ix + 1, iz, fx - 1, fz);
  const n01 = gradDot(seed, ix, iz + 1, fx, fz - 1);
  const n11 = gradDot(seed, ix + 1, iz + 1, fx - 1, fz - 1);

  const nx0 = n00 + u * (n10 - n00);
  const nx1 = n01 + u * (n11 - n01);
  return nx0 + v * (nx1 - nx0);
}

export function sampleBaseHeight(
  seed: Seed,
  worldX: number,
  worldZ: number,
  spacing: number,
  config: Readonly<TerrainGenConfig> = DEFAULT_TERRAIN_GEN_CONFIG,
): number {
  const minWavelength = spacing * 2;
  let wavelength = config.baseWavelength;
  let amplitude = config.amplitude;
  let sum = 0;

  for (let oct = 0; oct < config.octaves; oct++) {
    if (wavelength < minWavelength) {
      break;
    }
    const invWl = 1 / wavelength;
    const octSeed = hash1i(seed, oct);
    sum += gradientNoise2D(octSeed, worldX * invWl, worldZ * invWl) * amplitude;
    wavelength /= config.lacunarity;
    amplitude *= config.persistence;
  }

  return sum;
}

/** Hash determinístico (independente de endianness e -0.0) sobre Float32Array para golden tests. */
export function hashFloat32Array(data: Float32Array): number {
  let h = FNV_OFFSET_BASIS_32;
  for (let i = 0; i < data.length; i++) {
    const value = data[i]!;
    HASH_SCRATCH_VIEW.setFloat32(0, value === 0 ? 0 : value, true);
    const bits = HASH_SCRATCH_VIEW.getUint32(0, true);
    h = Math.imul(h ^ (bits & 0xff), FNV_PRIME_32);
    h = Math.imul(h ^ ((bits >>> 8) & 0xff), FNV_PRIME_32);
    h = Math.imul(h ^ ((bits >>> 16) & 0xff), FNV_PRIME_32);
    h = Math.imul(h ^ ((bits >>> 24) & 0xff), FNV_PRIME_32);
  }
  return h >>> 0;
}