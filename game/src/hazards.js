// ARUNIKA — bahaya sektor: badai matahari berkala (peringatan 10 detik,
// lalu radiasi merusak hull di luar bayangan planet) dan sabuk asteroid
// yang terus mengorbit bintang pusat.
import { CONFIG } from './config.js';

export function createHazards() {
  return {
    nextStormAt: CONFIG.stormFirstAtSeconds,
    stormWarnAt: null,
    stormUntil: null,
    stormActive: false,
  };
}

// Majukan jam bahaya. Mengembalikan event yang terjadi di langkah ini:
// 'stormWarn' (peringatan 10 detik), 'stormStart', 'stormEnd'.
export function stepHazards(hazards, universe, elapsed, dt) {
  const events = [];
  if (!hazards.stormActive && hazards.stormWarnAt === null && elapsed >= hazards.nextStormAt - CONFIG.stormWarnSeconds) {
    hazards.stormWarnAt = elapsed;
    events.push({ type: 'stormWarn', seconds: CONFIG.stormWarnSeconds });
  }
  if (!hazards.stormActive && hazards.stormWarnAt !== null && elapsed >= hazards.nextStormAt) {
    hazards.stormActive = true;
    hazards.stormUntil = elapsed + CONFIG.stormDurationSeconds;
    events.push({ type: 'stormStart', seconds: CONFIG.stormDurationSeconds });
  }
  if (hazards.stormActive && elapsed >= hazards.stormUntil) {
    hazards.stormActive = false;
    hazards.stormWarnAt = null;
    hazards.nextStormAt = elapsed + CONFIG.stormEverySeconds;
    events.push({ type: 'stormEnd' });
  }

  // Asteroid mengorbit bintang pusat.
  for (const rock of universe.asteroids) {
    rock.angle += rock.speed * dt;
    rock.rot += rock.spin * dt;
  }
  return events;
}

// Kerusakan radiasi badai di langkah ini (0 bila aman). Aman = berada dalam
// bayangan sebuah planet/bulan (radius stormShadowRadius dari pusatnya).
export function stormDamagePerSecond(hazards, ship, universe) {
  if (!hazards.stormActive) return 0;
  for (const site of universe.sites) {
    if (site.kind === 'station' || site.kind === 'derelict') continue;
    const d = Math.hypot(ship.x - site.x, ship.y - site.y);
    if (d < CONFIG.stormShadowRadius) return 0;
  }
  return CONFIG.stormHullDrain;
}

// Apakah kapal sedang berada dalam bayangan planet (untuk indikator HUD)?
export function inPlanetShadow(ship, universe) {
  for (const site of universe.sites) {
    if (site.kind === 'station' || site.kind === 'derelict') continue;
    if (Math.hypot(ship.x - site.x, ship.y - site.y) < CONFIG.stormShadowRadius) return site;
  }
  return null;
}
