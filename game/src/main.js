// ARUNIKA — game loop & state machine: menu → bermain → peta/pause → akhir.
// Mengikat semua modul: fisika kapal, scan, mining, resource, bahaya, log,
// render, audio, input. Satu-satunya file yang tahu soal DOM/HUD.
import { CONFIG } from './config.js';
import { seedFromUrl } from './random.js';
import { generateUniverse } from './universe.js';
import { createShip, stepShip, nearestSiteInRange } from './ship.js';
import { createScanner, fireScan, stepScanner, revealedSitesSorted, scanEstimate } from './scan.js';
import { createCargo, totalCargo, startMining, stepMining, tradeAtStation } from './resources.js';
import { createMissionLog, addLog, formatMissionTime, lastLogEntries } from './log.js';
import { createHazards, stepHazards, stormDamagePerSecond, inPlanetShadow } from './hazards.js';
import { drawWorld, drawMinimap, drawFullMap } from './render.js';
import { createAudio, unlockAudio, playScan, playDiscovery, playAlarm, setThrustHum, playThud } from './audio.js';
import { createInput, bindInput, clearEdges } from './input.js';

const $ = (id) => document.getElementById(id);

function buildState(seed) {
  const universe = generateUniverse(seed);
  const home = universe.sites.find((s) => s.id === 'home');
  const ship = createShip(home);
  return {
    seed,
    universe,
    ship,
    scanner: createScanner(),
    cargo: createCargo(),
    log: createMissionLog(),
    hazards: createHazards(),
    input: createInput(),
    audio: createAudio(),
    camera: { x: ship.x, y: ship.y, zoom: CONFIG.cameraZoom },
    particles: [],
    navTarget: null,
    screen: 'menu', // menu | playing | map | paused | over
    prevScreen: 'playing',
    now: 0,
    won: false,
    endReason: '',
    sitesMapped: 0,
    resourcesMined: 0,
    score: 0,
    stormWarned: false,
    anomalyHintGiven: false,
  };
}

function computeScore(state) {
  const mapped = state.universe.explorableSites().filter((s) => s.visited).length;
  const timeBonus = state.won
    ? Math.max(0, CONFIG.scoreTimeBonusCap - Math.floor(state.log.elapsed) * CONFIG.scoreTimeBonusPerSecond)
    : 0;
  return (
    mapped * CONFIG.scorePerSite +
    state.resourcesMined * CONFIG.scorePerResourceUnit +
    state.cargo.artifact * CONFIG.scorePerArtifact +
    timeBonus
  );
}

function markVisited(state, site) {
  if (site.visited || site.id === 'home') return;
  site.visited = true;
  state.sitesMapped += 1;
  addLog(state.log, `${site.name} dipetakan — ${site.flavor}`, 'discovery');
  playDiscovery(state.audio);
  burstParticles(state, site.x, site.y, '#7dff9a', 26);
  if (site.kind === 'anomaly' && !state.anomalyHintGiven) {
    state.anomalyHintGiven = true;
    const hidden = state.universe.anomalies.find((a) => a.hidden);
    if (hidden) {
      hidden.hidden = false;
      hidden.revealed = true;
      addLog(
        state.log,
        `Sinyal anomali menunjuk koordinat baru: ${hidden.name} di sektor jauh!`,
        'discovery',
      );
    }
  }
  updateObjective(state);
}

function burstParticles(state, x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const speed = 30 + Math.random() * 90;
    state.particles.push({
      x, y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      life: 0.7 + Math.random() * 0.5,
      maxLife: 1.2,
      size: 1.5 + Math.random() * 2,
      color,
    });
  }
}

function updateObjective(state) {
  const total = state.universe.explorableSites().length;
  const done = state.universe.explorableSites().filter((s) => s.visited).length;
  const el = $('objective');
  if (!el) return;
  if (done >= total) {
    el.textContent = `PETA LENGKAP ${done}/${total} — KEMBALI KE ${CONFIG.homeStationName.toUpperCase()}!`;
    el.classList.add('objective-done');
  } else {
    el.textContent = `PETAKAN SEKTOR: ${done}/${total} SITUS`;
    el.classList.remove('objective-done');
  }
}

function endMission(state, won, reason) {
  if (state.screen === 'over') return;
  state.screen = 'over';
  state.won = won;
  state.endReason = reason;
  state.score = computeScore(state);
  setThrustHum(state.audio, false);
  updateObjective(state);
  const total = state.universe.explorableSites().length;
  const done = state.universe.explorableSites().filter((s) => s.visited).length;
  $('end-title').textContent = won ? 'MISI SELESAI — SEKTOR TERPETAKAN' : 'MISI GAGAL';
  $('end-title').className = won ? 'end-win' : 'end-lose';
  $('end-reason').textContent = reason;
  $('end-stats').innerHTML =
    `Situs dipetakan: <b>${done}/${total}</b> &nbsp;·&nbsp; ` +
    `Resource ditambang: <b>${state.resourcesMined}u</b> &nbsp;·&nbsp; ` +
    `Waktu misi: <b>${formatMissionTime(state.log.elapsed)}</b> &nbsp;·&nbsp; ` +
    `Skor akhir: <b>${state.score}</b>`;
  $('end-log').innerHTML = state.log.entries
    .map((e) => `<div class="log-line log-${e.kind}"><span class="log-time">${e.time}</span> ${escapeHtml(e.text)}</div>`)
    .join('');
  $('screen-end').classList.remove('hidden');
  $('screen-pause').classList.add('hidden');
  $('screen-map').classList.add('hidden');
  addLog(state.log, won ? 'Misi selesai. Sektor Arunika terpetakan penuh.' : `Misi gagal: ${reason}`, 'system');
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// --- Staging screenshot deterministik (?shot=start|play|end&seed=N) --------
function stageShot(state, shot) {
  const home = state.universe.sites.find((s) => s.id === 'home');
  if (shot === 'start') {
    // Layar judul di atas sektor yang sudah tergambar; log berisi briefing.
    state.screen = 'menu';
    addLog(state.log, 'Briefing: petakan 8 situs sektor Arunika, lalu pulang.', 'system');
    addLog(state.log, 'Peringatan: badai matahari berkala. Cari bayangan planet.', 'danger');
    state.camera.x = 0;
    state.camera.y = 0;
    return;
  }
  if (shot === 'play') {
    startMission(state);
    // Kapal parkir di orbit planet pertama, scan baru saja ditembakkan.
    const target = state.universe.sites.find((s) => s.kind === 'planet') || state.universe.sites[1];
    state.ship.x = target.x - target.radius - 150;
    state.ship.y = target.y - 40;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.angle = 0;
    state.ship.fuel = 78;
    state.cargo.helium3 = 24;
    state.cargo.titanium = 12;
    state.cargo.ice = 8;
    target.revealed = true;
    target.visited = true;
    state.sitesMapped = 1;
    const second = state.universe.sites.find((s) => s !== target && s.kind !== 'station');
    if (second) second.revealed = true;
    addLog(state.log, `${target.name} dipetakan — ${target.flavor}`, 'discovery');
    addLog(state.log, `Scan: ${second ? second.name : 'situs'} terdeteksi, ${second ? scanEstimate(second, 420) : '—'}`, 'scan');
    addLog(state.log, 'Mining: Helium-3 24u dimuat ke kargo.', 'mining');
    addLog(state.log, 'Nav: set target ke planet berikutnya, hemat fuel via slingshot.', 'info');
    fireScan(state.scanner, state.ship, state.universe, state.now, false, null);
    state.scanner.cooldownUntil = 0; // boleh scan ulang (untuk foto pulse)
    state.navTarget = { x: second ? second.x : target.x, y: second ? second.y : target.y };
    updateObjective(state);
    return;
  }
  if (shot === 'end') {
    startMission(state);
    // Misi menang: semua situs terpetakan, log lengkap, kembali ke stasiun.
    for (const s of state.universe.explorableSites()) {
      s.visited = true;
      s.revealed = true;
    }
    state.sitesMapped = state.universe.explorableSites().length;
    state.resourcesMined = 214;
    state.cargo.helium3 = 46;
    state.cargo.titanium = 38;
    state.cargo.ice = 21;
    state.cargo.artifact = 2;
    state.ship.fuel = 34;
    state.ship.x = home.x + 150;
    state.ship.y = home.y + 40;
    state.log.elapsed = 742;
    addLog(state.log, 'Karst dipetakan — Planet desert. Deposit Titanium kaya.', 'discovery');
    addLog(state.log, 'Nusa dipetakan — Planet ocean. Deposit Es Air kaya.', 'discovery');
    addLog(state.log, 'Anomali Sinyal dipetakan — Sinyal berulang 7 detik.', 'discovery');
    addLog(state.log, 'Sinyal anomali menunjuk koordinat baru: Anomali Senyap di sektor jauh!', 'discovery');
    addLog(state.log, 'Mining: Titanium 46u dimuat ke kargo.', 'mining');
    addLog(state.log, 'Badai matahari! Berlindung di bayangan Mahameru.', 'danger');
    addLog(state.log, 'Tukar resource di stasiun: +38 fuel, hull pulih.', 'info');
    addLog(state.log, 'Semua situs terpetakan. Kembali ke stasiun induk.', 'system');
    endMission(state, true, 'Seluruh sektor terpetakan dan KSV Arunika kembali ke stasiun induk dengan selamat.');
    return;
  }
}

function startMission(state) {
  state.screen = 'playing';
  $('screen-start').classList.add('hidden');
  $('screen-end').classList.add('hidden');
  $('screen-pause').classList.add('hidden');
  $('screen-map').classList.add('hidden');
  unlockAudio(state.audio);
  if (state.log.entries.length === 0) {
    addLog(state.log, 'Misi dimulai. KSV Arunika meninggalkan stasiun induk.', 'system');
    addLog(state.log, 'Tahan Q untuk scan. Dekati planet lalu tekan E untuk menambang.', 'info');
  }
  updateObjective(state);
}

function toggleMap(state) {
  if (state.screen === 'map') {
    state.screen = 'playing';
    $('screen-map').classList.add('hidden');
  } else if (state.screen === 'playing') {
    state.screen = 'map';
    $('screen-map').classList.remove('hidden');
  }
}

function togglePause(state) {
  if (state.screen === 'playing') {
    state.screen = 'paused';
    $('screen-pause').classList.remove('hidden');
    setThrustHum(state.audio, false);
  } else if (state.screen === 'paused') {
    state.screen = 'playing';
    $('screen-pause').classList.add('hidden');
  }
}

// --- HUD ------------------------------------------------------------------
function updateHud(state) {
  const ship = state.ship;
  $('fuel-fill').style.width = `${Math.max(0, ship.fuel)}%`;
  $('fuel-num').textContent = `${ship.fuel.toFixed(0)} / ${CONFIG.fuelMax}`;
  $('fuel-fill').classList.toggle('low', ship.fuel < 25);
  $('hull-fill').style.width = `${Math.max(0, ship.hull)}%`;
  $('hull-num').textContent = `${ship.hull.toFixed(0)} / ${CONFIG.hullMax}`;
  $('hull-fill').classList.toggle('low', ship.hull < 30);
  $('clock').textContent = formatMissionTime(state.log.elapsed);
  $('res-he').textContent = `${state.cargo.helium3}u`;
  $('res-ti').textContent = `${state.cargo.titanium}u`;
  $('res-ice').textContent = `${state.cargo.ice}u`;
  $('res-art').textContent = `${state.cargo.artifact}`;
  $('score').textContent = `${computeScore(state)}`;

  // Tombol aksi + hint kontrol hanya relevan saat bermain.
  const inGame = state.screen === 'playing';
  $('touch-buttons').style.display = inGame ? 'flex' : 'none';
  $('controls-hint').style.display = inGame ? 'block' : 'none';
  // Objektif disembunyikan di menu (kartu judul menutupinya).
  $('objective').style.display = state.screen === 'menu' ? 'none' : 'block';

  // Panel log: 6 baris terakhir.
  const lines = lastLogEntries(state.log, 6)
    .map((e) => `<div class="log-line log-${e.kind}"><span class="log-time">${e.time}</span> ${escapeHtml(e.text)}</div>`)
    .join('');
  $('log-lines').innerHTML = lines;

  // Peringatan badai.
  const banner = $('storm-banner');
  if (state.hazards.stormActive) {
    banner.textContent = '⚠ BADAI MATAHARI — CARI BAYANGAN PLANET!';
    banner.classList.remove('hidden');
    banner.classList.add('storm-active');
  } else if (state.hazards.stormWarnAt !== null) {
    const left = Math.max(0, Math.ceil(state.hazards.nextStormAt - state.log.elapsed));
    banner.textContent = `⚠ BADAI MATAHARI DALAM ${left} DETIK — MENUJU BAYANGAN PLANET`;
    banner.classList.remove('hidden');
    banner.classList.remove('storm-active');
  } else {
    banner.classList.add('hidden');
  }

  // Prompt kontekstual (E / Q).
  const prompt = $('interact-prompt');
  if (state.screen === 'playing') {
    const home = state.universe.sites.find((s) => s.id === 'home');
    const nearHome = Math.hypot(ship.x - home.x, ship.y - home.y) - home.radius < CONFIG.tradeRange;
    const nearSite = nearestSiteInRange(ship, state.universe, CONFIG.mineRange);
    if (nearHome && totalCargo(state.cargo) > 0) {
      prompt.textContent = '[E] TUKAR RESOURCE DI STASIUN — fuel & perbaikan hull';
      prompt.classList.remove('hidden');
    } else if (nearSite && nearSite.id !== 'home' && !nearSite.mined && nearSite.deposit > 0) {
      prompt.textContent = `[E] TAMBANG ${nearSite.name.toUpperCase()} — ${CONFIG.resourceNames[nearSite.resource]} ${nearSite.deposit}u`;
      prompt.classList.remove('hidden');
    } else if (ship.mining) {
      prompt.textContent = 'MENAMBANG… TETAP DIAM';
      prompt.classList.remove('hidden');
    } else {
      prompt.classList.add('hidden');
    }
  } else {
    prompt.classList.add('hidden');
  }

  // Kompas ke target aktif (situs terungkap terdekat yang belum dikunjungi).
  const compass = $('compass');
  const next = revealedSitesSorted(ship, state.universe).find(({ site }) => !site.visited);
  if (next && state.screen === 'playing') {
    const dx = next.site.x - ship.x;
    const dy = next.site.y - ship.y;
    const deg = Math.round((Math.atan2(dy, dx) * 180) / Math.PI);
    const arrow = deg >= -45 && deg < 45 ? '→' : deg >= 45 && deg < 135 ? '↓' : deg >= 135 || deg < -135 ? '←' : '↑';
    compass.textContent = `${arrow} ${next.site.name.toUpperCase()} — ${Math.round(next.dist)}u`;
    compass.classList.remove('hidden');
  } else {
    compass.classList.add('hidden');
  }

  // Minimap selalu digambar (juga di menu: sektor terlihat sejak judul).
  drawMinimap($('minimap'), state);
  if (state.screen === 'map') {
    drawFullMap($('fullmap'), state);
  }
}

// --- Loop utama -------------------------------------------------------------
function main() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = seedFromUrl();
  const state = buildState(seed);

  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const minimap = $('minimap');
  minimap.width = CONFIG.minimapSize;
  minimap.height = CONFIG.minimapSize;
  const fullmap = $('fullmap');

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const size = Math.min(window.innerWidth - 60, 860);
    fullmap.width = size;
    fullmap.height = Math.round(size * 0.72);
  }
  window.addEventListener('resize', resize);
  resize();

  bindInput(state.input, canvas, {
    onClick: (cx, cy) => {
      if (state.screen !== 'playing') return;
      // Klik = nav target: konversi layar -> dunia.
      const rect = canvas.getBoundingClientRect();
      const wx = state.camera.x + (cx - rect.left - canvas.width / 2) / state.camera.zoom;
      const wy = state.camera.y + (cy - rect.top - canvas.height / 2) / state.camera.zoom;
      state.navTarget = { x: wx, y: wy };
      addLog(state.log, `Nav target diset: ${Math.round(wx)}, ${Math.round(wy)}.`, 'info');
    },
    onEnter: () => {
      if (state.screen === 'menu') startMission(state);
    },
  });

  $('btn-start').addEventListener('click', () => startMission(state));
  $('btn-resume').addEventListener('click', () => togglePause(state));
  $('btn-restart').addEventListener('click', () => window.location.reload());
  $('btn-restart-2').addEventListener('click', () => window.location.reload());
  $('btn-map-close').addEventListener('click', () => toggleMap(state));
  $('btn-brake').addEventListener('mousedown', () => { state.input.brake = true; });
  $('btn-brake').addEventListener('mouseup', () => { state.input.brake = false; });
  $('btn-scan').addEventListener('click', () => { state.input.scanPressed = true; });
  $('btn-mine').addEventListener('click', () => { state.input.interactPressed = true; });

  // Handle debug untuk playtest lokal (bukan bagian gameplay).
  window.__arunika = {
    state,
    start: () => startMission(state),
    setFuel: (v) => { state.ship.fuel = v; },
    setHull: (v) => { state.ship.hull = v; },
    teleport: (x, y) => { state.ship.x = x; state.ship.y = y; state.ship.vx = 0; state.ship.vy = 0; },
    scan: () => fireScan(state.scanner, state.ship, state.universe, state.now, false, (site, d) => {
      addLog(state.log, `Scan: ${site.name} — ${site.kind}, ${scanEstimate(site, d)}.`, 'scan');
    }),
  };

  if (shot) stageShot(state, shot);
  else updateObjective(state);

  let last = performance.now();
  function frame(nowMs) {
    const dt = Math.min(0.05, (nowMs - last) / 1000);
    last = nowMs;
    state.now = nowMs / 1000;

    const input = state.input;

    // Jeda bisa di-toggle dari playing DAN dari paused (tombol P / Esc).
    if (input.pausePressed && (state.screen === 'playing' || state.screen === 'paused')) {
      togglePause(state);
    }

    if (state.screen === 'menu') {
      // Kamera melayang pelan di atas sektor sebagai latar judul.
      state.camera.x = Math.cos(state.now * 0.05) * 900;
      state.camera.y = Math.sin(state.now * 0.04) * 700;
      stepScanner(state.scanner, state.now);
    }

    if (state.screen === 'playing' || state.screen === 'map') {
      // Toggle peta (M). Jeda (P) sudah ditangani di atas.
      if (input.mapPressed) toggleMap(state);

      if (state.screen === 'playing') {
        state.log.elapsed += dt;

        // Scan (Q / klik kanan / tombol SCAN).
        if (input.scanPressed || input.rightClick) {
          const newly = fireScan(state.scanner, state.ship, state.universe, state.now, false, (site, d) => {
            addLog(state.log, `Scan: ${site.name} — ${site.kind}, ${scanEstimate(site, d)}.`, 'scan');
          });
          if (newly.length > 0 || state.ship.fuel >= CONFIG.scanFuelCost) playScan(state.audio);
        }

        // Interaksi (E / tombol): tambang atau tukar di stasiun.
        if (input.interactPressed) {
          const home = state.universe.sites.find((s) => s.id === 'home');
          const nearHome = Math.hypot(state.ship.x - home.x, state.ship.y - home.y) - home.radius < CONFIG.tradeRange;
          if (nearHome && totalCargo(state.cargo) > 0) {
            const result = tradeAtStation(state.ship, state.cargo);
            if (result) {
              addLog(state.log, `Tukar resource di stasiun: +${result.fuelGained} fuel, +${result.hullGained} hull.`, 'info');
              playDiscovery(state.audio);
            }
          } else {
            const site = nearestSiteInRange(state.ship, state.universe, CONFIG.mineRange);
            if (site && site.id !== 'home' && startMining(state.ship, site)) {
              addLog(state.log, `Menambang ${site.name}…`, 'mining');
            }
          }
        }

        // Fisika kapal.
        const physEvents = stepShip(state.ship, input, state.universe, dt, state.now);
        for (const ev of physEvents) {
          if (ev.type === 'asteroidHit') {
            addLog(state.log, `Tabrakan asteroid! Hull -${ev.damage}.`, 'danger');
            playThud(state.audio);
            burstParticles(state, state.ship.x, state.ship.y, '#ff9a3d', 18);
          } else if (ev.type === 'starHeat') {
            addLog(state.log, 'Terlalu dekat bintang! Hull terbakar.', 'danger');
          }
        }

        // Mining berjalan.
        if (state.ship.mining) {
          const result = stepMining(state.ship, state.cargo, dt);
          if (result && result.done) {
            state.resourcesMined += result.amount;
            addLog(
              state.log,
              `Mining selesai: ${CONFIG.resourceNames[result.site.resource]} ${result.amount}u dari ${result.site.name}.`,
              'mining',
            );
            playDiscovery(state.audio);
            burstParticles(state, state.ship.x, state.ship.y, '#7dff9a', 20);
            markVisited(state, result.site);
          } else if (result && result.cancelled) {
            addLog(state.log, 'Mining batal — kapal menjauh dari situs.', 'info');
          }
        }

        // Bahaya: badai + asteroid.
        const hazEvents = stepHazards(state.hazards, state.universe, state.log.elapsed, dt);
        for (const ev of hazEvents) {
          if (ev.type === 'stormWarn') {
            addLog(state.log, `Peringatan: badai matahari dalam ${ev.seconds} detik! Cari bayangan planet.`, 'danger');
            playAlarm(state.audio);
          } else if (ev.type === 'stormStart') {
            addLog(state.log, 'Badai matahari melanda sektor!', 'danger');
          } else if (ev.type === 'stormEnd') {
            addLog(state.log, 'Badai mereda. Sektor aman untuk sementara.', 'info');
          }
        }
        const stormDrain = stormDamagePerSecond(state.hazards, state.ship, state.universe);
        if (stormDrain > 0) {
          state.ship.hull = Math.max(0, state.ship.hull - stormDrain * dt);
          if (Math.floor(state.log.elapsed * 2) !== Math.floor((state.log.elapsed - dt) * 2)) {
            addLog(state.log, 'Radiasi badai merusak hull! Cari bayangan planet.', 'danger');
          }
        }

        // Partikel thruster.
        if (state.ship.thrusting && state.ship.fuel > 0) {
          const back = state.ship.angle + Math.PI;
          state.particles.push({
            x: state.ship.x + Math.cos(back) * 14,
            y: state.ship.y + Math.sin(back) * 14,
            vx: Math.cos(back) * 60 + (Math.random() - 0.5) * 30,
            vy: Math.sin(back) * 60 + (Math.random() - 0.5) * 30,
            life: 0.5,
            maxLife: 0.5,
            size: 2 + Math.random() * 2,
            color: '#ffb347',
          });
        }
        setThrustHum(state.audio, state.ship.thrusting && state.ship.fuel > 0);

        // Kunjungan: kapal cukup dekat = situs dipetakan.
        for (const site of state.universe.explorableSites()) {
          if (site.hidden && !site.revealed) continue;
          const d = Math.hypot(state.ship.x - site.x, state.ship.y - site.y);
          if (d < site.radius + 150) markVisited(state, site);
        }

        // Kamera mengikuti kapal dengan halus.
        state.camera.x += (state.ship.x - state.camera.x) * Math.min(1, dt * 4);
        state.camera.y += (state.ship.y - state.camera.y) * Math.min(1, dt * 4);

        // Menang: peta lengkap + kembali ke stasiun induk.
        const total = state.universe.explorableSites().length;
        const done = state.universe.explorableSites().filter((s) => s.visited).length;
        const home = state.universe.sites.find((s) => s.id === 'home');
        if (done >= total && Math.hypot(state.ship.x - home.x, state.ship.y - home.y) - home.radius < CONFIG.tradeRange) {
          endMission(state, true, 'Seluruh sektor terpetakan dan KSV Arunika kembali ke stasiun induk dengan selamat.');
        }

        // Kalah: hull habis.
        if (state.ship.hull <= 0) {
          endMission(state, false, state.ship.fuel <= 0
            ? 'Fuel habis di antariksa dalam, hull runtuh sebelum bantuan tiba.'
            : 'Hull KSV Arunika hancur. Kapal hilang di sektor Arunika.');
        }

        // Nav target tercapai?
        if (state.navTarget) {
          const d = Math.hypot(state.ship.x - state.navTarget.x, state.ship.y - state.navTarget.y);
          if (d < 60) state.navTarget = null;
        }
      }
    }

    // Partikel selalu maju (juga di menu, untuk latar hidup).
    state.particles = state.particles.filter((p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      return p.life > 0;
    });
    stepScanner(state.scanner, state.now);

    drawWorld(ctx, { w: canvas.width, h: canvas.height }, state);
    updateHud(state);
    clearEdges(input);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

document.addEventListener('DOMContentLoaded', main);
