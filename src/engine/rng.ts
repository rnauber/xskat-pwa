// Faithful port of XSkat's 32-bit PRNG (XSkat.java:3219-3235).
// All arithmetic must stay in signed 32-bit integer space.

export function setSeed(seed: Int32Array | number[], index: number, value: number): void {
  seed[index] = ((value << 1) !== 0 ? value : -1) | 0;
}

/** Returns a value in [0, 2^k - 1] for mask m = 2^k - 1. */
export function rndVal(seed: Int32Array | number[], index: number, m: number): number {
  let h = seed[index] | 0;
  for (let i = 0; i < 7; i++) {
    const shifted = (h << 16) | ((((h << 1) ^ (h << 4)) >> 16) & 0xffff);
    h = shifted | 0;
  }
  seed[index] = h;
  return h & m;
}

export function rnd(seed: Int32Array | number[], m: number): number {
  return rndVal(seed, 1, m);
}
