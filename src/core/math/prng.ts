import type { Seed } from './hash';

const INV_UINT32 = 1 / 4294967296; // 2^-32 (potência de 2 exata em IEEE 754)

function rotl32(x: number, k: number): number {
  return (x << k) | (x >>> (32 - k));
}

function splitMix32Next(state: number): number {
  let z = (state + 0x9e3779b9) | 0;
  z = Math.imul(z ^ (z >>> 16), 0x85ebca6b);
  z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
  return (z ^ (z >>> 16)) >>> 0;
}

export class DeterministicRng {
  private s0 = 0;
  private s1 = 0;
  private s2 = 0;
  private s3 = 0;

  constructor(seed: Seed) {
    this.reset(seed);
  }

  /** Reinicializa o estado interno sem alocar nova instância. */
  reset(seed: Seed): void {
    let sm = seed | 0;
    this.s0 = splitMix32Next(sm);
    sm = (sm + 0x9e3779b9) | 0;
    this.s1 = splitMix32Next(sm);
    sm = (sm + 0x9e3779b9) | 0;
    this.s2 = splitMix32Next(sm);
    sm = (sm + 0x9e3779b9) | 0;
    this.s3 = splitMix32Next(sm);

    // Garantia defensiva: estado todo zero é inválido no Xoshiro128**
    if ((this.s0 | this.s1 | this.s2 | this.s3) === 0) {
      this.s0 = 0x9e3779b9;
    }
  }

  /** Retorna inteiro uint32 em [0, 2^32 - 1]. */
  nextUint32(): number {
    const result = Math.imul(rotl32(Math.imul(this.s1, 5), 7), 9) >>> 0;
    const t = this.s1 << 9;

    this.s2 ^= this.s0;
    this.s3 ^= this.s1;
    this.s1 ^= this.s2;
    this.s0 ^= this.s3;
    this.s2 ^= t;
    this.s3 = rotl32(this.s3, 11);

    return result;
  }

  nextFloat(): number {
    return this.nextUint32() * INV_UINT32;
  }

  nextRange(min: number, max: number): number {
    return min + this.nextFloat() * (max - min);
  }

  nextInt(minInclusive: number, maxExclusive: number): number {
    const span = (maxExclusive - minInclusive) >>> 0;
    if (span <= 1) {
      return minInclusive | 0;
    }
    return (minInclusive + Math.floor(this.nextFloat() * span)) | 0;
  }
}