export type Seed = number;

export interface WorldSeeds {
  terrain: Seed;
  roads: Seed;
  cities: Seed;
  vegetation: Seed;
  traffic: Seed;
}

const FNV_OFFSET_BASIS_32 = 0x811c9dc5;
const FNV_PRIME_32 = 0x01000193;
const UINT32_MAX = 0xffffffff;
const BASE36_PATTERN = /^[0-9a-z]+$/;

const SUBSYSTEM_TAGS = {
  terrain: 0x54455252,    // 'TERR'
  roads: 0x524f4144,      // 'ROAD'
  cities: 0x43495459,     // 'CITY'
  vegetation: 0x56454745, // 'VEGE'
  traffic: 0x54524146,    // 'TRAF'
} as const;

function fnv1aUpdateByte(hash: number, byte: number): number {
  return Math.imul(hash ^ (byte & 0xff), FNV_PRIME_32);
}

export function mix32(value: number): number {
  let h = value | 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** FNV-1a 32 bits sobre bytes UTF-8 (zero alocações, idêntico em qualquer engine JS). */
export function fnv1a32(input: string): Seed {
  let h = FNV_OFFSET_BASIS_32;

  for (let i = 0; i < input.length; i++) {
    let code = input.charCodeAt(i);

    if (code < 0x80) {
      h = fnv1aUpdateByte(h, code);
    } else if (code < 0x800) {
      h = fnv1aUpdateByte(h, 0xc0 | (code >> 6));
      h = fnv1aUpdateByte(h, 0x80 | (code & 0x3f));
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < input.length) {
      const low = input.charCodeAt(i + 1);
      if (low >= 0xdc00 && low <= 0xdfff) {
        code = 0x10000 + (((code - 0xd800) << 10) | (low - 0xdc00));
        i++;
        h = fnv1aUpdateByte(h, 0xf0 | (code >> 18));
        h = fnv1aUpdateByte(h, 0x80 | ((code >> 12) & 0x3f));
        h = fnv1aUpdateByte(h, 0x80 | ((code >> 6) & 0x3f));
        h = fnv1aUpdateByte(h, 0x80 | (code & 0x3f));
      } else {
        // Surrogate isolado -> U+FFFD (EF BF BD)
        h = fnv1aUpdateByte(h, 0xef);
        h = fnv1aUpdateByte(h, 0xbf);
        h = fnv1aUpdateByte(h, 0xbd);
      }
    } else if (code >= 0xd800 && code <= 0xdfff) {
      h = fnv1aUpdateByte(h, 0xef);
      h = fnv1aUpdateByte(h, 0xbf);
      h = fnv1aUpdateByte(h, 0xbd);
    } else {
      h = fnv1aUpdateByte(h, 0xe0 | (code >> 12));
      h = fnv1aUpdateByte(h, 0x80 | ((code >> 6) & 0x3f));
      h = fnv1aUpdateByte(h, 0x80 | (code & 0x3f));
    }
  }

  return h >>> 0;
}

export function hash1i(seed: Seed, a: number): number {
  let h = (seed | 0) ^ 0x9e3779b9;
  h = Math.imul(h ^ (a | 0), 0x85ebca6b);
  return mix32(h);
}

export function hash2i(seed: Seed, x: number, z: number): number {
  let h = (seed | 0) ^ 0x9e3779b9;
  h = Math.imul(h ^ (x | 0), 0x85ebca6b);
  h = Math.imul(h ^ (z | 0), 0xc2b2ae35);
  return mix32(h);
}

export function hash3i(seed: Seed, x: number, y: number, z: number): number {
  let h = (seed | 0) ^ 0x9e3779b9;
  h = Math.imul(h ^ (x | 0), 0x85ebca6b);
  h = Math.imul(h ^ (y | 0), 0xc2b2ae35);
  h = Math.imul(h ^ (z | 0), 0x27d4eb2f);
  return mix32(h);
}

export function hashRegion(subsystemSeed: Seed, regionX: number, regionZ: number): Seed {
  return hash2i(subsystemSeed, regionX | 0, regionZ | 0);
}

export function deriveWorldSeeds(masterSeed: Seed): WorldSeeds {
  const s = masterSeed >>> 0;
  return {
    terrain: hash1i(s, SUBSYSTEM_TAGS.terrain),
    roads: hash1i(s, SUBSYSTEM_TAGS.roads),
    cities: hash1i(s, SUBSYSTEM_TAGS.cities),
    vegetation: hash1i(s, SUBSYSTEM_TAGS.vegetation),
    traffic: hash1i(s, SUBSYSTEM_TAGS.traffic),
  };
}

export function encodeSeedBase36(seed: Seed): string {
  return (seed >>> 0).toString(36);
}

export function decodeSeedBase36(raw: string): Seed | null {
  const normalized = raw.trim().toLowerCase();
  if (normalized.length === 0 || !BASE36_PATTERN.test(normalized)) {
    return null;
  }
  const parsed = Number.parseInt(normalized, 36);
  if (!Number.isSafeInteger(parsed) || parsed < 0 || parsed > UINT32_MAX) {
    return null;
  }
  return parsed >>> 0;
}

export function seedFromText(text: string): Seed {
  return fnv1a32(text);
}