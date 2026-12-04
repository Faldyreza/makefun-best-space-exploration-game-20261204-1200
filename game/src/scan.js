// ARUNIKA — pulse scan: menembakkan gelombang yang menyingkap situs dalam
// radius, menampilkan jenis + jarak + perkiraan resource, dan mengisi peta.
// Scan dalam (tahan Q) jangkauannya dua kali lipat dengan biaya fuel lebih.
// Scan adalah jawaban: gelombang visual + bunyi + situs baru di log.
import { CONFIG } from './config.js';

export function createScanner() {
  return {
    pulses: [], // { x, y, radius, maxRadius, bornAt }
    cooldownUntil: 0,
    lastScanAt: -Infinity,
  };
}

// Tembakkan scan dari posisi kapal. Mengembalikan daftar situs yang baru
// terungkap (kosong bila cooldown / fuel tidak cukup).
export function fireScan(scanner, ship, universe, now, deep, onReveal) {
  if (now < scanner.cooldownUntil) return [];
  const cost = deep ? CONFIG.deepScanFuelCost : CONFIG.scanFuelCost;
  if (ship.fuel < cost) return [];
  ship.fuel = Math.max(0, ship.fuel - cost);
  scanner.cooldownUntil = now + CONFIG.scanCooldownSeconds;
  scanner.lastScanAt = now;

  const maxRadius = (deep ? CONFIG.scanRadius * 2 : CONFIG.scanRadius);
  scanner.pulses.push({ x: ship.x, y: ship.y, radius: 0, maxRadius, bornAt: now });

  const newly = [];
  for (const site of universe.allSites()) {
    if (site.id === 'home') continue;
    if (site.hidden && !site.revealed) continue; // anomali tersembunyi: scan biasa tak menemukannya
    const d = Math.hypot(ship.x - site.x, ship.y - site.y);
    if (d <= maxRadius && !site.revealed) {
      site.revealed = true;
      site.discovered = true;
      newly.push(site);
      if (onReveal) onReveal(site, d);
    }
  }
  return newly;
}

// Majukan animasi pulse; pulse yang sudah penuh dihapus.
export function stepScanner(scanner, now) {
  const speed = 900; // unit/detik gelombang mengembang
  scanner.pulses = scanner.pulses.filter((p) => {
    p.radius = Math.min(p.maxRadius, (now - p.bornAt) * speed);
    return p.radius < p.maxRadius;
  });
}

// Situs yang sudah terungkap, diurutkan dari yang terdekat — untuk panel
// "target aktif" dan kompas.
export function revealedSitesSorted(ship, universe) {
  return universe
    .allSites()
    .filter((s) => s.revealed && s.id !== 'home')
    .map((s) => ({ site: s, dist: Math.hypot(ship.x - s.x, ship.y - s.y) }))
    .sort((a, b) => a.dist - b.dist);
}

// Perkiraan resource yang ditampilkan scan: makin dekat makin akurat.
export function scanEstimate(site, dist) {
  if (!site.deposit) return '—';
  const accurate = dist < 350;
  if (accurate) return `${site.deposit}u ${CONFIG.resourceNames[site.resource]}`;
  const lo = Math.max(1, Math.round(site.deposit * 0.6));
  const hi = Math.round(site.deposit * 1.4);
  return `~${lo}–${hi}u ${CONFIG.resourceNames[site.resource]}`;
}
