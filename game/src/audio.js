// Emberline audio: every sound synthesised, no files, no network.
// A radial engine that follows the throttle, wind over the canopy,
// the rush of a water drop and a bell when a fire goes out.

let ctx = null;
let engineOsc = null;
let engineGain = null;
let windGain = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();

  // Radial engine: two detuned saws through a low-pass, puttering.
  engineOsc = ctx.createOscillator();
  engineOsc.type = "sawtooth";
  const engineOsc2 = ctx.createOscillator();
  engineOsc2.type = "square";
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 420;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0.0;
  engineOsc.connect(filter); engineOsc2.connect(filter);
  filter.connect(engineGain); engineGain.connect(ctx.destination);
  engineOsc.start(); engineOsc2.start();
  engineOsc._partner = engineOsc2;

  // Wind: filtered noise, gain follows airspeed.
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buffer; noise.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = "bandpass"; band.frequency.value = 900; band.Q.value = 0.6;
  windGain = ctx.createGain(); windGain.gain.value = 0.0;
  noise.connect(band); band.connect(windGain); windGain.connect(ctx.destination);
  noise.start();
  return ctx;
}

export function updateAudio(sortie) {
  if (!ctx || !engineOsc) return;
  const flying = sortie.mode === "flying";
  const rpm = 38 + sortie.throttle * 74 + (sortie.stalled ? -9 : 0);
  engineOsc.frequency.setTargetAtTime(rpm, ctx.currentTime, 0.08);
  engineOsc._partner.frequency.setTargetAtTime(rpm * 1.5 + 2, ctx.currentTime, 0.08);
  engineGain.gain.setTargetAtTime(flying ? 0.045 + sortie.throttle * 0.05 : 0.0,
    ctx.currentTime, 0.12);
  windGain.gain.setTargetAtTime(
    flying ? Math.min(0.09, sortie.speed / 2400) : 0.0, ctx.currentTime, 0.15);
}

function tone(freq, seconds, gain, type = "sine", slideTo = null) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
  amp.gain.setValueAtTime(gain, ctx.currentTime);
  amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
  osc.connect(amp); amp.connect(ctx.destination);
  osc.start(); osc.stop(ctx.currentTime + seconds + 0.02);
}

export function playDrop() { tone(620, 0.55, 0.10, "sine", 140); }
export function playSplash(good) {
  tone(good ? 880 : 300, 0.7, 0.12, "triangle", good ? 1320 : 190);
  if (good) setTimeout(() => tone(1174, 0.8, 0.10, "triangle"), 130);
}
export function playScoop() { tone(240, 0.5, 0.08, "sine", 480); }
export function playStall() { tone(196, 0.22, 0.07, "square"); }
export function playVerdict(landed) {
  const notes = landed ? [523, 659, 784, 1046] : [392, 330, 262];
  notes.forEach((freq, i) => setTimeout(() => tone(freq, 0.65, 0.11, "triangle"), i * 170));
}
