// ARUNIKA v2 — mining dan trade.
// Mining: kapal harus diam di dekat situs, tahan E selama 3 detik.
// Trade: di dekat stasiun induk, tekan E — semua resource ditukar jadi
// fuel (He-3, Es), perbaikan hull (Titanium), atau skor (Artefak).
import { CFG, TRADE } from './config.js';

export function makeCargo() {
  return { he3: 0, ti: 0, es: 0, art: 0 };
}

export function cargoTotal(cargo) {
  return cargo.he3 + cargo.ti + cargo.es + cargo.art;
}

export function resLabel(res) {
  return { he3: 'Helium-3', ti: 'Titanium', es: 'Air Es', art: 'Artefak' }[res] || res;
}

// Channel mining. Kembalikan 'done' | 'mining' | 'idle'.
export function mineStep(game, dt) {
  const ship = game.ship;
  const site = game.nearSite;
  if (!site || site.mined || site.res === null) return 'idle';
  const d = Math.hypot(ship.x - site.x, ship.y - site.y);
  const speed = Math.hypot(ship.vx, ship.vy);
  const inRange = d <= site.r + CFG.mineRange;
  const still = speed < 25;
  if (!inRange || !still || !game.input.mine) {
    // Gangguan (bergerak / keluar jangkauan / lepas E) membuat progress
    // MELURUH, bukan langsung nol — kapal tetap harus diam, tapi satu
    // sentakan gravitasi tidak menghapus 3 detik kerja.
    game.mine.progress = Math.max(0, game.mine.progress - dt * 1.5);
    return 'idle';
  }
  game.mine.progress += dt / CFG.mineTime;
  if (game.mine.progress >= 1) {
    game.mine.progress = 0;
    site.mined = true;
    const amt = site.amount;
    if (site.res === 'he3') game.cargo.he3 += amt;
    else if (site.res === 'ti') game.cargo.ti += amt;
    else if (site.res === 'es') game.cargo.es += amt;
    else if (site.res === 'art') game.cargo.art += amt;
    game.addLog(`${site.name}: ditambang ${amt}u ${resLabel(site.res)}`);
    game.audio.jingle();
    game.score += amt * 10;
    return 'done';
  }
  return 'mining';
}

// Tukar semua cargo di stasiun induk. Kembalikan ringkasan hasil trade.
export function tradeAll(game) {
  const c = game.cargo;
  const ship = game.ship;
  const gained = { fuel: 0, hull: 0, score: 0 };
  gained.fuel += c.he3 * TRADE.he3Fuel + c.es * TRADE.iceFuel;
  gained.hull += c.ti * TRADE.tiHull;
  gained.score += c.art * TRADE.artScore;
  const used = cargoTotal(c);
  if (used === 0) return null;
  ship.fuel = Math.min(CFG.fuelMax, ship.fuel + gained.fuel);
  ship.hull = Math.min(CFG.hullMax, ship.hull + gained.hull);
  game.score += gained.score;
  game.cargo = makeCargo();
  return gained;
}
