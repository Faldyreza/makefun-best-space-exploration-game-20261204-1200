// ARUNIKA — entrypoint program/v1 (Node 22, standard library only).
// Menyalin game/ dan screenshots/ dari repo ini ke /output lalu menulis
// /output/dossier.json dengan buildDossier dari vendor/makefun-game.ts.
//
// Aturan yang tidak boleh dilanggar: folder /output TIDAK PERNAH dihapus —
// yang dikosongkan hanya ISInya. Menghapus foldernya membuat grader
// menolak entry (pelajaran KEBUN EMBUN v2 & LINGKAR SENJA v1).
// Di luar grader, MAKEFUN_OUTPUT_DIR menggantikan /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Kosongkan ISI /output saja — foldernya sendiri tetap ada.
function emptyOutputDir(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

emptyOutputDir(out);
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// Caps scorer (reference/gate.json): dossier 160 KiB teks, maks 4 screenshot
// @ 256 KiB, game/ maks 993 file & 48 MiB, path maks 1000 byte.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  // Penjaga: folder /output harus tetap ada setelah run (grader menolak
  // entry yang programnya menghapus folder outputnya sendiri).
  if (!outputExists()) {
    console.error('main.ts: /output hilang setelah build — batal');
    process.exitCode = 1;
  }
  const gameFiles = countFiles(join(out, 'game'));
  const shots = existsSync(join(out, 'screenshots')) ? readdirSync(join(out, 'screenshots')).length : 0;
  console.log(`ARUNIKA: wrote ${out}/dossier.json (${dossier.length} bytes), game/ ${gameFiles} files, screenshots/ ${shots} images`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}

function countFiles(dir: string): number {
  let n = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) n += countFiles(join(dir, entry.name));
    else if (entry.isFile()) n += 1;
  }
  return n;
}

// Dipakai grader simulation lokal saja: memastikan folder output tetap ada.
export function outputDir(): string {
  return out;
}
export function outputExists(): boolean {
  try {
    return statSync(out).isDirectory();
  } catch {
    return false;
  }
}
