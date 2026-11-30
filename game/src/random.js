// EMBERVALE — seeded random numbers: a tiny mulberry32 generator plus helpers.
// The world, the weather and the staged screenshots all draw from seeded
// streams, so the same seed always grows the same vale.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rangeRandom(rng, min, max) {
  return min + rng() * (max - min);
}

export function intRandom(rng, min, max) {
  return Math.floor(rangeRandom(rng, min, max + 1));
}

export function pickRandom(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

// A deterministic shuffle (Fisher-Yates) over a copy of the list.
export function shuffleRandom(rng, list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}
