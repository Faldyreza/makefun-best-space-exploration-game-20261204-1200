// ARUNIKA v2 — entrypoint (Node 22, standard library only).
// Menyalin game/ + screenshots/ dari repo ke /output lalu menulis
// /output/dossier.json dengan buildDossier dari vendor/makefun-game.ts.
// Di luar grader, MAKEFUN_OUTPUT_DIR menggantikan /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Aturan /output (pelajaran KEBUN EMBUN v2 + LINGKAR SENJA v1): program
// HANYA mengosongkan ISI /output — folder /output itu sendiri TIDAK PERNAH
// dihapus, supaya grader selalu menemukan foldernya setelah tiap run.

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
// Kosongkan isi /output (file + subfolder di dalamnya), bukan foldernya.
for (const e of readdirSync(out, { withFileTypes: true })) {
  rmSync(join(out, e.name), { recursive: true, force: true });
}
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// Cap scorer (reference/gate.json): hanya text_max_bytes yang membentuk
// byte dossier; sisanya menolak entry yang scorer akan tolak.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`ARUNIKA: wrote ${join(out, 'dossier.json')}`);
  reportOutput(out);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}

// Laporan ringkas isi /output: ukuran dossier + inventaris screenshot.
// Membantu verifikasi manual bahwa yang disalin grader memang lengkap.
function reportOutput(outDir: string): void {
  const dossier = readFileSync(join(outDir, 'dossier.json'));
  const shotsDir = join(outDir, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f))
    : [];
  const shotBytes = shots.map((f) => `${f}=${statSync(join(shotsDir, f)).size}B`).join(' ');
  console.log(`ARUNIKA: dossier ${dossier.byteLength}B, screenshots ${shots.length} (${shotBytes || 'none'})`);
}
