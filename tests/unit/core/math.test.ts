import { describe, expect, it } from 'vitest';
import {
  computeMathSelfTestDigest,
  decodeSeedBase36,
  deriveWorldSeeds,
  DeterministicRng,
  encodeSeedBase36,
  fnv1a32,
  hash2i,
  hashRegion,
} from '../../../src/core/math/index';

describe('core/math', () => {
  it('calcula vetores padrão do FNV-1a 32 bits', () => {
    expect(fnv1a32('')).toBe(0x811c9dc5);
    expect(fnv1a32('a')).toBe(0xe40c292c);
    expect(fnv1a32('foobar')).toBe(0xbf9cf968);
  });

  it('codifica e decodifica seeds uint32 em base36', () => {
    const cases = [0, 1, 42, 0x7fffffff, 0x80000000, 0xffffffff];
    for (const seed of cases) {
      const encoded = encodeSeedBase36(seed);
      expect(decodeSeedBase36(encoded)).toBe(seed >>> 0);
    }
    expect(decodeSeedBase36('')).toBeNull();
    expect(decodeSeedBase36('not-valid!')).toBeNull();
    expect(decodeSeedBase36('zzzzzzzz')).toBeNull(); // > uint32 max
  });

  it('gera hashes determinísticos com coordenadas negativas', () => {
    const seed = fnv1a32('world-01');
    const a = hashRegion(seed, -12, -34);
    const b = hash2i(seed, -12, -34);
    const c = hashRegion(seed, 12, 34);
    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });

  it('deriva seeds independentes por subsistema', () => {
    const seeds = deriveWorldSeeds(123456);
    const unique = new Set(Object.values(seeds));
    expect(unique.size).toBe(5);
  });

  it('reproduz sequência idêntica no DeterministicRng após reset', () => {
    const rng = new DeterministicRng(987654321);
    const first = Array.from({ length: 16 }, () => rng.nextUint32());
    rng.reset(987654321);
    const second = Array.from({ length: 16 }, () => rng.nextUint32());
    expect(second).toEqual(first);
  });

  it('produz digest estável', () => {
    expect(computeMathSelfTestDigest()).toBe(computeMathSelfTestDigest());
  });
});