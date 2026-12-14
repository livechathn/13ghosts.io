const lab = document.querySelector("#synth-lab");
const booth = document.querySelector("#booth");
const spectrum = document.querySelector("#spectrum");
const status = document.querySelector("#synth-status");
const trigger = document.querySelector("#confess");
const sliders = Object.fromEntries([...lab.querySelectorAll("[data-param]")].map(el => [el.dataset.param, el]));
const fundamental = 110;
const params = {};
let audio;
let voice;
let held = false;
let animateBooth = () => {};
const spec = spectrum.getContext("2d");
const frame = new Float32Array(512);
let raf = 0;
let pulseTime = 0;

function coefficients() {
  const imag = new Float32Array(params.harmonics + 1);
  for (let n = 1; n < imag.length; n++) {
    imag[n] = params.shape === "square" ? (n % 2 ? 4 / Math.PI / n : 0) :
      2 / Math.PI * (n % 2 ? 1 : -1) / n;
  }
  return imag;
}

function setupAudio() {
  const Context = window.AudioContext || window.webkitAudioContext;
  const ctx = new Context();
  const shaper = ctx.createWaveShaper();
  shaper.oversample = "2x";
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  const envelope = ctx.createGain();
  envelope.gain.value = 0;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -20;
  limiter.ratio.value = 12;
  const output = ctx.createGain();
  output.gain.value = .19;
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 512;
  envelope.connect(filter).connect(shaper).connect(limiter).connect(output).connect(analyser).connect(ctx.destination);
  audio = { ctx, envelope, filter, shaper, analyser };
}

function updateAudio() {
  if (!audio) return;
  const now = audio.ctx.currentTime;
  audio.filter.frequency.setTargetAtTime(params.cutoff, now, .025);
  audio.filter.Q.setTargetAtTime(params.resonance, now, .025);
  const curve = new Float32Array(1025);
  const normal = Math.tanh(params.drive);
  for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh(params.drive * (i / 512 - 1)) / normal;
  audio.shaper.curve = curve;
  if (!voice) return;
  const imag = coefficients();
  const wave = audio.ctx.createPeriodicWave(new Float32Array(imag.length), imag);
  voice.first.setPeriodicWave(wave);
  voice.second.setPeriodicWave(wave);
  voice.second.detune.setTargetAtTime(params.detune, now, .025);
}

function update() {
  for (const [name, input] of Object.entries(sliders)) {
    const value = input.type === "range" ? Number(input.value) : input.value;
    params[name] = value;
    const output = lab.querySelector('output[for="' + input.id + '"]');
    if (output) output.value = input.value + (input.dataset.unit ? " " + input.dataset.unit : "");
  }
  updateAudio();
  repaint(0);
}

function predict(x) {
  let y = 0;
  const shifted = 2 ** (params.detune / 1200);
  const coeff = coefficients();
  for (let n = 1; n < coeff.length; n++) {
    const f = n * fundamental / params.cutoff;
    const filter = 1 / Math.sqrt(1 + f ** 4);
    y += coeff[n] * filter * (Math.sin(x * n) + Math.sin(x * n * shifted)) * .5;
  }
  return Math.tanh(params.drive * y) / Math.tanh(params.drive);
}

function repaint(now) {
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
  const lit = Math.max(0, 1 - (now - pulseTime) / 650);
  if (voice && audio) audio.analyser.getFloatTimeDomainData(frame);
  const active = Boolean(voice);
  animateBooth([active ? frame : null, predict, now ? lit : 0]);
  const { width, height } = spectrum;
  spec.clearRect(0, 0, width, height);
  spec.fillStyle = "#1b1114";
  spec.fillRect(0, height - 1, width, 1);
  const bars = 38;
  const bins = active ? new Uint8Array(audio.analyser.frequencyBinCount) : null;
  if (bins) audio.analyser.getByteFrequencyData(bins);
  const values = bins || coefficients();
  for (let i = 0; i < bars; i++) {
    const level = bins ? bins[i] / 255 : Math.abs(values[i + 1] || 0) / Math.sqrt(1 + (((i + 1) * fundamental) / params.cutoff) ** 4);
    const tall = Math.min(level * height * .94, height);
    spec.fillStyle = i % 5 ? "#bb5544" : "#e5b165";
    spec.fillRect(i * width / bars + 2, height - tall, width / bars - 4, tall);
  }
  if (active && !document.hidden) raf = requestAnimationFrame(repaint);
}

function release() {
  held = false;
  if (!audio || !voice || voice.releasing) return;
  voice.releasing = true;
  const current = voice;
  const now = audio.ctx.currentTime;
  const releaseSeconds = Math.max(params.release / 1000, .012);
  const envelope = audio.envelope.gain;
  envelope.cancelAndHoldAtTime(now);
  envelope.setTargetAtTime(0, now, releaseSeconds / 6.9078);
  current.first.stop(now + releaseSeconds + .06);
  current.second.stop(now + releaseSeconds + .06);
  current.first.onended = () => {
    current.first.disconnect();
    current.second.disconnect();
    current.mix.disconnect();
    if (voice === current) {
      voice = null;
      repaint(0);
    }
  };
  trigger.setAttribute("aria-pressed", "false");
  status.textContent = status.dataset.ready;
}

async function strike() {
  if (held) return;
  held = true;
  try {
    if (!audio) setupAudio();
    await audio.ctx.resume();
    if (!held) return;
    const now = audio.ctx.currentTime;
    const previous = voice;
    if (previous) {
      previous.mix.gain.cancelScheduledValues(now);
      previous.mix.gain.setTargetAtTime(0, now, .005);
    }
    const first = audio.ctx.createOscillator();
    const second = audio.ctx.createOscillator();
    const mix = audio.ctx.createGain();
    mix.gain.value = .36;
    first.frequency.value = second.frequency.value = fundamental;
    first.connect(mix);
    second.connect(mix);
    mix.connect(audio.envelope);
    voice = { first, second, mix, releasing: false };
    updateAudio();
    const envelope = audio.envelope.gain;
    envelope.cancelAndHoldAtTime(now);
    envelope.setValueAtTime(0, now);
    const attack = Math.max(params.attack / 1000, .001);
    envelope.linearRampToValueAtTime(1, now + attack);
    envelope.setTargetAtTime(.68, now + attack, .09);
    first.start();
    second.start();
    pulseTime = performance.now();
    trigger.setAttribute("aria-pressed", "true");
    status.textContent = status.dataset.playing;
    repaint(pulseTime);
  } catch {
    held = false;
    status.textContent = status.dataset.error;
  }
}

lab.addEventListener("input", update);
trigger.addEventListener("pointerdown", event => {
  if (event.button !== 0) return;
  trigger.setPointerCapture(event.pointerId);
  strike();
});
trigger.addEventListener("pointerup", release);
trigger.addEventListener("pointercancel", release);
trigger.addEventListener("blur", release);
trigger.addEventListener("keydown", event => {
  if (event.code !== "Space" && event.code !== "Enter") return;
  event.preventDefault();
  if (!event.repeat) strike();
});
trigger.addEventListener("keyup", event => {
  if (event.code === "Space" || event.code === "Enter") release();
});
trigger.addEventListener("click", event => {
  if (event.detail === 0 && !held && !voice) {
    strike().then(() => setTimeout(release, 650));
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) release();
});
update();
if (booth) import("./booth.js").then(({ drawBooth }) => {
  animateBooth = drawBooth(booth);
  repaint(0);
}).catch(() => {});
