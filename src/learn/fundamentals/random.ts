/** Small stable PRNG. Its integer arithmetic is deliberately explicit so a seed replays exactly. */
export class SeededRandom {
  private state: number;
  constructor(seed: number) { this.state = (seed >>> 0) || 0x9e3779b9; }
  next(): number {
    let x = this.state;
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
    this.state = x >>> 0;
    return this.state / 0x1_0000_0000;
  }
  int(maxExclusive: number): number { return Math.floor(this.next() * Math.max(1, maxExclusive)); }
  pick<T>(values: readonly T[]): T { if (!values.length) throw new Error("Cannot choose from an empty list"); return values[this.int(values.length)]; }
  shuffle<T>(values: readonly T[]): T[] {
    const out = [...values];
    for (let i = out.length - 1; i > 0; i--) { const j = this.int(i + 1); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  }
}

export function nextSeed(seed: number): number {
  return (Math.imul(seed >>> 0, 1664525) + 1013904223) >>> 0;
}

