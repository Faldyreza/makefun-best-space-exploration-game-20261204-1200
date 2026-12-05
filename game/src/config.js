// ARUNIKA v2 — konfigurasi misi.
// Semua angka tuning di satu tempat, supaya playtest end-to-end bisa
// menyeimbangkan fuel vs jarak tanpa menyentuh logika di modul lain.
export const CFG = {
  world: 12000,        // lebar/tinggi sektor (unit dunia)
  sites: 8,            // situs berlabel yang harus dipetakan untuk menang
  fuelMax: 120,
  hullMax: 100,
  thrust: 150,         // akselerasi kapal (unit/detik^2)
  brake: 280,          // pengereman (unit/detik^2)
  maxSpeed: 430,       // batas lunak kecepatan
  thrustDrain: 0.9,    // fuel per detik saat thrust penuh
  scanCost: 0.3,       // fuel sekali scan biasa
  deepScanCost: 0.8,   // fuel sekali deep scan
  scanRadius: 950,     // jangkauan scan biasa (unit)
  deepScanRadius: 1700,// jangkauan deep scan (unit)
  mineTime: 3.0,       // detik channel mining sampai selesai
  mineRange: 70,       // jarak ekstra dari permukaan planet untuk mining
  mapRange: 140,       // jarak orbit supaya situs terhitung "dipetakan"
  tradeRange: 260,     // jarak ke stasiun induk untuk trade
  stormFirst: 70,      // detik badai matahari pertama (default)
  stormWarn: 10,       // detik peringatan sebelum radiasi
  stormLen: 12,        // detik radiasi berlangsung
  stormGap: 75,        // jeda antar badai
  stormDps: 1.2,       // hull per detik di luar bayangan planet
  fuelOutDps: 0.8,     // hull per detik saat fuel 0 di antariksa dalam
  asteroidCount: 42,   // batu di sabuk asteroid
  zoom: 1.15,          // zoom kamera (planet + kapal tampil lebih besar)
  shipRadius: 26,      // radius tabrakan kapal (juga skala visual)
};

// Nilai tukar di stasiun induk: resource -> fuel / hull / skor.
export const TRADE = {
  he3Fuel: 1.2,   // 1u Helium-3 -> 1,2 fuel
  iceFuel: 0.8,   // 1u Air Es -> 0,8 fuel
  tiHull: 1.5,    // 1u Titanium -> 1,5 hull
  artScore: 500,  // 1 Artefak -> 500 skor
};

// Nama situs fiktif Indonesia — original, bukan dari game komersial.
export const SITE_NAMES = [
  'Karst', 'Nusa', 'Mahameru', 'Sangkuriang',
  'Bromo', 'Krakatau', 'Pelaut Tua', 'Sinyal Tujuh',
];
