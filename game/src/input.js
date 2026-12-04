// ARUNIKA — input: keyboard (WASD/panah thrust, S rem, Q scan, E interaksi,
// M peta, P pause) + mouse (klik = nav target, klik kanan = scan).
// Modul ini hanya mencatat keadaan tombol; main.js yang menafsirkan aksi.
export function createInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    brake: false,
    scanPressed: false, // sekali tekan (edge)
    interactPressed: false, // sekali tekan (edge)
    mapPressed: false, // sekali tekan (edge)
    pausePressed: false, // sekali tekan (edge)
    mouseX: 0,
    mouseY: 0,
    clickWorld: null, // { x, y } dunia saat klik kiri (sekali)
    rightClick: false, // sekali (edge)
  };
}

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

export function bindInput(input, canvas, callbacks) {
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const dir = KEYMAP[e.code];
    if (dir) {
      input[dir] = true;
      e.preventDefault();
      return;
    }
    switch (e.code) {
      case 'KeyQ':
        input.scanPressed = true;
        e.preventDefault();
        break;
      case 'KeyE':
        input.interactPressed = true;
        break;
      case 'KeyM':
        input.mapPressed = true;
        break;
      case 'KeyP':
      case 'Escape':
        input.pausePressed = true;
        break;
      case 'Space':
        input.brake = true;
        e.preventDefault();
        break;
      case 'Enter':
        if (callbacks.onEnter) callbacks.onEnter();
        break;
      default:
        break;
    }
  });

  window.addEventListener('keyup', (e) => {
    const dir = KEYMAP[e.code];
    if (dir) input[dir] = false;
    if (e.code === 'Space') input.brake = false;
  });

  // S juga rem bila tidak dipakai thrust ke bawah? Tidak: S = thrust bawah
  // (DESIGN: rem = S / tombol rem). Rem aktif = S + tidak ada arah lain?
  // Keputusan: rem = tombol Space ATAU menahan S sambil menahan tombol arah
  // berlawanan tidak praktis — jadi rem = Space dan tombol REM di HUD.
  // (S tetap thrust ke bawah sesuai DESIGN.)

  canvas.addEventListener('mousemove', (e) => {
    input.mouseX = e.clientX;
    input.mouseY = e.clientY;
  });

  canvas.addEventListener('click', (e) => {
    input.mouseX = e.clientX;
    input.mouseY = e.clientY;
    if (callbacks.onClick) callbacks.onClick(e.clientX, e.clientY);
  });

  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    input.rightClick = true;
  });

  window.addEventListener('blur', () => {
    // Lepas semua tombol saat jendela kehilangan fokus (anti macet).
    input.up = input.down = input.left = input.right = false;
    input.brake = false;
  });
}

// Bersihkan semua edge-trigger setelah satu frame memakainya.
export function clearEdges(input) {
  input.scanPressed = false;
  input.interactPressed = false;
  input.mapPressed = false;
  input.pausePressed = false;
  input.rightClick = false;
}
