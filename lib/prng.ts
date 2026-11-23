/** Mulberry32. Same seed, same poster. */

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function jobCode(seed: number): string {
  const mixed = Math.imul(seed >>> 0, 0x45d9f3b) >>> 0;
  const hex = mixed.toString(16).toUpperCase().padStart(8, "0");
  return `RB-${hex.slice(0, 4)}`;
}
