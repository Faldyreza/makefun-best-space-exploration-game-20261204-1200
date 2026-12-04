// ARUNIKA — sumber daya: menambang deposit di situs, lalu menukar resource
// di stasiun induk menjadi fuel atau perbaikan hull. Artefak Alien tidak
// ditukar: langsung menambah skor (temuan langka).
import { CONFIG } from './config.js';

export function createCargo() {
  return { helium3: 0, titanium: 0, ice: 0, artifact: 0 };
}

export function totalCargo(cargo) {
  return cargo.helium3 + cargo.titanium + cargo.ice + cargo.artifact;
}

// Mulai menambang situs. Kapal harus diam (ship.mining dipegang main.js).
// Mengembalikan true bila mining dimulai.
export function startMining(ship, site) {
  if (!site || site.deposit <= 0 || site.mined) return false;
  if (site.id === 'home') return false;
  ship.mining = { site, progress: 0 };
  return true;
}

// Majukan mining satu langkah. Bila selesai, deposit pindah ke cargo dan
// situs ditandai sudah ditambang. Mengembalikan hasil panen atau null.
export function stepMining(ship, cargo, dt) {
  if (!ship.mining) return null;
  const { site } = ship.mining;
  // Kapal harus tetap dekat; kalau menjauh, mining batal.
  const d = Math.hypot(ship.x - site.x, ship.y - site.y) - site.radius;
  if (d > CONFIG.mineRange + 40) {
    ship.mining = null;
    return { cancelled: true, site };
  }
  ship.mining.progress += dt / CONFIG.mineSeconds;
  if (ship.mining.progress >= 1) {
    const amount = site.deposit;
    cargo[site.resource] = (cargo[site.resource] || 0) + amount;
    site.deposit = 0;
    site.mined = true;
    ship.mining = null;
    return { done: true, site, amount };
  }
  return null;
}

// Tukar resource di stasiun induk. Mengembalikan laporan penukaran
// (fuel/hull yang didapat) atau null bila tidak ada yang bisa ditukar.
export function tradeAtStation(ship, cargo) {
  let fuelGained = 0;
  let hullGained = 0;
  let traded = false;

  const he = cargo.helium3;
  if (he > 0) {
    fuelGained += he * CONFIG.tradeRates.helium3.fuel;
    cargo.helium3 = 0;
    traded = true;
  }
  const ice = cargo.ice;
  if (ice > 0) {
    fuelGained += ice * CONFIG.tradeRates.ice.fuel;
    cargo.ice = 0;
    traded = true;
  }
  const ti = cargo.titanium;
  if (ti > 0) {
    hullGained += ti * CONFIG.tradeRates.titanium.hull;
    cargo.titanium = 0;
    traded = true;
  }
  if (!traded) return null;

  const fuelBefore = ship.fuel;
  const hullBefore = ship.hull;
  ship.fuel = Math.min(CONFIG.fuelMax, ship.fuel + fuelGained);
  ship.hull = Math.min(CONFIG.hullMax, ship.hull + hullGained);
  return {
    fuelGained: +(ship.fuel - fuelBefore).toFixed(1),
    hullGained: +(ship.hull - hullBefore).toFixed(1),
    wasted: +(fuelGained - (ship.fuel - fuelBefore) + (hullGained - (ship.hull - hullBefore))).toFixed(1),
  };
}
