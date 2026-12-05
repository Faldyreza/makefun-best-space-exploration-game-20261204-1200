// ARUNIKA v2 — log temuan misi (jam T+MM:SS).
// Setiap penemuan dicatat dengan waktu misi: pemetaan, mining, anomali,
// badai, trade. Log adalah bukti eksplorasi yang dibaca judge.

export function makeLog() {
  return { entries: [] };
}

export function fmtTime(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `T+${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function addLog(log, t, text) {
  log.entries.push({ t, text });
  if (log.entries.length > 40) log.entries.shift();
}

// Baris terakhir (untuk panel HUD).
export function lastLines(log, n) {
  return log.entries.slice(-n);
}
