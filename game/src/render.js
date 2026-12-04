// ARUNIKA — render: semua yang terlihat digambar prosedural di canvas.
// Latar bintang parallax 3 lapis + nebula gradient, bintang pusat menyala,
// planet bercincin/berpermukaan per tipe, kapal segitiga dengan api thruster
// dan jejak partikel, pulse scan, peta sektor (minimap + peta penuh).
import { CONFIG, PLANET_STYLE } from './config.js';

// Gambar satu frame dunia. ctx sudah di-resize ke ukuran layar; camera
// { x, y, zoom } mengikuti kapal.
export function drawWorld(ctx, view, state) {
  const { universe, ship, scanner, hazards, particles, navTarget } = state;
  const { w, h } = view;
  ctx.clearRect(0, 0, w, h);

  // Latar: hitam pekat luar angkasa.
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, w, h);

  const cam = state.camera;

  // Nebula (di ruang dunia, sebelum transformasi kamera penuh).
  ctx.save();
  ctx.translate(w / 2 - cam.x, h / 2 - cam.y);
  for (const n of universe.nebulae) {
    const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.radius);
    g.addColorStop(0, `rgba(${n.color},0.20)`);
    g.addColorStop(1, `rgba(${n.color},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Bintang latar parallax: lapis jauh bergerak lebih lambat dari kamera.
  const t = state.now;
  for (const s of universe.stars) {
    const factor = 0.3 + s.layer * 0.2;
    const bx = w / 2 + (s.x - cam.x) * factor * 2.2;
    const by = h / 2 + (s.y - cam.y) * factor * 2.2;
    if (bx < -10 || bx > w + 10 || by < -10 || by > h + 10) continue;
    const tw = 0.55 + 0.45 * Math.sin(t * 1.5 + s.twinkle);
    ctx.globalAlpha = tw * (0.35 + s.layer * 0.25);
    ctx.fillStyle = s.layer === 2 ? '#cfe6ff' : '#ffffff';
    ctx.fillRect(bx, by, s.size, s.size);
  }
  ctx.globalAlpha = 1;

  // Dunia (kamera).
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);

  drawStar(ctx, universe.star, t);
  drawAsteroidBelt(ctx, universe);
  for (const site of universe.sites) drawSite(ctx, site, state);
  for (const site of universe.anomalies) drawSite(ctx, site, state);

  // Pulse scan yang mengembang.
  for (const p of scanner.pulses) {
    const alpha = Math.max(0, 1 - p.radius / p.maxRadius);
    ctx.strokeStyle = `rgba(110,220,255,${0.75 * alpha})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(110,220,255,${0.25 * alpha})`;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(0, p.radius - 14), 0, Math.PI * 2);
    ctx.stroke();
  }

  // Garis nav target (klik mouse) + ETA.
  if (navTarget) {
    ctx.strokeStyle = 'rgba(255,214,90,0.85)';
    ctx.setLineDash([8, 7]);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(navTarget.x, navTarget.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd65a';
    ctx.beginPath();
    ctx.arc(navTarget.x, navTarget.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  drawParticles(ctx, particles);
  drawShip(ctx, ship, state);
  ctx.restore();

  // Vignette badai: layar memerah saat radiasi aktif.
  if (hazards.stormActive) {
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
    g.addColorStop(0, 'rgba(255,60,30,0)');
    g.addColorStop(1, 'rgba(255,60,30,0.28)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
}

function drawStar(ctx, star, t) {
  const pulse = 1 + 0.03 * Math.sin(t * 0.8);
  const r = star.radius * pulse;
  const g = ctx.createRadialGradient(star.x, star.y, 0, star.x, star.y, r * 3.2);
  g.addColorStop(0, 'rgba(255,240,180,0.95)');
  g.addColorStop(0.25, 'rgba(255,180,80,0.55)');
  g.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(star.x, star.y, r * 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(star.x, star.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffdf8a';
  ctx.beginPath();
  ctx.arc(star.x, star.y, r * 0.72, 0, Math.PI * 2);
  ctx.fill();
}

function drawAsteroidBelt(ctx, universe) {
  for (const rock of universe.asteroids) {
    const x = universe.star.x + Math.cos(rock.angle) * rock.dist;
    const y = universe.star.y + Math.sin(rock.angle) * rock.dist;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rock.rot);
    ctx.fillStyle = '#6f6a63';
    ctx.strokeStyle = '#3f3b36';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const n = 7;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rr = rock.radius * (0.75 + 0.25 * Math.sin(rock.seed * 20 + i * 2.3));
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawSite(ctx, site, state) {
  const { ship } = state;
  const hidden = site.hidden && !site.revealed;
  if (hidden) return; // anomali tersembunyi: tidak digambar sama sekali

  if (site.kind === 'station') return drawStation(ctx, site);
  if (site.kind === 'anomaly') return drawAnomaly(ctx, site, state.now);

  const style = PLANET_STYLE[site.style] || PLANET_STYLE.rock;
  const r = site.radius;

  // Cincin gas raksasa.
  if (style.ring) {
    ctx.save();
    ctx.translate(site.x, site.y);
    ctx.rotate(-0.35);
    ctx.strokeStyle = 'rgba(230,200,140,0.55)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.7, r * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(230,200,140,0.25)';
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.85, r * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Tubuh planet: gradient + pita permukaan.
  const g = ctx.createRadialGradient(site.x - r * 0.35, site.y - r * 0.35, r * 0.1, site.x, site.y, r);
  g.addColorStop(0, style.accent);
  g.addColorStop(0.55, style.surface);
  g.addColorStop(1, style.dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(site.x, site.y, r, 0, Math.PI * 2);
  ctx.fill();

  // Pita permukaan (garis lengkung samar).
  ctx.save();
  ctx.beginPath();
  ctx.arc(site.x, site.y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 5;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.arc(site.x, site.y + i * r * 0.34, r * 1.15, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.beginPath();
  ctx.ellipse(site.x - r * 0.3, site.y - r * 0.42, r * 0.5, r * 0.28, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  drawSiteLabel(ctx, site, state);
}

function drawStation(ctx, site) {
  // Stasiun induk: badan heksagonal + panel surya + lampu.
  ctx.save();
  ctx.translate(site.x, site.y);
  ctx.fillStyle = '#c8ccd4';
  ctx.strokeStyle = '#5a6270';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * 30, Math.sin(a) * 30);
    else ctx.lineTo(Math.cos(a) * 30, Math.sin(a) * 30);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Panel surya.
  ctx.fillStyle = '#2b4d8f';
  ctx.fillRect(-72, -10, 38, 20);
  ctx.fillRect(34, -10, 38, 20);
  ctx.strokeStyle = '#7fa8e8';
  ctx.lineWidth = 1;
  ctx.strokeRect(-72, -10, 38, 20);
  ctx.strokeRect(34, -10, 38, 20);
  // Lampu.
  ctx.fillStyle = '#7dff9a';
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  drawSiteLabel(ctx, site, { ship: { x: site.x, y: site.y } });
}

function drawAnomaly(ctx, site, now) {
  // Anomali: berlian ungu berdenyut + cincin.
  const pulse = 1 + 0.18 * Math.sin(now * 3);
  ctx.save();
  ctx.translate(site.x, site.y);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#b06cff';
  ctx.strokeStyle = '#e2c6ff';
  ctx.lineWidth = 2;
  const r = 20 * pulse;
  ctx.beginPath();
  ctx.rect(-r / 1.4, -r / 1.4, r * 1.4, r * 1.4);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = `rgba(176,108,255,${0.5 + 0.3 * Math.sin(now * 3)})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(site.x, site.y, 34 * pulse, 0, Math.PI * 2);
  ctx.stroke();
  drawSiteLabel(ctx, site, { ship: { x: site.x, y: site.y } });
}

// Label nama situs + status (dikunjungi / deposit). Hanya bila situs sudah
// terungkap atau cukup dekat — peta tidak membocorkan yang belum discan.
function drawSiteLabel(ctx, site, state) {
  const show = site.revealed || site.id === 'home' || site.kind === 'station';
  ctx.font = '600 13px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  if (show) {
    ctx.fillStyle = site.visited ? '#7dff9a' : site.kind === 'anomaly' ? '#d9a7ff' : '#ffd65a';
    ctx.fillText(site.name.toUpperCase(), site.x, site.y - site.radius - 12);
    if (site.visited) {
      ctx.fillStyle = '#7dff9a';
      ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
      ctx.fillText('✓ DIPETAKAN', site.x, site.y - site.radius - 28);
    }
  } else {
    // Situs belum terungkap: hanya tanda tanya samar bila kapal sudah dekat.
    const d = Math.hypot(state.ship.x - site.x, state.ship.y - site.y);
    if (d < 900) {
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillText('?', site.x, site.y - site.radius - 12);
    }
  }
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawShip(ctx, ship, state) {
  const t = state.now;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);

  // Api thruster saat thrust.
  if (ship.thrusting && ship.fuel > 0) {
    const flick = 14 + Math.random() * 10;
    const g = ctx.createLinearGradient(-12, 0, -12 - flick - 10, 0);
    g.addColorStop(0, 'rgba(255,220,120,0.95)');
    g.addColorStop(1, 'rgba(255,90,30,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-12 - flick - 8, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }

  // Invulnerability: kapal berkedip.
  if (t < ship.invulnUntil && Math.floor(t * 12) % 2 === 0) ctx.globalAlpha = 0.35;

  // Badan kapal: segitiga khas + kokpit + sayap.
  ctx.fillStyle = '#dfe6ee';
  ctx.strokeStyle = '#5a6270';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -11);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-10, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#57c8ff';
  ctx.beginPath();
  ctx.arc(6, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  // Striping oranye khas Arunika.
  ctx.strokeStyle = '#ff8a3d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-8, -8);
  ctx.lineTo(10, 0);
  ctx.moveTo(-8, 8);
  ctx.lineTo(10, 0);
  ctx.stroke();
  ctx.restore();

  // Lingkaran mining saat menambang.
  if (ship.mining) {
    const p = ship.mining.progress;
    ctx.strokeStyle = 'rgba(125,255,154,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, 30, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#7dff9a';
    ctx.font = '600 12px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`MENAMBANG ${Math.floor(p * 100)}%`, ship.x, ship.y - 40);
  }
}

// --- Peta -----------------------------------------------------------------

// Minimap di pojok: seluruh sektor dalam satu kotak kecil.
export function drawMinimap(canvas, state) {
  const ctx = canvas.getContext('2d');
  const size = canvas.width;
  const { universe, ship } = state;
  const half = CONFIG.worldSize / 2;
  const scale = size / CONFIG.worldSize;
  const toMap = (x, y) => [(x + half) * scale, (y + half) * scale];

  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = 'rgba(4,8,18,0.82)';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(120,180,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, size - 1, size - 1);

  // Bintang pusat.
  const [sx, sy] = toMap(universe.star.x, universe.star.y);
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(sx, sy, 3, 0, Math.PI * 2);
  ctx.fill();

  for (const site of universe.allSites()) {
    if (site.hidden && !site.revealed) continue;
    const [x, y] = toMap(site.x, site.y);
    if (!site.revealed && site.id !== 'home') {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
      continue;
    }
    ctx.fillStyle = site.visited ? '#7dff9a' : site.kind === 'anomaly' ? '#b06cff' : site.id === 'home' ? '#57c8ff' : '#ffd65a';
    ctx.beginPath();
    ctx.arc(x, y, site.id === 'home' ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Kapal: segitiga putih.
  const [px, py] = toMap(ship.x, ship.y);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(px, py - 5);
  ctx.lineTo(px - 4, py + 4);
  ctx.lineTo(px + 4, py + 4);
  ctx.closePath();
  ctx.fill();
}

// Peta penuh (overlay M): sektor besar dengan nama + status tiap situs.
export function drawFullMap(canvas, state) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const { universe, ship } = state;
  const half = CONFIG.worldSize / 2;
  const scale = Math.min(w, h) / CONFIG.worldSize;
  const ox = (w - CONFIG.worldSize * scale) / 2;
  const oy = (h - CONFIG.worldSize * scale) / 2;
  const toMap = (x, y) => [ox + (x + half) * scale, oy + (y + half) * scale];

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(3,6,14,0.96)';
  ctx.fillRect(0, 0, w, h);

  // Grid sektor.
  ctx.strokeStyle = 'rgba(90,140,220,0.14)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(ox + (i * CONFIG.worldSize * scale) / 8, oy);
    ctx.lineTo(ox + (i * CONFIG.worldSize * scale) / 8, oy + CONFIG.worldSize * scale);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ox, oy + (i * CONFIG.worldSize * scale) / 8);
    ctx.lineTo(ox + CONFIG.worldSize * scale, oy + (i * CONFIG.worldSize * scale) / 8);
    ctx.stroke();
  }

  const [sx, sy] = toMap(universe.star.x, universe.star.y);
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(sx, sy, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('BINTANG ARUNIKA', sx + 12, sy + 4);

  for (const site of universe.allSites()) {
    if (site.hidden && !site.revealed) continue;
    const [x, y] = toMap(site.x, site.y);
    if (!site.revealed && site.id !== 'home') {
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.font = '13px ui-monospace, Menlo, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('?', x, y + 4);
      continue;
    }
    ctx.fillStyle = site.visited ? '#7dff9a' : site.kind === 'anomaly' ? '#b06cff' : site.id === 'home' ? '#57c8ff' : '#ffd65a';
    ctx.beginPath();
    ctx.arc(x, y, site.id === 'home' ? 7 : 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '600 12px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(
      `${site.name.toUpperCase()}${site.visited ? ' ✓' : ''}`,
      x + 10,
      y + 4,
    );
    if (site.revealed && site.deposit > 0) {
      ctx.fillStyle = 'rgba(200,220,255,0.75)';
      ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
      ctx.fillText(`${CONFIG.resourceNames[site.resource]} ${site.deposit}u`, x + 10, y + 18);
    }
  }

  const [px, py] = toMap(ship.x, ship.y);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(px, py - 8);
  ctx.lineTo(px - 6, py + 6);
  ctx.lineTo(px + 6, py + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 12px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('KSV ARUNIKA', px + 10, py - 8);
}
