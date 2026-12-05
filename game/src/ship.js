// ARUNIKA v2 — fisika kapal survei KSV Arunika.
// Thrust memberi akselerasi (kapal meluncur karena inersia), rem melawan
// kecepatan, gravitasi planet membelokkan lintasan (slingshot hemat fuel).
import { CFG } from './config.js';
import { asteroidPos } from './universe.js';

export function makeShip(home) {
  return {
    x: home.x + 260, y: home.y + 120, vx: 0, vy: 0,
    angle: -Math.PI / 4, fuel: CFG.fuelMax, hull: CFG.hullMax,
    thrusting: false,
  };
}

// Satu langkah fisika. input: {tx, ty} arah thrust ternormalisasi (0 bila
// tidak ada), brake boolean. Kembalikan kejadian: tabrakan dsb.
export function stepShip(ship, input, sector, dt, t, events) {
  const { star, home, sites, asteroids } = sector;
  ship.thrusting = false;
  if (ship.fuel > 0 && (input.tx !== 0 || input.ty !== 0)) {
    const len = Math.hypot(input.tx, input.ty) || 1;
    ship.vx += (input.tx / len) * CFG.thrust * dt;
    ship.vy += (input.ty / len) * CFG.thrust * dt;
    ship.fuel = Math.max(0, ship.fuel - CFG.thrustDrain * dt);
    ship.thrusting = true;
  }
  if (input.brake) {
    const sp = Math.hypot(ship.vx, ship.vy);
    if (sp > 1) {
      const k = Math.max(0, 1 - (CFG.brake * dt) / sp);
      ship.vx *= k;
      ship.vy *= k;
    }
  }
  // Gravitasi planet: tarikan LEMBUT dalam radius pengaruh 6x jari-jari
  // (slingshot hemat fuel). Sengaja kecil supaya kapal bisa hover untuk
  // mining di dekat permukaan tanpa tersedot dan menabrak planet.
  for (const s of sites) {
    if (s.kind === 'anomali' || s.kind === 'derelict') continue;
    const dx = s.x - ship.x;
    const dy = s.y - ship.y;
    const d = Math.hypot(dx, dy);
    const inf = s.r * 6;
    if (d > s.r + 10 && d < inf) {
      const pull = 2400000 / (d * d);
      ship.vx += (dx / d) * pull * dt;
      ship.vy += (dy / d) * pull * dt;
    }
  }
  // Batas lunak kecepatan.
  const sp = Math.hypot(ship.vx, ship.vy);
  if (sp > CFG.maxSpeed) {
    ship.vx = (ship.vx / sp) * CFG.maxSpeed;
    ship.vy = (ship.vy / sp) * CFG.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // Dinding sektor: pantul lembut.
  const m = 200;
  if (ship.x < m) { ship.x = m; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > CFG.world - m) { ship.x = CFG.world - m; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < m) { ship.y = m; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > CFG.world - m) { ship.y = CFG.world - m; ship.vy = -Math.abs(ship.vy) * 0.5; }
  // Arah hidung mengikuti kecepatan (visual).
  if (sp > 20) ship.angle = Math.atan2(ship.vy, ship.vx);

  // Panas bintang: terlalu dekat = hull terbakar.
  const ds = Math.hypot(ship.x - star.x, ship.y - star.y);
  if (ds < star.heatR) {
    ship.hull = Math.max(0, ship.hull - 6 * dt);
    if (events) events.push({ type: 'heat', t });
  }
  // Tabrakan planet: pantul + kerusakan bila cepat.
  for (const s of [...sites, home]) {
    const dx = ship.x - s.x;
    const dy = ship.y - s.y;
    const d = Math.hypot(dx, dy);
    const min = s.r + CFG.shipRadius;
    if (d < min && d > 0.01) {
      const nx = dx / d;
      const ny = dy / d;
      const vn = ship.vx * nx + ship.vy * ny;
      if (vn < 0) {
        ship.vx -= 1.6 * vn * nx;
        ship.vy -= 1.6 * vn * ny;
        const impact = -vn;
        if (impact > 60) {
          ship.hull = Math.max(0, ship.hull - (impact - 60) * 0.08);
          if (events) events.push({ type: 'bump', t, site: s.name || 'Stasiun' });
        }
      }
      ship.x = s.x + nx * min;
      ship.y = s.y + ny * min;
    }
  }
  // Tabrakan asteroid.
  for (const a of asteroids) {
    const p = asteroidPos(a, star, t);
    const d = Math.hypot(ship.x - p.x, ship.y - p.y);
    if (d < a.r + CFG.shipRadius) {
      ship.hull = Math.max(0, ship.hull - 9);
      ship.vx += (ship.x - p.x) / (d || 1) * 120;
      ship.vy += (ship.y - p.y) / (d || 1) * 120;
      if (events) events.push({ type: 'asteroid', t });
      break;
    }
  }
  // Fuel habis di antariksa dalam: hull perlahan rusak (misi memburuk).
  if (ship.fuel <= 0) {
    const dh = Math.hypot(ship.x - home.x, ship.y - home.y);
    if (dh > CFG.tradeRange) {
      ship.hull = Math.max(0, ship.hull - CFG.fuelOutDps * dt);
    }
  }
}
