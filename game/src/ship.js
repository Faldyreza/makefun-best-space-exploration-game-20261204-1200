// ARUNIKA — fisika kapal KSV Arunika: thrust memberi akselerasi, kapal
// meluncur dengan inersia (drift), gravitasi planet membelokkan lintasan
// (slingshot), tabrakan mengurangi hull. Fuel hanya terbakar saat thrust.
import { CONFIG } from './config.js';

export function createShip(home) {
  return {
    x: home.x + 140,
    y: home.y + 60,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 4, // menghadap keluar dari stasiun
    fuel: CONFIG.fuelStart,
    hull: CONFIG.hullStart,
    thrusting: false,
    braking: false,
    invulnUntil: 0,
    mining: null, // { site, progress } saat menambang
    docked: false,
  };
}

// Satu langkah fisika (dt dalam detik). Mengembalikan event fisika yang
// terjadi di langkah ini (tabrakan asteroid / panas bintang / fuel habis).
export function stepShip(ship, input, universe, dt, now) {
  const events = [];
  ship.thrusting = false;
  ship.braking = false;

  // Mining menahan kapal diam: tidak bisa thrust sambil menambang.
  const mining = ship.mining !== null;

  if (!mining) {
    let ax = 0;
    let ay = 0;
    if (input.up) { ay -= 1; ship.thrusting = true; }
    if (input.down) { ay += 1; ship.thrusting = true; }
    if (input.left) { ax -= 1; ship.thrusting = true; }
    if (input.right) { ax += 1; ship.thrusting = true; }
    const len = Math.hypot(ax, ay);
    if (len > 0) {
      ax = (ax / len) * CONFIG.thrustAccel;
      ay = (ay / len) * CONFIG.thrustAccel;
      ship.angle = Math.atan2(ay, ax);
      if (ship.fuel > 0) {
        ship.vx += ax * dt;
        ship.vy += ay * dt;
        ship.fuel = Math.max(0, ship.fuel - CONFIG.fuelBurnPerSecond * dt);
      }
    }
    if (input.brake) {
      ship.braking = true;
      const damp = Math.exp(-CONFIG.brakeDamping * dt);
      ship.vx *= damp;
      ship.vy *= damp;
    }
  }

  // Gravitasi tiap planet/bulan: tarik kapal, makin kuat makin dekat.
  for (const site of universe.sites) {
    if (site.kind === 'station' || site.kind === 'derelict') continue;
    const dx = site.x - ship.x;
    const dy = site.y - ship.y;
    const r2 = dx * dx + dy * dy;
    const r = Math.sqrt(r2) || 1;
    if (r < site.radius + 26) continue; // sudah mendarat/orbit: jangan tarik ke dalam
    let pull = CONFIG.gravityStrength / Math.max(r2, 9000);
    pull = Math.min(pull, CONFIG.gravityMaxPull);
    ship.vx += (dx / r) * pull * dt;
    ship.vy += (dy / r) * pull * dt;
  }

  // Redaman pasif yang sangat ringan: drift terasa, tapi kapal tidak
  // meluncur selamanya.
  const damp = Math.exp(-CONFIG.driftDamping * dt);
  ship.vx *= damp;
  ship.vy *= damp;

  // Batasi kecepatan maksimum.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.maxSpeed) {
    ship.vx = (ship.vx / speed) * CONFIG.maxSpeed;
    ship.vy = (ship.vy / speed) * CONFIG.maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Batas sektor: pantul lembut di tepi peta.
  const half = CONFIG.worldSize / 2;
  if (ship.x < -half) { ship.x = -half; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > half) { ship.x = half; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < -half) { ship.y = -half; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > half) { ship.y = half; ship.vy = -Math.abs(ship.vy) * 0.5; }

  // Panas bintang: terlalu dekat = hull terbakar.
  const starDist = Math.hypot(ship.x - universe.star.x, ship.y - universe.star.y);
  if (starDist < CONFIG.starDangerRadius) {
    ship.hull = Math.max(0, ship.hull - CONFIG.starHeatHullDrain * dt);
    events.push({ type: 'starHeat' });
  }

  // Tabrakan asteroid: hanya bila tidak sedang invulnerable.
  if (now >= ship.invulnUntil) {
    for (const rock of universe.asteroids) {
      const rx = universe.star.x + Math.cos(rock.angle) * rock.dist;
      const ry = universe.star.y + Math.sin(rock.angle) * rock.dist;
      const dx = ship.x - rx;
      const dy = ship.y - ry;
      const rr = rock.radius + CONFIG.shipRadius;
      if (dx * dx + dy * dy < rr * rr) {
        ship.hull = Math.max(0, ship.hull - CONFIG.asteroidDamage);
        ship.invulnUntil = now + CONFIG.asteroidInvulnSeconds;
        // Pantul menjauh dari batu.
        const d = Math.hypot(dx, dy) || 1;
        ship.vx = (dx / d) * 260;
        ship.vy = (dy / d) * 260;
        events.push({ type: 'asteroidHit', damage: CONFIG.asteroidDamage });
        break;
      }
    }
  }

  // Fuel habis di antariksa dalam: hull perlahan rusak (darurat).
  if (ship.fuel <= 0) {
    const nearSite = universe.allSites().some(
      (s) => Math.hypot(ship.x - s.x, ship.y - s.y) < s.radius + 200,
    );
    if (!nearSite) {
      ship.hull = Math.max(0, ship.hull - CONFIG.fuelEmptyHullDrain * dt);
      events.push({ type: 'fuelEmpty' });
    }
  }

  return events;
}

// Apakah kapal cukup dekat dengan sebuah situs untuk berinteraksi?
export function nearestSiteInRange(ship, universe, range) {
  let best = null;
  let bestDist = Infinity;
  for (const site of universe.allSites()) {
    if (site.hidden && !site.revealed) continue;
    const d = Math.hypot(ship.x - site.x, ship.y - site.y) - site.radius;
    if (d < range && d < bestDist) {
      best = site;
      bestDist = d;
    }
  }
  return best;
}
