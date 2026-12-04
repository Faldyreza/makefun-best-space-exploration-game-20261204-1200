// ARUNIKA — konfigurasi misi. Semua angka penyeimbang game ada di sini,
// supaya satu file yang diubah kalau fuel terasa terlalu boros atau badai
// terlalu sering. Tidak ada angka ajaib tersebar di modul lain.
export const CONFIG = {
  // Dunia
  worldSize: 6400, // lebar/tinggi sektor dalam unit dunia
  starRadius: 220, // bintang pusat sektor (panas: jangan terlalu dekat)
  starDangerRadius: 320, // di dalam radius ini hull terbakar pelan
  siteCount: 6, // situs eksplorasi selain stasiun induk
  anomalyCount: 2, // anomali langka, satu tersembunyi sampai sinyal ditemukan

  // Kapal KSV Arunika
  shipRadius: 14,
  thrustAccel: 260, // unit/detik^2 saat thrust penuh
  maxSpeed: 430,
  driftDamping: 0.05, // redaman pasif per detik (nyaris meluncur bebas)
  brakeDamping: 2.2, // redaman saat tombol rem (S / panah bawah)
  turnRate: 3.4, // radian/detik bila membelok dengan A/D? (tidak dipakai: arah = vektor thrust)

  // Bahan bakar & hull
  fuelMax: 100,
  fuelStart: 100,
  fuelBurnPerSecond: 2.4, // thrust penuh
  scanFuelCost: 1.5,
  hullMax: 100,
  hullStart: 100,
  fuelEmptyHullDrain: 0.9, // hull/detik saat fuel 0 di antariksa dalam
  starHeatHullDrain: 2.5, // hull/detik di dalam starDangerRadius

  // Gravitasi planet (slingshot hemat fuel)
  gravityStrength: 52000, // G * massa, dibagi r^2
  gravityMaxPull: 190, // percepatan maksimum dari satu planet

  // Scan
  scanRadius: 620, // jangkauan pulse scan
  scanCooldownSeconds: 4,
  scanRevealRadius: 700, // situs dalam radius ini terungkap jenis + resource
  deepScanFuelCost: 3, // scan dalam (tahan Q): jangkauan 2x, akurasi penuh

  // Mining
  mineRange: 110, // jarak maksimum dari pusat situs untuk menambang
  mineSeconds: 3.0, // durasi menambang satu deposit
  mineYieldMin: 18,
  mineYieldMax: 46,

  // Perdagangan di stasiun induk
  tradeRange: 130,
  tradeRates: { // berapa unit resource -> hasil
    helium3: { fuel: 2.2 }, // 1 He-3 = 2,2 fuel
    titanium: { hull: 1.6 }, // 1 Titanium = 1,6 hull
    ice: { fuel: 1.1 }, // 1 Es Air = 1,1 fuel
    artifact: { score: 250 }, // Artefak tidak ditukar: langsung skor
  },

  // Badai matahari
  stormFirstAtSeconds: 70,
  stormEverySeconds: 85,
  stormWarnSeconds: 10,
  stormDurationSeconds: 14,
  stormHullDrain: 1.4, // hull/detik di luar bayangan planet
  stormShadowRadius: 300, // dalam radius planet = aman dari radiasi

  // Sabuk asteroid
  asteroidCount: 42,
  asteroidBeltRadius: 1750,
  asteroidBeltWidth: 420,
  asteroidDamage: 9,
  asteroidInvulnSeconds: 1.0,

  // Kamera & tampilan
  cameraZoom: 1.0,
  minimapSize: 190,

  // Skor
  scorePerSite: 1000,
  scorePerResourceUnit: 8,
  scorePerArtifact: 250,
  scoreTimeBonusPerSecond: 2, // bonus bila menang cepat (maks 1200)
  scoreTimeBonusCap: 1200,

  // Nama-nama fiktif (Indonesia, original)
  shipName: 'KSV Arunika',
  homeStationName: 'Stasiun Induk Arunika',
  planetNames: ['Karst', 'Nusa', 'Mahameru', 'Sangkuriang', 'Bromo', 'Rinjani', 'Tambora', 'Semeru'],
  siteKinds: ['planet', 'moon', 'derelict', 'anomaly'],
  resourceNames: { helium3: 'Helium-3', titanium: 'Titanium', artifact: 'Artefak Alien', ice: 'Es Air' },
};

// Warna per tipe planet — satu palet, satu cerita visual.
export const PLANET_STYLE = {
  desert: { surface: '#c98a4b', dark: '#8a5a2b', accent: '#e8b06a', ring: false },
  ice: { surface: '#9fd4e8', dark: '#5d93ad', accent: '#e6f6ff', ring: false },
  lava: { surface: '#c0392b', dark: '#6e1b12', accent: '#ff9a3d', ring: false },
  gas: { surface: '#d9a05b', dark: '#9c6b2f', accent: '#f2d492', ring: true },
  ocean: { surface: '#2e7fa8', dark: '#174a66', accent: '#7fd0e8', ring: false },
  rock: { surface: '#8d8578', dark: '#57503f', accent: '#c9c0ab', ring: false },
};
