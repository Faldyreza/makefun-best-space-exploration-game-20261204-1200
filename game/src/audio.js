// ARUNIKA — audio synth WebAudio. Semua bunyi dibuat di kode (oscillator +
// noise), tanpa file audio eksternal: bip scan, dengung thruster, jingle
// discovery, alarm badai. AudioContext dibuat saat interaksi pertama.
export function createAudio() {
  return { ctx: null, thrustOsc: null, thrustGain: null, enabled: true };
}

// Harus dipanggil dari gesture pengguna (klik / tombol) — browser
// memblokir AudioContext sebelum itu.
export function unlockAudio(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    return;
  }
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audio.ctx = new Ctx();
  } catch {
    audio.ctx = null;
  }
}

function tone(audio, freq, duration, type = 'sine', volume = 0.12, when = 0) {
  if (!audio.ctx || !audio.enabled) return;
  const t0 = audio.ctx.currentTime + when;
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(volume, t0 + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(gain);
  gain.connect(audio.ctx.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.05);
}

// Bip scan: naik lalu turun, seperti sonar.
export function playScan(audio) {
  tone(audio, 880, 0.18, 'sine', 0.1);
  tone(audio, 1320, 0.22, 'sine', 0.07, 0.12);
}

// Jingle discovery: tiga nada naik.
export function playDiscovery(audio) {
  tone(audio, 523, 0.16, 'triangle', 0.12);
  tone(audio, 659, 0.16, 'triangle', 0.12, 0.1);
  tone(audio, 784, 0.3, 'triangle', 0.14, 0.2);
}

// Alarm badai: dua nada rendah berulang.
export function playAlarm(audio) {
  tone(audio, 220, 0.25, 'square', 0.06);
  tone(audio, 185, 0.3, 'square', 0.06, 0.28);
}

// Dengung thruster: oscillator kontinyu yang gain-nya mengikuti thrust.
export function setThrustHum(audio, on) {
  if (!audio.ctx || !audio.enabled) return;
  if (on && !audio.thrustOsc) {
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(52, audio.ctx.currentTime);
    gain.gain.setValueAtTime(0.0001, audio.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.045, audio.ctx.currentTime + 0.1);
    osc.connect(gain);
    gain.connect(audio.ctx.destination);
    osc.start();
    audio.thrustOsc = osc;
    audio.thrustGain = gain;
  } else if (!on && audio.thrustOsc) {
    const osc = audio.thrustOsc;
    const gain = audio.thrustGain;
    gain.gain.linearRampToValueAtTime(0.0001, audio.ctx.currentTime + 0.08);
    osc.stop(audio.ctx.currentTime + 0.12);
    audio.thrustOsc = null;
    audio.thrustGain = null;
  }
}

// Bunyi tabrakan: noise pendek.
export function playThud(audio) {
  if (!audio.ctx || !audio.enabled) return;
  const dur = 0.18;
  const buffer = audio.ctx.createBuffer(1, audio.ctx.sampleRate * dur, audio.ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = audio.ctx.createBufferSource();
  src.buffer = buffer;
  const gain = audio.ctx.createGain();
  gain.gain.setValueAtTime(0.16, audio.ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, audio.ctx.currentTime + dur);
  src.connect(gain);
  gain.connect(audio.ctx.destination);
  src.start();
}
