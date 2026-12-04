// ARUNIKA — generasi sektor bintang prosedural. Setiap run (seed) menghasilkan
// tata surya berbeda: bintang pusat, stasiun induk, 6 situs (planet/bulan/
// stasiun derelict), 2 anomali, dan sabuk asteroid. Tidak ada yang di-hardcode
// kecuali nama-nama fiktif dari config.
import { CONFIG, PLANET_STYLE } from './config.js';
import { makeRng, pick, randInt, randRange } from './random.js';

const PLANET_TYPES = Object.keys(PLANET_STYLE);
const SITE_RESOURCES = ['helium3', 'titanium', 'ice', 'artifact'];

// Jarak minimum antar situs supaya peta tidak menumpuk di satu tempat.
function farEnough(sites, x, y, minDist) {
  for (const s of sites) {
    const dx = s.x - x;
    const dy = s.y - y;
    if (dx * dx + dy * dy < minDist * minDist) return false;
  }
  return true;
}

// Bangun satu sektor dari seed. Mengembalikan objek universe yang dipakai
// render, fisika, scan, dan mining.
export function generateUniverse(seed) {
  const rng = makeRng(seed);
  const half = CONFIG.worldSize / 2;
  const sites = [];

  // Stasiun induk: titik awal & titik pulang. Selalu dekat bintang tapi aman.
  const home = {
    id: 'home',
    kind: 'station',
    name: CONFIG.homeStationName,
    x: -half + 620,
    y: -half + 620,
    radius: 46,
    style: 'station',
    resource: null,
    deposit: 0,
    visited: false,
    revealed: true,
    discovered: true,
    flavor: 'Pangkalan operasi KSV Arunika. Tukar resource jadi fuel & perbaikan hull.',
  };
  sites.push(home);

  // Situs eksplorasi: planet, bulan, stasiun derelict.
  const names = [...CONFIG.planetNames];
  for (let i = 0; i < CONFIG.siteCount; i++) {
    let x = 0;
    let y = 0;
    let tries = 0;
    do {
      x = randRange(rng, -half + 420, half - 420);
      y = randRange(rng, -half + 420, half - 420);
      tries++;
    } while (!farEnough(sites, x, y, 780) && tries < 60);

    const kindRoll = rng();
    const kind = kindRoll < 0.62 ? 'planet' : kindRoll < 0.85 ? 'moon' : 'derelict';
    const type = pick(rng, PLANET_TYPES);
    const resource = pick(rng, SITE_RESOURCES);
    const name = names.length > 0 ? names.splice(Math.floor(rng() * names.length), 1)[0] : `Situs-${i + 1}`;
    sites.push({
      id: `site-${i}`,
      kind,
      name,
      x,
      y,
      radius: kind === 'planet' ? randInt(rng, 64, 110) : kind === 'moon' ? randInt(rng, 34, 52) : randInt(rng, 40, 58),
      style: type,
      resource,
      deposit: randInt(rng, CONFIG.mineYieldMin, CONFIG.mineYieldMax),
      depositMax: 0, // diisi di bawah
      visited: false,
      revealed: false,
      discovered: false,
      mined: false,
      flavor: flavorFor(kind, type, resource),
    });
  }
  for (const s of sites) if (s.deposit) s.depositMax = s.deposit;

  // Anomali: satu terlihat samar, satu tersembunyi sampai sinyal ditemukan.
  const anomalies = [];
  for (let i = 0; i < CONFIG.anomalyCount; i++) {
    let x = 0;
    let y = 0;
    let tries = 0;
    do {
      x = randRange(rng, -half + 500, half - 500);
      y = randRange(rng, -half + 500, half - 500);
      tries++;
    } while (!farEnough(sites, x, y, 700) && tries < 60);
    anomalies.push({
      id: `anomaly-${i}`,
      kind: 'anomaly',
      name: i === 0 ? 'Anomali Sinyal' : 'Anomali Senyap',
      x,
      y,
      radius: 30,
      style: 'anomaly',
      resource: 'artifact',
      deposit: i === 0 ? randInt(rng, 1, 2) : randInt(rng, 2, 3),
      depositMax: 0,
      visited: false,
      revealed: i === 0, // anomali pertama terlihat samar; kedua tersembunyi
      discovered: false,
      mined: false,
      hidden: i === 1,
      flavor: i === 0
        ? 'Sinyal berulang 7 detik. Sumbernya tidak dikenal.'
        : 'Koordinat tersembunyi — hanya sinyal anomali lain yang menunjuk ke sini.',
    });
  }
  for (const a of anomalies) a.depositMax = a.deposit;

  // Sabuk asteroid mengorbit bintang pusat.
  const asteroids = [];
  for (let i = 0; i < CONFIG.asteroidCount; i++) {
    const angle = rng() * Math.PI * 2;
    const dist = CONFIG.asteroidBeltRadius + randRange(rng, -CONFIG.asteroidBeltWidth / 2, CONFIG.asteroidBeltWidth / 2);
    asteroids.push({
      angle,
      dist,
      radius: randInt(rng, 8, 22),
      speed: randRange(rng, 0.02, 0.055) * (rng() < 0.5 ? 1 : -1),
      spin: randRange(rng, -1.2, 1.2),
      rot: rng() * Math.PI * 2,
      seed: rng(),
    });
  }

  // Bintang-bintang latar (parallax, tiga lapis kedalaman).
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = layer === 0 ? 90 : layer === 1 ? 60 : 36;
    for (let i = 0; i < count; i++) {
      stars.push({
        x: randRange(rng, 0, CONFIG.worldSize),
        y: randRange(rng, 0, CONFIG.worldSize),
        layer,
        size: randRange(rng, 0.6, layer === 2 ? 2.4 : 1.4),
        twinkle: randRange(rng, 0, Math.PI * 2),
      });
    }
  }

  // Nebula: gumpalan warna lembut yang digambar sebagai gradient radial.
  const nebulae = [];
  const nebulaColors = ['88,60,160', '40,90,140', '150,60,90', '30,110,90'];
  for (let i = 0; i < 7; i++) {
    nebulae.push({
      x: randRange(rng, 0, CONFIG.worldSize),
      y: randRange(rng, 0, CONFIG.worldSize),
      radius: randRange(rng, 500, 1100),
      color: pick(rng, nebulaColors),
    });
  }

  return {
    seed,
    star: { x: 0, y: 0, radius: CONFIG.starRadius },
    sites,
    anomalies,
    asteroids,
    stars,
    nebulae,
    allSites() {
      return [...this.sites, ...this.anomalies];
    },
    explorableSites() {
      return [...this.sites.filter((s) => s.id !== 'home'), ...this.anomalies];
    },
  };
}

function flavorFor(kind, type, resource) {
  const resName = CONFIG.resourceNames[resource];
  if (kind === 'derelict') return `Stasiun derelict. Sisa kargo: ${resName}.`;
  if (kind === 'moon') return `Bulan ${type}. Deposit ${resName} terdeteksi di kawah.`;
  return `Planet ${type}. Deposit ${resName} kaya.`;
}

// Jarak Euclidean antara dua titik dunia.
export function distance(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}
