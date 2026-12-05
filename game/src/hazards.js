// ARUNIKA v2 — bahaya: badai matahari + bayangan planet.
// Siklus: idle -> warning (10 dtk, banner + alarm) -> radiasi (12 dtk,
// hull -1,2/dtk di luar bayangan) -> idle. Bayangan = dekat planet mana
// pun (1,6x jari-jari) atau dekat stasiun induk. ?stormAt= mengatur badai
// pertama (playtest); ?shot=play memaksa badai aktif untuk screenshot.
import { CFG } from './config.js';

export function makeStorm(firstAt) {
  return {
    nextAt: firstAt ?? CFG.stormFirst,
    phase: 'idle',      // idle | warn | active
    phaseT: 0,
    count: 0,
  };
}

// Paksa badai aktif sekarang (staging screenshot / tes).
export function forceStorm(storm) {
  storm.phase = 'active';
  storm.phaseT = 0;
  storm.count++;
}

export function updateStorm(storm, t, dt, onEvent) {
  if (storm.phase === 'idle') {
    if (t >= storm.nextAt) {
      storm.phase = 'warn';
      storm.phaseT = 0;
      if (onEvent) onEvent('warn');
    }
  } else if (storm.phase === 'warn') {
    storm.phaseT += dt;
    if (storm.phaseT >= CFG.stormWarn) {
      storm.phase = 'active';
      storm.phaseT = 0;
      if (onEvent) onEvent('active');
    }
  } else if (storm.phase === 'active') {
    storm.phaseT += dt;
    if (storm.phaseT >= CFG.stormLen) {
      storm.phase = 'idle';
      storm.phaseT = 0;
      storm.nextAt = t + CFG.stormGap;
      if (onEvent) onEvent('over');
    }
  }
}

// Apakah kapal terlindung dari radiasi (bayangan planet / stasiun)?
export function isShadowed(ship, sector) {
  const home = sector.home;
  if (Math.hypot(ship.x - home.x, ship.y - home.y) < home.r + 320) return true;
  for (const s of sector.sites) {
    if (s.kind === 'anomali') continue;
    if (Math.hypot(ship.x - s.x, ship.y - s.y) < s.r * 1.6) return true;
  }
  return false;
}
