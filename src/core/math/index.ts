export {
  decodeSeedBase36,
  deriveWorldSeeds,
  encodeSeedBase36,
  fnv1a32,
  hash1i,
  hash2i,
  hash3i,
  hashRegion,
  mix32,
  seedFromText,
} from './hash';
export type { Seed, WorldSeeds } from './hash';
export { DeterministicRng } from './prng';

import { deriveWorldSeeds, encodeSeedBase36, fnv1a32, hash2i, hash3i, mix32 } from './hash';
import { DeterministicRng } from './prng';

/**
 * Gera um digest determinístico cobrindo FNV-1a (ASCII + UTF-8/emoji),
 * hash com coordenadas negativas, derivação de subsistemas, base36 e PRNG.
 * Usado para garantir paridade bit-a-bit entre Node, Chromium e Firefox.
 */
export function computeMathSelfTestDigest(): string {
  const master = fnv1a32('terrain-generation-🚀-çãé');
  const seeds = deriveWorldSeeds(master);
  const rng = new DeterministicRng(seeds.terrain);

  let acc = master;
  acc = mix32(acc ^ seeds.roads ^ seeds.cities ^ seeds.vegetation ^ seeds.traffic);
  acc = mix32(acc ^ hash2i(seeds.roads, -1024, 512));
  acc = mix32(acc ^ hash3i(seeds.terrain, -7, 0, -99999));

  for (let i = 0; i < 1024; i++) {
    acc = mix32(acc ^ rng.nextUint32());
  }

  const b36 = encodeSeedBase36(acc);
  return `${acc.toString(16).padStart(8, '0')}:${b36}`;
}