// ARUNIKA v2 — input keyboard + mouse.
// WASD / panah: thrust 4 arah. Spasi / Shift: rem. Q = scan (Shift+Q =
// deep scan), E = mining / trade, M = peta penuh, P = jeda. Klik kiri =
// nav target, klik kanan = scan di posisi kapal.
export function makeInput() {
  return {
    keys: new Set(),
    tx: 0, ty: 0, brake: false, mine: false,
    pressed: new Set(), // tombol yang baru ditekan frame ini
    qDeep: false, // Shift sedang ditahan saat Q ditekan (deep scan)
  };
}

export function attachInput(game, canvas) {
  const input = game.input;
  const onDown = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (!input.keys.has(k)) input.pressed.add(k);
    input.keys.add(k);
    // Rekam Shift-ditekan-pada-saat-Q-ditekan: keyup Shift bisa terjadi
    // sebelum frame berikutnya, jadi status ini harus dicatat di keydown.
    if (k === 'q') input.qDeep = input.keys.has('Shift');
  };
  const onUp = (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    input.keys.delete(k);
  };
  window.addEventListener('keydown', onDown);
  window.addEventListener('keyup', onUp);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    if (e.button === 2) {
      game.queueScan = input.keys.has('Shift') ? 'deep' : 'normal';
    } else if (e.button === 0) {
      game.clickAt = { sx, sy };
    }
  });
}

// Hitung arah thrust dari tombol yang ditahan (tiap frame).
// WASD / panah = thrust 4 arah; Spasi atau Shift = rem.
export function pollInput(input) {
  const k = input.keys;
  let tx = 0;
  let ty = 0;
  if (k.has('w') || k.has('ArrowUp')) ty -= 1;
  if (k.has('s') || k.has('ArrowDown')) ty += 1;
  if (k.has('a') || k.has('ArrowLeft')) tx -= 1;
  if (k.has('d') || k.has('ArrowRight')) tx += 1;
  input.tx = tx;
  input.ty = ty;
  input.brake = k.has(' ') || k.has('Shift');
  input.mine = k.has('e');
}

// Konsumsi tombol sekali-tekan (scan, peta, jeda, mulai).
export function consumePress(input, key) {
  if (input.pressed.has(key)) {
    input.pressed.delete(key);
    return true;
  }
  return false;
}

export function endFrameInput(input) {
  input.pressed.clear();
}
