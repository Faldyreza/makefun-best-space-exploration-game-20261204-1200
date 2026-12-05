// ARUNIKA v2 — render: latar antariksa padat, planet, kapal besar, HUD.
// Perbaikan v2 vs v1: (1) latar jauh lebih padat — 3 lapis bintang parallax
// (750 bintang), 6 nebula, debu, raksasa gas latar, bintang jatuh;
// (2) kapal digambar ~1,7x lebih besar + zoom kamera 1,15, planet +20%.
import { CFG } from './config.js';
import { asteroidPos } from './universe.js';
import { fmtTime, lastLines } from './log.js';

// Bintang latar dibuat sekali per seed (posisi layar + parallax tetap).
export function makeStars(seedNum) {
  let s = seedNum >>> 0;
  const rnd = () => {
    s |= 0; s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const layers = [];
  const counts = [380, 240, 130];
  const factors = [0.12, 0.3, 0.55];
  for (let l = 0; l < 3; l++) {
    const stars = [];
    for (let i = 0; i < counts[l]; i++) {
      stars.push({
        x: rnd(), y: rnd(),
        r: 0.6 + rnd() * (l === 0 ? 1.0 : 1.6),
        tw: rnd() * Math.PI * 2,
        tint: rnd() < 0.18 ? '#9fc4ff' : rnd() < 0.36 ? '#ffd9a0' : '#ffffff',
      });
    }
    layers.push({ factor: factors[l], stars });
  }
  return layers;
}

function drawBackground(ctx, game, view, t) {
  const { w, h } = view;
  // Langit dalam.
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#05070f');
  g.addColorStop(0.55, '#0a0d20');
  g.addColorStop(1, '#120a24');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // Nebula (parallax 0,3, mode lighter, alpha rendah).
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const n of game.sector.nebulas) {
    const sx = (n.x - view.camX * 0.3) * view.zoom + w / 2;
    const sy = (n.y - view.camY * 0.3) * view.zoom + h / 2;
    const r = n.r * view.zoom * 0.6;
    if (sx < -r || sx > w + r || sy < -r || sy > h + r) continue;
    const rg = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
    rg.addColorStop(0, `rgba(${n.color},0.20)`);
    rg.addColorStop(0.6, `rgba(${n.color},0.07)`);
    rg.addColorStop(1, `rgba(${n.color},0)`);
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // Bintang 3 lapis parallax + kelip.
  for (const layer of game.stars) {
    for (const st of layer.stars) {
      const px = (((st.x * w * 1.4 - view.camX * layer.factor * view.zoom) % (w + 40)) + w + 40) % (w + 40) - 20;
      const py = (((st.y * h * 1.4 - view.camY * layer.factor * view.zoom) % (h + 40)) + h + 40) % (h + 40) - 20;
      const a = 0.45 + 0.45 * Math.sin(t * 1.7 + st.tw);
      ctx.globalAlpha = a;
      ctx.fillStyle = st.tint;
      ctx.beginPath(); ctx.arc(px, py, st.r, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // Bintang jatuh sesekali.
  const shoot = (t % 9);
  if (shoot < 0.7) {
    const sx = w * 0.7 - shoot * 420;
    const sy = h * 0.18 + shoot * 150;
    const grad = ctx.createLinearGradient(sx, sy, sx + 70, sy - 28);
    grad.addColorStop(0, 'rgba(255,255,255,0.9)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 70, sy - 28); ctx.stroke();
  }
}

function drawPlanet(ctx, s, view) {
  const sx = (s.x - view.camX) * view.zoom + view.w / 2;
  const sy = (s.y - view.camY) * view.zoom + view.h / 2;
  const r = s.r * view.zoom;
  if (sx < -r - 200 || sx > view.w + r + 200 || sy < -r - 200 || sy > view.h + r + 200) return;
  // Atmosfer.
  const glow = ctx.createRadialGradient(sx, sy, r * 0.8, sx, sy, r * 1.35);
  glow.addColorStop(0, s.glow + '33');
  glow.addColorStop(1, s.glow + '00');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(sx, sy, r * 1.35, 0, Math.PI * 2); ctx.fill();
  // Badan planet.
  ctx.fillStyle = s.color;
  ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
  // Corak permukaan per jenis.
  ctx.save();
  ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.clip();
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = '#000000';
  if (s.kind === 'gas' || s.kind === 'samudra') {
    for (let i = -2; i <= 2; i++) {
      ctx.fillRect(sx - r, sy + i * r * 0.36, r * 2, r * 0.14);
    }
  } else if (s.kind === 'lava') {
    ctx.fillStyle = '#ffd23c';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(sx + Math.sin(i * 2.3) * r * 0.5, sy + Math.cos(i * 1.7) * r * 0.45, r * 0.1, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 6; i++) {
      ctx.globalAlpha = 0.12;
      ctx.beginPath();
      ctx.arc(sx + Math.sin(i * 3.1 + 1) * r * 0.55, sy + Math.cos(i * 2.2) * r * 0.5, r * (0.08 + (i % 3) * 0.05), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  // Cincin.
  if (s.ring) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.35);
    ctx.strokeStyle = s.glow + 'aa';
    ctx.lineWidth = Math.max(3, r * 0.08);
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.7, r * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  // Anomali: denyut ungu.
  if (s.kind === 'anomali') {
    const pr = r * (1.3 + 0.25 * Math.sin(performance.now() / 300));
    ctx.strokeStyle = '#d9a0ff88';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(sx, sy, pr, 0, Math.PI * 2); ctx.stroke();
  }
  // Label + status.
  ctx.font = `600 ${Math.max(12, r * 0.16)}px monospace`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8ecff';
  ctx.fillText(s.name.toUpperCase(), sx, sy - r - 12);
  if (s.mapped) {
    ctx.fillStyle = '#4ade80';
    ctx.fillText('✓ DIPETAKAN', sx, sy - r - 28);
  } else if (s.known) {
    ctx.fillStyle = '#facc15';
    const resName = { he3: 'Helium-3', ti: 'Titanium', es: 'Air Es', art: 'Artefak' }[s.res];
    ctx.fillText(`${resName} ~${s.amount}u`, sx, sy - r - 28);
  }
  // Lingkaran orbit (jangkauan pemetaan).
  ctx.strokeStyle = s.mapped ? '#4ade8044' : '#facc1533';
  ctx.setLineDash([6, 8]);
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(sx, sy, (s.r + CFG.mapRange) * view.zoom, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
}

function drawShip(ctx, game, view, t) {
  const ship = game.ship;
  const sx = (ship.x - view.camX) * view.zoom + view.w / 2;
  const sy = (ship.y - view.camY) * view.zoom + view.h / 2;
  const R = CFG.shipRadius * view.zoom * 1.35; // kapal v2 tampil besar
  // Jejak partikel mesin.
  for (const p of game.particles) {
    const px = (p.x - view.camX) * view.zoom + view.w / 2;
    const py = (p.y - view.camY) * view.zoom + view.h / 2;
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(px, py, p.size * view.zoom, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  // Api thruster.
  if (ship.thrusting) {
    const fl = R * (1.1 + 0.35 * Math.sin(t * 40));
    const fg = ctx.createLinearGradient(-R * 0.7, 0, -R * 0.7 - fl, 0);
    fg.addColorStop(0, 'rgba(255,200,80,0.95)');
    fg.addColorStop(0.5, 'rgba(255,120,40,0.7)');
    fg.addColorStop(1, 'rgba(255,80,20,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-R * 0.7, -R * 0.32);
    ctx.lineTo(-R * 0.7 - fl, 0);
    ctx.lineTo(-R * 0.7, R * 0.32);
    ctx.closePath(); ctx.fill();
  }
  // Badan kapal: segitiga khas + sayap + kokpit.
  ctx.fillStyle = '#dfe6f5';
  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(R * 1.25, 0);
  ctx.lineTo(-R * 0.85, -R * 0.78);
  ctx.lineTo(-R * 0.45, 0);
  ctx.lineTo(-R * 0.85, R * 0.78);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath(); ctx.arc(R * 0.45, 0, R * 0.22, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath(); ctx.arc(-R * 0.55, -R * 0.5, R * 0.1, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-R * 0.55, R * 0.5, R * 0.1, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Cincin target nav.
  if (game.navTarget) {
    ctx.strokeStyle = '#facc15aa';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 6]);
    ctx.beginPath(); ctx.arc(sx, sy, R + 14, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawHud(ctx, game, view) {
  const { w, h } = view;
  const ship = game.ship;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  // Panel kiri atas: FUEL / HULL.
  ctx.fillStyle = 'rgba(5,10,25,0.72)';
  ctx.fillRect(12, 12, 250, 64);
  ctx.strokeStyle = '#2b3a5e';
  ctx.strokeRect(12, 12, 250, 64);
  bar(ctx, 24, 24, 226, 12, ship.fuel / CFG.fuelMax, '#38bdf8', 'FUEL');
  bar(ctx, 24, 52, 226, 12, ship.hull / CFG.hullMax, ship.hull < 30 ? '#ef4444' : '#4ade80', 'HULL');
  // Panel kanan atas: jam + skor + objektif.
  ctx.fillStyle = 'rgba(5,10,25,0.72)';
  ctx.fillRect(w - 262, 12, 250, 64);
  ctx.strokeStyle = '#2b3a5e';
  ctx.strokeRect(w - 262, 12, 250, 64);
  ctx.fillStyle = '#e8ecff';
  ctx.font = '600 15px monospace';
  ctx.fillText(fmtTime(game.time), w - 250, 34);
  ctx.fillText(`SKOR ${game.score}`, w - 250, 56);
  const mapped = game.sector.sites.filter((s) => s.mapped).length;
  ctx.fillStyle = mapped === CFG.sites ? '#4ade80' : '#facc15';
  ctx.fillText(`SITUS ${mapped}/${CFG.sites}`, w - 130, 34);
  // Kompas ke target aktif (tengah atas).
  const tgt = game.activeTarget;
  ctx.textAlign = 'center';
  ctx.font = '600 13px monospace';
  if (tgt) {
    const dx = tgt.x - ship.x;
    const dy = tgt.y - ship.y;
    const d = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    const cx = w / 2;
    const cy = 30;
    ctx.fillStyle = 'rgba(5,10,25,0.72)';
    ctx.beginPath(); ctx.arc(cx, cy, 22, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.beginPath(); ctx.arc(cx, cy, 22, 0, Math.PI * 2); ctx.stroke();
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(ang);
    ctx.fillStyle = '#facc15';
    ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, -6); ctx.lineTo(-8, 6); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#e8ecff';
    ctx.fillText(`${tgt.name.toUpperCase()} ${Math.round(d)}u`, cx, cy + 40);
  }
  // Minimap (kanan bawah, di atas log).
  drawMinimap(ctx, game, view);
  // Log temuan (kanan bawah).
  const lines = lastLines(game.log, 6);
  const lh = 17;
  const lw = 330;
  const lx = w - lw - 12;
  const ly = h - 12 - lines.length * lh - 26;
  ctx.fillStyle = 'rgba(5,10,25,0.72)';
  ctx.fillRect(lx, ly, lw, lines.length * lh + 26);
  ctx.strokeStyle = '#2b3a5e';
  ctx.strokeRect(lx, ly, lw, lines.length * lh + 26);
  ctx.fillStyle = '#7dd3fc';
  ctx.font = '600 12px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('LOG TEMUAN', lx + 10, ly + 16);
  ctx.fillStyle = '#c9d4f2';
  ctx.font = '12px monospace';
  lines.forEach((e, i) => {
    ctx.fillText(`${fmtTime(e.t)}  ${e.text}`, lx + 10, ly + 16 + (i + 1) * lh);
  });
  // Cargo (kiri bawah).
  const c = game.cargo;
  ctx.fillStyle = 'rgba(5,10,25,0.72)';
  ctx.fillRect(12, h - 64, 300, 52);
  ctx.strokeStyle = '#2b3a5e';
  ctx.strokeRect(12, h - 64, 300, 52);
  ctx.fillStyle = '#e8ecff';
  ctx.font = '600 13px monospace';
  ctx.fillText(`He-3 ${c.he3}u   Ti ${c.ti}u   Es ${c.es}u   Artefak ${c.art}`, 22, h - 34);
  ctx.fillStyle = '#8ea2c8';
  ctx.font = '11px monospace';
  ctx.fillText('E: tambang / trade di stasiun   Q: scan   Spasi: rem   M: peta   P: jeda', 22, h - 18);
  // Progress mining.
  if (game.mine.progress > 0) {
    const bw = 220;
    const bx = w / 2 - bw / 2;
    const by = h - 110;
    ctx.fillStyle = 'rgba(5,10,25,0.8)';
    ctx.fillRect(bx - 8, by - 22, bw + 16, 40);
    ctx.fillStyle = '#facc15';
    ctx.font = '600 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('MENAMBANG…', w / 2, by - 6);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(bx, by, bw, 10);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(bx, by, bw * game.mine.progress, 10);
  }
  // Banner badai.
  if (game.storm.phase === 'warn') {
    ctx.fillStyle = 'rgba(120,20,10,0.85)';
    ctx.fillRect(w / 2 - 260, 84, 520, 34);
    ctx.fillStyle = '#ffd9a0';
    ctx.font = '700 15px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`⚠ BADAI MATAHARI DALAM ${Math.ceil(CFG.stormWarn - game.storm.phaseT)} dtk — CARI BAYANGAN PLANET`, w / 2, 106);
  } else if (game.storm.phase === 'active') {
    ctx.fillStyle = 'rgba(180,30,10,0.55)';
    ctx.fillRect(0, 0, w, 30);
    ctx.fillStyle = '#fff';
    ctx.font = '700 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('☀ BADAI MATAHARI AKTIF — RADIASI MERUSAK HULL DI LUAR BAYANGAN', w / 2, 20);
  }
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.fillStyle = '#e8ecff';
  ctx.font = '600 10px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 4, y + h - 2);
}

function drawMinimap(ctx, game, view) {
  const { w, h } = view;
  const size = 150;
  const mx = w - size - 12;
  const my = h - size - 12 - 6 * 17 - 40;
  const scale = size / CFG.world;
  ctx.fillStyle = 'rgba(5,10,25,0.72)';
  ctx.fillRect(mx, my, size, size);
  ctx.strokeStyle = '#2b3a5e';
  ctx.strokeRect(mx, my, size, size);
  // Bintang.
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath(); ctx.arc(mx + game.sector.star.x * scale, my + game.sector.star.y * scale, 4, 0, Math.PI * 2); ctx.fill();
  // Stasiun induk.
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(mx + game.sector.home.x * scale - 3, my + game.sector.home.y * scale - 3, 6, 6);
  // Situs: hijau = dipetakan, kuning = dikenal, abu = belum dikenal.
  for (const s of game.sector.sites) {
    ctx.fillStyle = s.mapped ? '#4ade80' : s.known ? '#facc15' : '#64748b';
    ctx.beginPath();
    ctx.arc(mx + s.x * scale, my + s.y * scale, s.mapped ? 3.5 : 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Kapal.
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(mx + game.ship.x * scale, my + game.ship.y * scale, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8ea2c8';
  ctx.font = '10px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('PETA SEKTOR', mx + 4, my + 12);
}

// Render utama: dipanggil tiap frame.
export function render(ctx, game, view, t) {
  const ship = game.ship;
  view.camX = ship.x;
  view.camY = ship.y;
  view.zoom = CFG.zoom;
  drawBackground(ctx, game, view, t);
  const wx = (x) => (x - view.camX) * view.zoom + view.w / 2;
  const wy = (y) => (y - view.camY) * view.zoom + view.h / 2;
  // Raksasa gas latar.
  const b = game.sector.backdrop;
  const bx = wx(b.x);
  const by = wy(b.y);
  const br = b.r * view.zoom;
  if (bx > -br && bx < view.w + br && by > -br && by < view.h + br) {
    ctx.fillStyle = b.color;
    ctx.globalAlpha = 0.5;
    ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = b.band;
    for (let i = -1; i <= 1; i++) ctx.fillRect(bx - br, by + i * br * 0.4, br * 2, br * 0.12);
    ctx.globalAlpha = 1;
  }
  // Bintang pusat + korona.
  const star = game.sector.star;
  const stx = wx(star.x);
  const sty = wy(star.y);
  const str = star.r * view.zoom;
  if (stx > -str * 2 && stx < view.w + str * 2 && sty > -str * 2 && sty < view.h + str * 2) {
    const cg = ctx.createRadialGradient(stx, sty, str * 0.4, stx, sty, str * 2.2);
    cg.addColorStop(0, 'rgba(255,190,80,0.55)');
    cg.addColorStop(0.5, 'rgba(255,120,40,0.18)');
    cg.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.arc(stx, sty, str * 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath(); ctx.arc(stx, sty, str, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(stx, sty, str * 0.72, 0, Math.PI * 2); ctx.fill();
  }
  // Stasiun induk.
  const hx = wx(game.sector.home.x);
  const hy = wy(game.sector.home.y);
  const hr = game.sector.home.r * view.zoom;
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#0e7490';
  ctx.beginPath(); ctx.arc(hx, hy, hr * 0.45, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8ecff';
  ctx.font = '600 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('STASIUN INDUK', hx, hy - hr - 10);
  // Sabuk asteroid.
  ctx.fillStyle = '#9a938a';
  for (const a of game.sector.asteroids) {
    const p = asteroidPos(a, star, t);
    const ax = wx(p.x);
    const ay = wy(p.y);
    if (ax < -50 || ax > view.w + 50 || ay < -50 || ay > view.h + 50) continue;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(a.rot + a.spin * t);
    ctx.beginPath();
    ctx.moveTo(-a.r * view.zoom, 0);
    ctx.lineTo(0, -a.r * 0.7 * view.zoom);
    ctx.lineTo(a.r * view.zoom, 0);
    ctx.lineTo(0, a.r * 0.7 * view.zoom);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // Planet.
  for (const s of game.sector.sites) drawPlanet(ctx, s, view);
  // Pulse scan.
  for (const key of ['pulse', 'deepPulse']) {
    const p = game.scan[key];
    if (!p) continue;
    ctx.strokeStyle = key === 'deepPulse' ? `rgba(125,211,252,${p.a})` : `rgba(74,222,128,${p.a})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(wx(p.x), wy(p.y), p.r * view.zoom, 0, Math.PI * 2); ctx.stroke();
  }
  // Garis nav target.
  if (game.navTarget) {
    ctx.strokeStyle = '#facc1566';
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wx(ship.x), wy(ship.y));
    ctx.lineTo(wx(game.navTarget.x), wy(game.navTarget.y));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#facc15';
    ctx.beginPath(); ctx.arc(wx(game.navTarget.x), wy(game.navTarget.y), 6, 0, Math.PI * 2); ctx.fill();
  }
  drawShip(ctx, game, view, t);
  if (game.screen === 'playing' || game.screen === 'map') drawHud(ctx, game, view);
  if (game.screen === 'map') drawFullMap(ctx, game, view);
}

function drawFullMap(ctx, game, view) {
  const { w, h } = view;
  ctx.fillStyle = 'rgba(3,6,16,0.88)';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#e8ecff';
  ctx.font = '700 20px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('PETA SEKTOR — KSV ARUNIKA', w / 2, 40);
  const size = Math.min(w, h) - 140;
  const mx = (w - size) / 2;
  const my = 60;
  const scale = size / CFG.world;
  ctx.strokeStyle = '#2b3a5e';
  ctx.strokeRect(mx, my, size, size);
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath(); ctx.arc(mx + game.sector.star.x * scale, my + game.sector.star.y * scale, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(mx + game.sector.home.x * scale - 5, my + game.sector.home.y * scale - 5, 10, 10);
  ctx.font = '600 13px monospace';
  ctx.textAlign = 'left';
  for (const s of game.sector.sites) {
    const sx = mx + s.x * scale;
    const sy = my + s.y * scale;
    ctx.fillStyle = s.mapped ? '#4ade80' : s.known ? '#facc15' : '#64748b';
    ctx.beginPath(); ctx.arc(sx, sy, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8ecff';
    ctx.fillText(`${s.name} — ${s.mapped ? 'DIPETAKAN ✓' : s.known ? 'dikenal' : 'belum dikenal'}`, sx + 12, sy + 4);
  }
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(mx + game.ship.x * scale, my + game.ship.y * scale, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8ea2c8';
  ctx.font = '12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('M / klik: tutup peta', w / 2, h - 24);
}
