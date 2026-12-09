// Unbiased shuffle (Fisher–Yates). `sort(() => random() - 0.5)` is biased: in a 6-choice
// list it put the answer first ~28% of the time instead of ~17%.

export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1)) % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
