// Seeded randomness for LANTERNDEEP. Every vault, endless run and screenshot
// staging derives from an integer seed so a run can be replayed, shared and

// Hash any string or number into a 32-bit unsigned seed.
export function hashSeed(value) {
  const text = String(value ?? 'lanterndeep');
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return h >>> 0;
}

// Mulberry32 generator: tiny, fast, and stable across browsers.
export function createSeededRandom(seed) {
  let state = hashSeed(seed) || 0x9e3779b9;
  function nextFloat() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next: nextFloat,
    // Integer in [min, max] inclusive.
    int(min, max) {
      return min + Math.floor(nextFloat() * (max - min + 1));
    },
    // Float in [min, max).
    range(min, max) {
      return min + nextFloat() * (max - min);
    },
    chance(probability) {
      return nextFloat() < probability;
    },
    pick(list) {
      return list[Math.floor(nextFloat() * list.length)];
    },
    // In-place Fisher-Yates shuffle driven by this stream.
    shuffle(list) {
      for (let i = list.length - 1; i > 0; i -= 1) {
        const j = Math.floor(nextFloat() * (i + 1));
        const tmp = list[i];
        list[i] = list[j];
        list[j] = tmp;
      }
      return list;
    },
    // A fresh independent stream for one subsystem of the same vault.
    fork(label) {
      return createSeededRandom(`${seed}:${label}`);
    },
  };
}

// Short human seed code shown in the HUD, e.g.
export function seedCode(seed) {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let n = hashSeed(seed);
  let code = '';
  for (let i = 0; i < 5; i += 1) {
    code += alphabet[n % alphabet.length];
    n = Math.floor(n / alphabet.length) + i * 7919;
  }
  return `LD-${code}`;
}

// Parse a seed typed by the player; empty input means "surprise me".
export function parseSeedInput(text, fallback) {
  const clean = String(text ?? '').trim();
  if (!clean) return fallback;
  const numeric = Number(clean);
  if (Number.isFinite(numeric)) return Math.floor(Math.abs(numeric)) % 1000000000;
  return hashSeed(clean) % 1000000000;
}
