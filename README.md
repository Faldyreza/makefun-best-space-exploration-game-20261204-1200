# ARUNIKA — Ekspedisi Antariksa

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Faldyreza/makefun-best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Faldyreza/makefun-best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Game eksplorasi luar angkasa 2D original: kapten kapal survei **KSV Arunika** memetakan sektor bintang tak dikenal — 8 situs (planet, bulan, stasiun derelict, anomali), scan pulse, mining, perdagangan resource, badai matahari, dan sabuk asteroid. Menang = lengkapi peta sektor lalu kembali ke stasiun induk sebelum fuel habis.

## Run it

```sh
node serve.ts
# buka http://localhost:8080
```

## Kontrol

- **WASD / Panah** — thrust (kapal meluncur, ada inersia; gravitasi planet bisa slingshot)
- **Spasi** — rem
- **Q / klik kanan** — pulse scan (singkap situs + resource)
- **Klik** — set nav target
- **E** — tambang saat dekat situs / tukar resource di stasiun induk
- **M** — peta sektor penuh · **P** — jeda

## Struktur

- `game/index.html` — canvas + HUD (tanpa network, semua lokal)
- `game/src/` — config, random, universe, ship, scan, resources, log, hazards, render, audio, input, main
- `main.ts` — entrypoint program/v1: salin game/ + screenshots/ ke /output, tulis dossier.json
- `screenshots/` — 3 render asli dari kode game (1-start, 2-play, 3-end)

---

<sub>Entered on [make.fun](https://make.fun/?ref=rvk09evk&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
