// ARUNIKA v2 — game loop, state, staging screenshot, API playtest.
// Alur: menu -> playing (thrust/scan/mining/trade/storm) -> menang bila 8
// situs dipetakan lalu kembali ke stasiun, kalah bila hull 0.
// Staging deterministik: ?shot=start|play|end&seed=N, ?stormAt=N (badai
// pertama, default 70 dtk). window.__arunika mengekspos state untuk bot
// playtest end-to-end (baca state, kirim input keyboard sungguhan).
import { CFG } from './config.js';
import { hashSeed } from './random.js';
import { generateSector } from './universe.js';
import { makeShip, stepShip } from './ship.js';
import { makeScan, doScan, updateScan, nearestKnownUnmapped, nearestUnknownBearing } from './scan.js';
import { makeCargo, mineStep, tradeAll, resLabel } from './resources.js';
import { makeLog, addLog, fmtTime } from './log.js';
import { makeStorm, updateStorm, isShadowed, forceStorm } from './hazards.js';
import { render, makeStars } from './render.js';
import { makeAudio, attachAudio } from './audio.js';
import { makeInput, attachInput, pollInput, consumePress, endFrameInput } from './input.js';

const params = new URLSearchParams(location.search);
const SEED = params.get('seed') || 'arunika-1';
const SHOT = params.get('shot') || '';
const STORM_AT = params.get('stormAt') ? Number(params.get('stormAt')) : null;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function resize() {
  canvas.width = Math.floor(window.innerWidth * window.devicePixelRatio);
  canvas.height = Math.floor(window.innerHeight * window.devicePixelRatio);
  canvas.style.width = window.innerWidth + 'px';
  canvas.style.height = window.innerHeight + 'px';
}
window.addEventListener('resize', resize);
resize();

const game = {
  screen: 'menu', // menu | playing | map | paused | end
  time: 0,
  score: 0,
  sector: null,
  stars: null,
  ship: null,
  cargo: makeCargo(),
  log: makeLog(),
  scan: makeScan(),
  storm: null,
  mine: { progress: 0 },
  particles: [],
  navTarget: null,
  activeTarget: null,
  nearSite: null,
  hiddenCache: null,
  input: makeInput(),
  audio: makeAudio(),
  queueScan: null,
  clickAt: null,
  endInfo: null,
  fuelWarned: false,
  view: { w: 0, h: 0, camX: 0, camY: 0, zoom: CFG.zoom },
};
attachAudio(game);
attachInput(game, canvas);
// Method log untuk modul lain (resources.js): membaca game.log saat
// dipanggil, jadi tetap benar setelah newMission() mengganti log.
game.addLog = (text) => addLog(game.log, game.time, text);

function newMission() {
  game.sector = generateSector(SEED);
  game.stars = makeStars(hashSeed(SEED));
  game.ship = makeShip(game.sector.home);
  game.cargo = makeCargo();
  game.log = makeLog();
  game.scan = makeScan();
  game.storm = makeStorm(STORM_AT);
  game.mine = { progress: 0 };
  game.particles = [];
  game.navTarget = null;
  game.activeTarget = null;
  game.nearSite = null;
  game.hiddenCache = null;
  game.time = 0;
  game.score = 0;
  game.endInfo = null;
  game.fuelWarned = false;
  game.screen = 'playing';
  addLog(game.log, 0, 'Misi dimulai — petakan 8 situs, kembali ke stasiun.');
  addLog(game.log, 0, 'Tekan Q untuk scan, E untuk tambang/trade, M untuk peta.');
}

function addLogG(text) {
  addLog(game.log, game.time, text);
}

// --- staging untuk screenshot (state nyata dari kode game sendiri) ---
function applyStaging() {
  if (SHOT === 'start') {
    game.screen = 'menu';
    return;
  }
  if (SHOT === 'play') {
    newMission();
    // Keadaan misi berjalan: semua situs dikenal, kapal dekat planet,
    // cargo terisi, log 6 baris, pulse scan aktif, badai AKTIF.
    for (const s of game.sector.sites) s.known = true;
    const target = game.sector.sites[2];
    game.ship.x = target.x - target.r - 320;
    game.ship.y = target.y + 180;
    game.ship.vx = 40;
    game.ship.vy = -20;
    game.ship.fuel = 76.5;
    game.cargo = { he3: 24, ti: 12, es: 8, art: 0 };
    game.time = 245;
    game.score = 1000;
    game.navTarget = { x: target.x, y: target.y };
    addLogG('Mahameru: deposit Helium-3 42u');
    addLogG('Nusa: ditambang 39u Titanium');
    addLogG('Karst: dipetakan ✓');
    addLogG('Sinyal lemah dari arah timur — coba deep scan');
    addLogG('Sabuk asteroid di depan, hati-hati');
    addLogG('Scan: 3 situs dalam jangkauan');
    game.scan.pulse = { x: game.ship.x, y: game.ship.y, r: 420, maxR: CFG.scanRadius, a: 0.7 };
    forceStorm(game.storm);
    game.screen = 'playing';
    return;
  }
  if (SHOT === 'end') {
    newMission();
    for (const s of game.sector.sites) { s.known = true; s.mapped = true; }
    game.cargo = { he3: 46, ti: 38, es: 21, art: 2 };
    game.time = 742;
    game.score = 10212;
    addLogG('Karst: dipetakan ✓');
    addLogG('Nusa: ditambang 39u Titanium');
    addLogG('Mahameru: deposit Helium-3 42u');
    addLogG('Sangkuriang: dipetakan ✓');
    addLogG('Bromo: dipetakan ✓');
    addLogG('Krakatau: dipetakan ✓');
    addLogG('Pelaut Tua: Artefak ditemukan!');
    addLogG('Sinyal Tujuh: sinyal berulang 7 detik');
    addLogG('Kembali ke stasiun — sektor lengkap!');
    endMission(true, true);
    return;
  }
  game.screen = 'menu';
}

function mappedCount() {
  return game.sector.sites.filter((s) => s.mapped && s.counted !== false).length;
}

function endMission(won, staged) {
  const ship = game.ship;
  const res = game.cargo.he3 + game.cargo.ti + game.cargo.es + game.cargo.art;
  let bonus = 0;
  if (won && !staged) {
    // Bonus hanya untuk kemenangan sungguhan; staging akhir memakai
    // skor yang sudah ditetapkan di applyStaging (tidak ditambah lagi).
    bonus = Math.round(ship.fuel) * 20 + Math.round(ship.hull) * 10;
    game.score += bonus;
  }
  game.endInfo = {
    won,
    sites: mappedCount(),
    resource: res,
    time: game.time,
    score: game.score,
    bonus,
    staged: !!staged,
  };
  game.screen = 'end';
  if (won) {
    addLogG(`MISI SELESAI — sektor terpetakan ${mappedCount()}/8, skor ${game.score}`);
    game.audio.win();
  } else {
    addLogG('MISI GAGAL — kapal hilang.');
  }
}

function startMission() {
  newMission();
  game.audio.setHum(false);
}

// --- update (hanya saat playing) ---
function update(dt) {
  const ship = game.ship;
  const input = game.input;
  game.time += dt;
  pollInput(input);

  // Klik kiri -> nav target (konversi layar ke dunia).
  if (game.clickAt) {
    const v = game.view;
    game.navTarget = {
      x: (game.clickAt.sx - v.w / 2) / v.zoom + v.camX,
      y: (game.clickAt.sy - v.h / 2) / v.zoom + v.camY,
    };
    game.clickAt = null;
  }
  // Scan: Q (Shift+Q = deep) atau klik kanan.
  if (consumePress(input, 'q') || game.queueScan) {
    const deep = input.qDeep || game.queueScan === 'deep';
    input.qDeep = false;
    game.queueScan = null;
    const r = doScan(game, deep);
    if (r.ok && r.found.length > 0) {
      addLogG(`Scan: ${r.found.map((s) => s.name).join(', ')} terungkap`);
      game.score += r.found.length * 25;
    } else if (r.ok) {
      addLogG(deep ? 'Deep scan: tidak ada situs baru' : 'Scan: tidak ada situs baru');
    } else {
      addLogG('Scan gagal — fuel habis!');
    }
  }
  // Peta penuh / jeda.
  if (consumePress(input, 'm')) game.screen = game.screen === 'map' ? 'playing' : 'map';
  if (consumePress(input, 'p')) {
    game.screen = 'paused';
    game.audio.setHum(false);
  }
  if (game.screen !== 'playing') return;

  // Fisika kapal.
  const events = [];
  stepShip(ship, { tx: input.tx, ty: input.ty, brake: input.brake }, game.sector, dt, game.time, events);
  for (const ev of events) {
    if (ev.type === 'bump') { addLogG(`Benturan di ${ev.site} — hull berkurang`); game.audio.bump(); }
    if (ev.type === 'asteroid') { addLogG('Tabrakan asteroid! Hull -9'); game.audio.bump(); }
    if (ev.type === 'heat') { addLogG('Peringatan: terlalu dekat dengan bintang!'); }
  }
  game.audio.setHum(ship.thrusting && ship.fuel > 0);

  // Partikel thruster.
  if (ship.thrusting && ship.fuel > 0) {
    const bx = ship.x - Math.cos(ship.angle) * CFG.shipRadius;
    const by = ship.y - Math.sin(ship.angle) * CFG.shipRadius;
    game.particles.push({
      x: bx, y: by,
      vx: -Math.cos(ship.angle) * 90 + (Math.random() - 0.5) * 40,
      vy: -Math.sin(ship.angle) * 90 + (Math.random() - 0.5) * 40,
      life: 0.5, max: 0.5, color: '#ffb347', size: 3,
    });
  }
  for (const p of game.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);

  // Situs terdekat + pemetaan otomatis.
  let near = null;
  let nearD = Infinity;
  for (const s of game.sector.sites) {
    const d = Math.hypot(ship.x - s.x, ship.y - s.y);
    if (d < nearD) { nearD = d; near = s; }
    if (!s.mapped && d <= s.r + CFG.mapRange) {
      s.mapped = true;
      game.score += 1000;
      addLogG(`${s.name}: dipetakan ✓ (+1000)`);
      game.audio.jingle();
      game.particles.push({ x: s.x, y: s.y, vx: 0, vy: 0, life: 0.8, max: 0.8, color: '#4ade80', size: 6 });
      if (s.kind === 'anomali' && !game.hiddenCache) {
        // Anomali memberi koordinat situs tersembunyi (reward pergi jauh).
        const cache = {
          id: 99, name: 'Kapsul Kuno', kind: 'cache', x: s.x + 1500, y: s.y - 900,
          r: 60, res: 'art', amount: 2, color: '#b46ae0', glow: '#d9a0ff',
          ring: false, mapped: false, mined: false, known: true, counted: false,
        };
        game.sector.sites.push(cache);
        game.hiddenCache = cache;
        addLogG('Anomali: sinyal berulang 7 detik — koordinat Kapsul Kuno diterima!');
      }
    }
  }
  game.nearSite = near && nearD <= near.r + CFG.mineRange + 40 ? near : null;

  // Mining.
  const mineRes = mineStep(game, dt);
  if (mineRes === 'mining' && Math.random() < dt * 8) {
    game.particles.push({
      x: ship.x + (Math.random() - 0.5) * 30, y: ship.y + (Math.random() - 0.5) * 30,
      vx: 0, vy: -20, life: 0.4, max: 0.4, color: '#facc15', size: 2,
    });
  }
  // Trade di stasiun induk (E saat dekat).
  const dh = Math.hypot(ship.x - game.sector.home.x, ship.y - game.sector.home.y);
  if (dh <= CFG.tradeRange && input.mine && consumePress(input, 'e')) {
    const g = tradeAll(game);
    if (g) {
      addLogG(`Trade di stasiun: +${g.fuel.toFixed(0)} fuel, +${g.hull.toFixed(0)} hull, +${g.score} skor`);
      game.audio.jingle();
    }
  }
  // E ditekan tapi bukan trade: mining sudah ditangani mineStep (tahan E).
  consumePress(input, 'e');

  // Badai matahari.
  updateStorm(game.storm, game.time, dt, (ev) => {
    if (ev === 'warn') { addLogG('PERINGATAN: badai matahari mendekat!'); game.audio.alarm(); }
    if (ev === 'active') addLogG('Badai matahari aktif — cari bayangan planet!');
    if (ev === 'over') {
      game.score += 150;
      addLogG('Badai dilewati (+150)');
    }
  });
  if (game.storm.phase === 'active' && !isShadowed(ship, game.sector)) {
    ship.hull = Math.max(0, ship.hull - CFG.stormDps * dt);
  }

  // Peringatan fuel.
  if (!game.fuelWarned && ship.fuel < 25) {
    game.fuelWarned = true;
    addLogG('Bahan bakar menipis! Kembali ke stasiun atau trade He-3.');
  }

  // Target aktif untuk kompas.
  const known = nearestKnownUnmapped(game);
  if (known) {
    game.activeTarget = known.site;
  } else if (mappedCount() >= CFG.sites) {
    game.activeTarget = { name: 'STASIUN INDUK', x: game.sector.home.x, y: game.sector.home.y };
  } else {
    const bearing = nearestUnknownBearing(game);
    game.activeTarget = bearing
      ? { name: 'SINYAL ???', x: ship.x + Math.cos(bearing.angle) * 1000, y: ship.y + Math.sin(bearing.angle) * 1000 }
      : null;
  }

  updateScan(game, dt);

  // Menang: 8 situs + kembali ke stasiun. Kalah: hull 0.
  if (mappedCount() >= CFG.sites && dh <= CFG.tradeRange) {
    endMission(true, false);
    return;
  }
  if (ship.hull <= 0) {
    endMission(false, false);
  }
}

// --- overlay menu / jeda / akhir ---
function drawCenterPanel(title, lines, btnLabel, btnRect) {
  const w = game.view.w;
  const h = game.view.h;
  ctx.fillStyle = 'rgba(3,6,16,0.82)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8ecff';
  ctx.font = '700 52px monospace';
  ctx.fillText(title, w / 2, h / 2 - 110);
  ctx.font = '15px monospace';
  ctx.fillStyle = '#aeb9d6';
  lines.forEach((ln, i) => ctx.fillText(ln, w / 2, h / 2 - 62 + i * 24));
  if (btnLabel) {
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(btnRect.x, btnRect.y, btnRect.w, btnRect.h);
    ctx.fillStyle = '#fff';
    ctx.font = '700 20px monospace';
    ctx.fillText(btnLabel, w / 2, btnRect.y + 34);
  }
}

function drawMenu() {
  const w = game.view.w;
  const btn = { x: w / 2 - 130, y: game.view.h / 2 + 30, w: 260, h: 52 };
  game.menuBtn = btn;
  drawCenterPanel('ARUNIKA', [
    'Ekspedisi antariksa — petakan sektor bintang tak dikenal.',
    'Terbang dengan WASD, Spasi = rem, Q scan, E tambang/trade, M peta.',
    'Petakan 8 situs lalu kembali ke Stasiun Induk sebelum fuel habis.',
    'Waspada badai matahari dan sabuk asteroid.',
  ], '▶  MULAI MISI', btn);
}

function drawPaused() {
  drawCenterPanel('JEDA', ['Tekan P untuk melanjutkan misi.'], null, null);
}

function drawEnd() {
  const e = game.endInfo;
  const w = game.view.w;
  const btn = { x: w / 2 - 130, y: game.view.h / 2 + 90, w: 260, h: 52 };
  game.endBtn = btn;
  const title = e.won ? 'MISI SELESAI' : 'MISI GAGAL';
  const sub = e.won ? 'SEKTOR TERPETAKAN — KSV ARUNIKA KEMBALI DENGAN SELAMAT' : 'KAPAL HILANG — SEKTOR TAK SEMPAT TERPETAKAN';
  drawCenterPanel(title, [
    sub,
    `Situs ${e.sites}/8  ·  Resource ${e.resource}u  ·  ${fmtTime(e.time)}  ·  Skor ${e.score}`,
    e.won ? (e.bonus ? `Bonus fuel+hull tersisa: +${e.bonus}` : 'Skor akhir sudah termasuk semua bonus.') : 'Fuel atau hull habis sebelum misi selesai.',
  ], '↻  MAIN LAGI', btn);
}

// --- loop utama ---
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const view = game.view;
  view.w = canvas.width / window.devicePixelRatio;
  view.h = canvas.height / window.devicePixelRatio;
  ctx.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
  const input = game.input;

  if (game.screen === 'menu') {
    if (consumePress(input, 'Enter') || consumePress(input, ' ') || game.clickAt) {
      game.clickAt = null;
      startMission();
    }
  } else if (game.screen === 'paused') {
    if (consumePress(input, 'p') || consumePress(input, 'Escape')) game.screen = 'playing';
  } else if (game.screen === 'end') {
    if (consumePress(input, 'Enter') || game.clickAt) {
      game.clickAt = null;
      location.reload();
    }
  } else {
    update(dt);
    // Klik tombol menu tidak relevan di sini; klik sudah ditangani update().
  }
  // Klik tombol menu / akhir (deteksi posisi).
  if (game.clickAt) {
    const c = game.clickAt;
    const btn = game.screen === 'menu' ? game.menuBtn : game.screen === 'end' ? game.endBtn : null;
    if (btn && c.sx >= btn.x && c.sx <= btn.x + btn.w && c.sy >= btn.y && c.sy <= btn.y + btn.h) {
      game.clickAt = null;
      if (game.screen === 'menu') startMission();
      else location.reload();
    } else {
      game.clickAt = null;
    }
  }

  render(ctx, game, view, now / 1000);
  if (game.screen === 'menu') drawMenu();
  if (game.screen === 'paused') drawPaused();
  if (game.screen === 'end') drawEnd();
  endFrameInput(input);
  requestAnimationFrame(frame);
}

// API untuk bot playtest end-to-end (baca state, kirim input sungguhan).
window.__arunika = {
  version: '2.0.0',
  game,
  state() {
    const g = game;
    return {
      screen: g.screen,
      time: g.time,
      score: g.score,
      fuel: g.ship ? g.ship.fuel : 0,
      hull: g.ship ? g.ship.hull : 0,
      x: g.ship ? g.ship.x : 0,
      y: g.ship ? g.ship.y : 0,
      vx: g.ship ? g.ship.vx : 0,
      vy: g.ship ? g.ship.vy : 0,
      home: g.sector ? { x: g.sector.home.x, y: g.sector.home.y } : null,
      star: g.sector ? { x: g.sector.star.x, y: g.sector.star.y, r: g.sector.star.r, heatR: g.sector.star.heatR } : null,
      sites: g.sector ? g.sector.sites.map((s) => ({
        name: s.name, kind: s.kind, x: s.x, y: s.y, r: s.r,
        known: !!s.known, mapped: !!s.mapped, mined: !!s.mined, res: s.res,
      })) : [],
      mapped: g.sector ? mappedCount() : 0,
      cargo: g.cargo ? { ...g.cargo } : null,
      bearing: (() => { const b = nearestUnknownBearing(g); return b ? { angle: b.angle, dist: b.dist } : null; })(),
      storm: g.storm ? g.storm.phase : 'idle',
      nearSite: g.nearSite ? g.nearSite.name : null,
      mineProgress: g.mine.progress,
      endInfo: g.endInfo,
    };
  },
};

// Boot: staging dulu (menu/play/end), lalu loop.
if (SHOT === 'start' || SHOT === 'play' || SHOT === 'end') {
  // Sector + ship harus ada sebelum staging menyentuhnya.
  game.sector = generateSector(SEED);
  game.stars = makeStars(hashSeed(SEED));
  game.ship = makeShip(game.sector.home);
  game.storm = makeStorm(STORM_AT);
  applyStaging();
} else {
  game.sector = generateSector(SEED);
  game.stars = makeStars(hashSeed(SEED));
  game.ship = makeShip(game.sector.home);
  game.storm = makeStorm(STORM_AT);
  game.screen = 'menu';
}
requestAnimationFrame(frame);
