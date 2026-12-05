// ARUNIKA v2 — pulse scan + peta.
// Scan menyingkap situs dalam radius: jenis, jarak, dan perkiraan resource.
// Deep scan (Shift+Q) jangkauannya lebih jauh tapi lebih boros fuel.
// Situs yang belum ter-scan tetap tersembunyi di peta — kompas hanya memberi
// arah samar ke sinyal terdekat, supaya eksplorasi tetap jadi keputusan.
import { CFG } from './config.js';

export function makeScan() {
  return { pulse: null, deepPulse: null };
}

// Jalankan scan. Kembalikan daftar situs yang baru tersingkap.
export function doScan(game, deep) {
  const ship = game.ship;
  const cost = deep ? CFG.deepScanCost : CFG.scanCost;
  if (ship.fuel < cost) return { ok: false, reason: 'fuel' };
  ship.fuel = Math.max(0, ship.fuel - cost);
  const radius = deep ? CFG.deepScanRadius : CFG.scanRadius;
  const found = [];
  for (const s of game.sector.sites) {
    if (s.known) continue;
    const d = Math.hypot(s.x - ship.x, s.y - ship.y);
    if (d <= radius) {
      s.known = true;
      s.knownDist = Math.round(d);
      found.push(s);
    }
  }
  const pulse = { x: ship.x, y: ship.y, r: 30, maxR: radius, a: 1 };
  if (deep) game.scan.deepPulse = pulse;
  else game.scan.pulse = pulse;
  game.audio.blip(deep);
  return { ok: true, found, deep };
}

export function updateScan(game, dt) {
  for (const key of ['pulse', 'deepPulse']) {
    const p = game.scan[key];
    if (!p) continue;
    p.r += 900 * dt;
    p.a = Math.max(0, 1 - p.r / p.maxR);
    if (p.r >= p.maxR) game.scan[key] = null;
  }
}

// Situs terdekat yang sudah dikenal tapi belum dipetakan.
export function nearestKnownUnmapped(game) {
  const ship = game.ship;
  let best = null;
  let bestD = Infinity;
  for (const s of game.sector.sites) {
    if (!s.known || s.mapped) continue;
    const d = Math.hypot(s.x - ship.x, s.y - ship.y);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best ? { site: best, dist: bestD } : null;
}

// Arah samar ke situs terdekat yang BELUM dikenal (kompas "???").
export function nearestUnknownBearing(game) {
  const ship = game.ship;
  let best = null;
  let bestD = Infinity;
  for (const s of game.sector.sites) {
    if (s.known) continue;
    const d = Math.hypot(s.x - ship.x, s.y - ship.y);
    if (d < bestD) { bestD = d; best = s; }
  }
  if (!best) return null;
  return { angle: Math.atan2(best.y - ship.y, best.x - ship.x), dist: bestD };
}
