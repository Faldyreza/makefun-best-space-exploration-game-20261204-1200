// ARUNIKA v2 — generasi sektor bintang prosedural.
// Satu seed -> satu tata surya: 8 situs berlabel, 1 bintang pusat, sabuk
// asteroid, nebula latar, dan 1 raksasa gas jauh sebagai landmark visual.
import { CFG, SITE_NAMES } from './config.js';
import { makeRng } from './random.js';

// Tipe planet: warna permukaan, resource utama, jumlah resource.
const PLANET_TYPES = [
  { kind: 'gurun',  res: 'ti',  color: '#c98a4b', glow: '#e8b06a' },
  { kind: 'es',     res: 'es',  color: '#9fd4e8', glow: '#cfeefc' },
  { kind: 'lava',   res: 'ti',  color: '#d84a2a', glow: '#ff7a3c' },
  { kind: 'gas',    res: 'he3', color: '#d8b25e', glow: '#f0d48a' },
  { kind: 'samudra', res: 'es', color: '#3f7fd0', glow: '#6fb2ff' },
  { kind: 'batuan', res: 'ti',  color: '#8d8578', glow: '#b3aa9c' },
];

export function generateSector(seedStr) {
  const rng = makeRng(seedStr || 'arunika-1');
  const W = CFG.world;
  const star = { x: W / 2, y: W / 2, r: 520, heatR: 980 };
  const home = { x: 1500, y: 1500, r: 90 };

  // 8 situs: 6 planet + 1 stasiun derelict + 1 anomali.
  const sites = [];
  const placed = [{ x: home.x, y: home.y, r: 600 }, { x: star.x, y: star.y, r: 1500 }];
  const farEnough = (x, y, clearance) =>
    placed.every((p) => Math.hypot(p.x - x, p.y - y) > p.r + clearance);
  for (let i = 0; i < CFG.sites; i++) {
    let x = 0;
    let y = 0;
    let tries = 0;
    do {
      const ang = rng.range(0, Math.PI * 2);
      const dist = rng.range(1900, 5200);
      x = home.x + Math.cos(ang) * dist;
      y = home.y + Math.sin(ang) * dist;
      x = Math.max(900, Math.min(W - 900, x));
      y = Math.max(900, Math.min(W - 900, y));
      tries++;
    } while (!farEnough(x, y, 700) && tries < 80);
    placed.push({ x, y, r: 500 });
    if (i < 6) {
      const t = PLANET_TYPES[i % PLANET_TYPES.length];
      sites.push({
        id: i, name: SITE_NAMES[i], kind: t.kind, x, y,
        r: Math.round(rng.range(150, 280)), res: t.res,
        amount: rng.int(28, 64), color: t.color, glow: t.glow,
        ring: t.kind === 'gas' || rng.next() < 0.25,
        mapped: false, mined: false,
      });
    } else if (i === 6) {
      sites.push({
        id: i, name: SITE_NAMES[i], kind: 'derelict', x, y, r: 110,
        res: 'art', amount: 2, color: '#7d8a99', glow: '#aeb9c6',
        ring: false, mapped: false, mined: false,
      });
    } else {
      sites.push({
        id: i, name: SITE_NAMES[i], kind: 'anomali', x, y, r: 90,
        res: 'art', amount: 1, color: '#b46ae0', glow: '#d9a0ff',
        ring: false, mapped: false, mined: false,
      });
    }
  }

  // Sabuk asteroid mengorbit bintang (42 batu, orbit lambat).
  const asteroids = [];
  for (let i = 0; i < CFG.asteroidCount; i++) {
    const ang = rng.range(0, Math.PI * 2);
    const orbit = rng.range(2600, 3400);
    asteroids.push({
      ang, orbit, r: rng.range(14, 42),
      speed: rng.range(0.008, 0.02) * (rng.next() < 0.5 ? 1 : -1),
      spin: rng.range(-0.6, 0.6), rot: rng.range(0, Math.PI * 2),
    });
  }

  // Awan nebula latar (posisi dunia tetap, digambar dengan parallax).
  const nebulas = [];
  const nebColors = ['124,58,237', '13,148,136', '219,39,119', '234,88,12', '37,99,235', '168,85,247'];
  for (let i = 0; i < 6; i++) {
    nebulas.push({
      x: rng.range(800, W - 800), y: rng.range(800, W - 800),
      r: rng.range(900, 1600), color: nebColors[i % nebColors.length],
    });
  }

  // Raksasa gas jauh di sudut sektor — landmark visual latar.
  const backdrop = { x: 9800, y: 2200, r: 620, color: '#c98a5e', band: '#e8c48a' };

  return { star, home, sites, asteroids, nebulas, backdrop };
}

// Posisi asteroid pada waktu t (detik misi).
export function asteroidPos(a, star, t) {
  const ang = a.ang + a.speed * t;
  return { x: star.x + Math.cos(ang) * a.orbit, y: star.y + Math.sin(ang) * a.orbit };
}
