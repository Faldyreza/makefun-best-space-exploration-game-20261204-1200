// ARUNIKA — RNG ber-seed (mulberry32). Satu seed = satu sektor yang sama,
// jadi screenshot `?seed=1` selalu menampilkan tata surya yang sama dan
// playtest bisa diulang persis.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Bilangan bulat acak dalam [min, max] dari rng.
export function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// Nilai acak dalam [min, max) dari rng.
export function randRange(rng, min, max) {
  return min + rng() * (max - min);
}

// Satu elemen acak dari array.
export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

// Seed dari URL (?seed=...) atau acak tiap run.
export function seedFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('seed');
  if (raw !== null && /^-?\d+$/.test(raw)) return Number(raw) >>> 0;
  return (Math.random() * 0xffffffff) >>> 0;
}
