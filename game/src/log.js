// ARUNIKA — log temuan + jam misi. Setiap penemuan dicatat dengan stempel
// waktu misi "T+MM:SS" supaya log terbaca sebagai catatan ekspedisi, bukan
// sekadar daftar event.
export function createMissionLog() {
  return { entries: [], elapsed: 0 };
}

// Format jam misi: T+04:12.
export function formatMissionTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const m = String(Math.floor(total / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return `T+${m}:${s}`;
}

// Tambah satu baris log. kind: 'discovery' | 'scan' | 'mining' | 'danger' | 'info' | 'system'.
export function addLog(log, text, kind = 'info') {
  log.entries.push({ time: formatMissionTime(log.elapsed), text, kind });
  if (log.entries.length > 60) log.entries.splice(0, log.entries.length - 60);
}

// Baris-baris terakhir untuk panel log (paling baru di bawah).
export function lastLogEntries(log, count) {
  return log.entries.slice(-count);
}
