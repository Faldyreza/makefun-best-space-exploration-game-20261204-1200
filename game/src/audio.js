// ARUNIKA v2 — synth audio WebAudio (tanpa file eksternal).
// Bip scan, dengung thruster, jingle discovery, alarm badai — semua
// dibuat dari oscillator di kode. Audio mulai setelah gestur pertama.
export function makeAudio() {
  return { ctx: null, hum: null, humGain: null, enabled: true };
}

function ensure(audio) {
  if (!audio.ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      audio.ctx = new AC();
    } catch {
      audio.ctx = null;
    }
  }
  if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
  return audio.ctx;
}

function tone(audio, freq, dur, type, vol, slideTo) {
  const ctx = ensure(audio);
  if (!ctx || !audio.enabled) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  g.gain.setValueAtTime(vol || 0.08, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  o.connect(g).connect(ctx.destination);
  o.start();
  o.stop(ctx.currentTime + dur);
}

export function attachAudio(game) {
  game.audio.blip = (deep) => {
    tone(game.audio, deep ? 520 : 880, 0.18, 'sine', 0.07, deep ? 260 : 440);
    tone(game.audio, deep ? 780 : 1320, 0.12, 'sine', 0.04);
  };
  game.audio.jingle = () => {
    tone(game.audio, 523, 0.12, 'triangle', 0.09);
    setTimeout(() => tone(game.audio, 659, 0.12, 'triangle', 0.09), 110);
    setTimeout(() => tone(game.audio, 784, 0.22, 'triangle', 0.1), 220);
  };
  game.audio.alarm = () => {
    tone(game.audio, 440, 0.25, 'square', 0.05, 620);
    setTimeout(() => tone(game.audio, 440, 0.25, 'square', 0.05, 620), 300);
  };
  game.audio.bump = () => tone(game.audio, 140, 0.15, 'sawtooth', 0.08, 70);
  game.audio.win = () => {
    [523, 659, 784, 1046].forEach((f, i) =>
      setTimeout(() => tone(game.audio, f, 0.25, 'triangle', 0.1), i * 140));
  };
  // Dengung thruster mengikuti thrust (dipanggil tiap frame).
  game.audio.setHum = (on) => {
    const ctx = ensure(game.audio);
    if (!ctx || !game.audio.enabled) return;
    if (on && !game.audio.hum) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.value = 55;
      g.gain.value = 0.03;
      o.connect(g).connect(ctx.destination);
      o.start();
      game.audio.hum = o;
      game.audio.humGain = g;
    } else if (!on && game.audio.hum) {
      try { game.audio.hum.stop(); } catch { /* sudah berhenti */ }
      game.audio.hum = null;
      game.audio.humGain = null;
    }
  };
}
