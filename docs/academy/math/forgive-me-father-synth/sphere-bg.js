/* Esfera de Lilith como alma de fondo del confesionario: glifos + techno «I have synthed» (140 BPM, re frigio). */
(() => {
'use strict';
/* ───────────── VISUAL: la esfera de glifos ─────────────
   Lisp por dentro (paréntesis y lambdas), heterocromía por fuera:
   un hemisferio ámbar y otro hielo; el resto, rojo sangre. */
const BASE = document.currentScript.src;
const canvas = document.getElementById('sphere-bg'), ctx = canvas.getContext('2d');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const alphabet = '()λ\'#;:*<>=+LILITHcardrsetqlambda0123456789';
const colors = ['#ff2400', '#7a0d06', '#d7b977', '#8fd8ff', '#e9ddd2'];
const cell = 40, columns = 16;
const atlas = document.createElement('canvas');
atlas.width = columns * cell;
atlas.height = Math.ceil(alphabet.length * colors.length / columns) * cell;
const ink = atlas.getContext('2d');
ink.font = '600 28px ui-monospace, SFMono-Regular, Menlo, monospace';
ink.textAlign = 'center'; ink.textBaseline = 'middle';
for (let c = 0; c < colors.length; c++) { ink.fillStyle = colors[c];
  for (let g = 0; g < alphabet.length; g++) { const i = c * alphabet.length + g;
    ink.fillText(alphabet[g], (i % columns + .5) * cell, (Math.floor(i / columns) + .5) * cell); } }
let seed = 1111;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const shell = [];
for (let row = 0; row < 22; row++) for (let col = 0; col < 34; col++) {
  const theta = (col + (row % 2) * .5) / 34 * Math.PI * 2, phi = (row + .5) / 22 * Math.PI;
  shell.push({ theta, phi, glyph: (row * 5 + col * 3) % alphabet.length, phase: rnd() * 6.28, kick: rnd() });
}
const sparks = Array.from({ length: 420 }, () => ({ a: rnd() * 6.28, r: rnd(), s: .3 + rnd() * .9,
  g: Math.floor(rnd() * alphabet.length), c: rnd() < .7 ? 0 : 4 }));
const glyph = (g, c, x, y, size, alpha) => {
  if (alpha <= .01) return;
  const i = c * alphabet.length + ((g % alphabet.length) + alphabet.length) % alphabet.length;
  const side = Math.max(7, Math.min(30, size)); ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(atlas, i % columns * cell, Math.floor(i / columns) * cell, cell, cell, x - side / 2, y - side / 2, side, side);
};
let W = 0, H = 0;
const resize = () => { W = innerWidth; H = innerHeight;
  const dpr = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(4e6 / (W * H)));
  canvas.width = W * dpr; canvas.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
addEventListener('resize', resize); resize();

// Estado que el audio empuja a la imagen
const vis = { kick: 0, clap: 0, acid: 0, stab: 0, open: 0, energy: 0 };
let analyser = null, fbuf = null, sphere = null;
import(new URL('esfera/sphere.js', BASE).href).then(({ makeSphere }) => {
  sphere = makeSphere(canvas, atlas, cell, columns, alphabet.length, shell, sparks);
  const gl = canvas.nextElementSibling; if (gl && gl.tagName === 'CANVAS') gl.classList.add('sphere-bg');
  if (motion.matches) draw(0);
}).catch(() => {});
const decayVisuals = () => { vis.kick *= .86; vis.clap *= .8; vis.stab *= .9; vis.acid *= .97; };

const draw = t => {
  if (analyser) { analyser.getByteFrequencyData(fbuf);
    let s = 0; for (let i = 0; i < 24; i++) s += fbuf[i]; vis.energy = s / (24 * 255); }
  if (sphere && sphere(t, vis)) { decayVisuals(); return; }
  ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(5,2,3,.34)'; ctx.fillRect(0, 0, W, H); // estela
  const cx = W / 2, cy = H / 2 - H * .03;
  const base = Math.min(W * (W < 600 ? .74 : .46), H * .62) * .5;
  const punch = vis.kick, r = base * (1 + .16 * punch + .03 * Math.sin(t * .6));
  const spin = t * .12 + vis.acid * .4;
  // Cáscara: hemisferio izq. ámbar, der. hielo (ojos distintos), núcleo rojo
  for (const p of shell) {
    const a = p.theta - spin, warp = .05 * Math.sin(p.phi * 5 + a * 3 + t * .7) + .12 * punch * p.kick;
    const rad = r * (1 + warp);
    const x = Math.cos(a) * Math.sin(p.phi) * rad, z = Math.sin(a) * Math.sin(p.phi), y = Math.cos(p.phi) * rad * .94;
    const depth = (z + 1) / 2;
    let c = 0;
    const lon = Math.cos(a) * Math.sin(p.phi);
    if (Math.abs(Math.cos(p.phi)) < .18 && depth > .55) c = lon < 0 ? 2 : 3; // el ecuador mira con dos colores
    else if (depth < .35) c = 1;
    const flick = p.glyph + Math.floor(t * .3 + p.phase) + (vis.clap > .5 ? 7 : 0);
    glyph(flick, c, cx + x, cy + y, r * (.05 + .03 * depth) * (1 + .5 * punch), (.12 + .8 * depth) * (.55 + .45 * vis.energy + .4 * punch));
  }
  // Chispas: salen disparadas con el attack del bombo y del stab
  for (const s of sparks) {
    const flow = (s.r + t * .05 * s.s + punch * .02) % 1, a = s.a + t * .05;
    const rad = r * (1.05 + flow * (1.1 + vis.stab * .8));
    glyph(s.g, s.c, cx + Math.cos(a) * rad, cy + Math.sin(a) * rad * .62,
      r * .035, (1 - flow) * (.08 + .5 * vis.stab + .25 * punch));
  }
  // Anillos: el del attack se abre con el valor actual
  ctx.globalAlpha = .25 + .5 * punch; ctx.strokeStyle = colors[0]; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(cx, cy, r * 1.25, r * .34, -.2, 0, 6.283); ctx.stroke();
  ctx.globalAlpha = .18 + .4 * vis.open; ctx.setLineDash([2, 8]); ctx.strokeStyle = colors[4];
  ctx.beginPath(); ctx.ellipse(cx, cy, r * (1.35 + vis.open * .4), r * (.42 + vis.open * .1), -.2, 0, 6.283); ctx.stroke();
  ctx.setLineDash([]);
  // Núcleo: vacío negro con borde rojo que respira
  const g = ctx.createRadialGradient(cx, cy, r * .1, cx, cy, r * .5);
  g.addColorStop(0, '#000'); g.addColorStop(.75, '#000'); g.addColorStop(1, '#0000');
  ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r * .5, 0, 6.283); ctx.fill();
  ctx.globalAlpha = .3 + .6 * punch; ctx.strokeStyle = colors[0];
  ctx.beginPath(); ctx.arc(cx, cy, r * .37, 0, 6.283); ctx.stroke();
  // decaimiento visual (la imagen también tiene envolvente)
  decayVisuals();
  ctx.globalAlpha = 1;
};
let t0 = performance.now();
const tick = now => { draw((now - t0) / 1000); requestAnimationFrame(tick); };
if (motion.matches) draw(0); else requestAnimationFrame(tick);

/* ───────────── AUDIO: «Ira» — techno de Lilith ─────────────
   136 BPM, re frigio. El attack es el argumento: bombo de 2 ms,
   stabs de 1 ms, y en el break el acorde abre su attack de 2 a 400 ms. */
const BPM = 140, SPB = 60 / BPM, S16 = SPB / 4, BAR = SPB * 4, BARS = 96;
const NOTE = m => 440 * Math.pow(2, (m - 69) / 12);
// re frigio: D Eb F G A Bb C
const ACID = [38, 38, 50, 38, 39, 38, 41, 38, 38, 50, 38, 43, 39, 38, 45, 46];
const ACC  = [1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1];
const SLIDE= [0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0];
const STAB = [[62, 65, 69, 72], [63, 67, 70, 74]];   // Dm(add) y Eb: el semitono frigio
const SECTIONS = [
  [0, 'intro · bombo y aire'], [8, 'entra el rumble'], [16, 'acid despierta'], [32, 'BREAK · el attack se abre'],
  [40, 'DROP · ira'], [64, 'respiro · solo acid'], [72, 'DROP II · sin piedad'], [88, 'outro']];
const section = bar => { let s = SECTIONS[0]; for (const x of SECTIONS) if (bar >= x[0]) s = x; return s; };

let ac = null, master, comp, verb, verbIn, noise, timer = null, step = 0, nextT = 0, running = false;
const events = [];   // [tiempo, tipo, valor] para sincronizar la imagen
const read = document.getElementById('sphere-read');

function build() {
  ac = new (window.AudioContext || window.webkitAudioContext)();
  comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = .003; comp.release.value = .12;
  master = ac.createGain(); master.gain.value = .8;
  analyser = ac.createAnalyser(); analyser.fftSize = 512; fbuf = new Uint8Array(analyser.frequencyBinCount);
  master.connect(comp); comp.connect(analyser); analyser.connect(ac.destination);
  // reverb de iglesia: ruido con decaimiento exponencial
  verb = ac.createConvolver(); const len = ac.sampleRate * 3.2, ir = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
  verb.buffer = ir; verbIn = ac.createGain(); verbIn.gain.value = .35; verbIn.connect(verb);
  const vlp = ac.createBiquadFilter(); vlp.type = 'lowpass'; vlp.frequency.value = 4200; verb.connect(vlp); vlp.connect(master);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
}
const env = (g, t, a, peak, d, sus = 0) => {   // attack lineal + decay exponencial
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.setTargetAtTime(sus, t + a, d / 3);
};
function kick(t, v = 1) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(42, t + .11);
  env(g, t, .002, 1.1 * v, .42); o.connect(g); g.connect(master); o.start(t); o.stop(t + .7);
  // click: el attack que se oye en el pecho
  const n = ac.createBufferSource(), hp = ac.createBiquadFilter(), ng = ac.createGain();
  n.buffer = noise; hp.type = 'highpass'; hp.frequency.value = 2500; env(ng, t, .0005, .35 * v, .012);
  n.connect(hp); hp.connect(ng); ng.connect(master); n.start(t); n.stop(t + .05);
  events.push([t, 'kick', v]);
}
function rumble(t, bar) {          // sub rodante en contratiempos, con un poco de reverb oscura
  const o = ac.createOscillator(), lp = ac.createBiquadFilter(), g = ac.createGain();
  o.type = 'triangle'; o.frequency.value = NOTE(26 + (bar % 8 === 7 ? 1 : 0));
  lp.type = 'lowpass'; lp.frequency.value = 180; env(g, t, .004, .5, .16);
  o.connect(lp); lp.connect(g); g.connect(master); g.connect(verbIn); o.start(t); o.stop(t + .3);
}
function hat(t, open = false, v = 1) {
  const n = ac.createBufferSource(), hp = ac.createBiquadFilter(), g = ac.createGain();
  n.buffer = noise; hp.type = 'highpass'; hp.frequency.value = open ? 7000 : 9000;
  env(g, t, .001, (open ? .16 : .09) * v, open ? .22 : .035);
  n.connect(hp); hp.connect(g); g.connect(master); n.start(t, Math.random() * .5); n.stop(t + (open ? .4 : .08));
}
function clap(t) {
  const n = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
  n.buffer = noise; bp.type = 'bandpass'; bp.frequency.value = 1300; bp.Q.value = 1.4;
  g.gain.setValueAtTime(0, t);
  for (let k = 0; k < 3; k++) { g.gain.linearRampToValueAtTime(.5, t + k * .011 + .001); g.gain.linearRampToValueAtTime(.08, t + k * .011 + .009); }
  g.gain.setTargetAtTime(0, t + .035, .05);
  n.connect(bp); bp.connect(g); g.connect(master); g.connect(verbIn); n.start(t); n.stop(t + .35);
  events.push([t, 'clap', 1]);
}
let acidCut = 300, prevAcid = null;
function acid(t, i, open) {
  const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(), d = ac.createWaveShaper();
  o.type = 'sawtooth';
  const m = ACID[i], fr = NOTE(m);
  if (SLIDE[i] && prevAcid) { o.frequency.setValueAtTime(prevAcid, t); o.frequency.exponentialRampToValueAtTime(fr, t + .06); }
  else o.frequency.setValueAtTime(fr, t);
  prevAcid = fr;
  f.type = 'lowpass'; f.Q.value = 14 + 6 * ACC[i];
  const peak = acidCut * (ACC[i] ? 5 : 2.6) * (1 + open);
  f.frequency.setValueAtTime(acidCut, t); f.frequency.linearRampToValueAtTime(Math.min(peak, 9000), t + .004);
  f.frequency.setTargetAtTime(acidCut, t + .004, .07);
  const curve = new Float32Array(256); for (let k = 0; k < 256; k++) { const x = k / 128 - 1; curve[k] = Math.tanh(2.4 * x); }
  d.curve = curve;
  env(g, t, .002, ACC[i] ? .26 : .17, .12, .05);
  g.gain.setTargetAtTime(0, t + S16 * .9, .01);
  o.connect(f); f.connect(d); d.connect(g); g.connect(master); o.start(t); o.stop(t + S16 + .1);
  events.push([t, 'acid', ACC[i]]);
}
function stab(t, chord, attack, len, v = .14) {
  const out = ac.createGain(), lp = ac.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.setValueAtTime(5200, t); lp.frequency.setTargetAtTime(900, t + attack, .2);
  out.connect(lp); lp.connect(master); lp.connect(verbIn);
  env(out, t, Math.max(attack, .001), v, len);
  for (const m of chord) for (const det of [-9, 0, 8]) {
    const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = NOTE(m); o.detune.value = det;
    o.connect(out); o.start(t); o.stop(t + attack + len * 3 + .2);
  }
  events.push([t, 'stab', attack]);
}
function riser(t, dur) {
  const n = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
  n.buffer = noise; n.loop = true; bp.type = 'bandpass'; bp.Q.value = 6;
  bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(8000, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.22, t + dur);
  g.gain.linearRampToValueAtTime(0, t + dur + .02);
  n.connect(bp); bp.connect(g); g.connect(master); n.start(t); n.stop(t + dur + .05);
}
function drone(t, dur) {        // órgano frigio grave para el break
  const g = ac.createGain(); g.connect(master); g.connect(verbIn);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.07, t + 2); g.gain.setValueAtTime(.07, t + dur - 1);
  g.gain.linearRampToValueAtTime(0, t + dur);
  for (const m of [26, 38, 45, 51]) { const o = ac.createOscillator(); o.type = 'square';
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
    o.frequency.value = NOTE(m); o.connect(lp); lp.connect(g); o.start(t); o.stop(t + dur + .1); }
}

function schedule(s, t) {
  const bar = Math.floor(s / 16) % BARS, i = s % 16, inBar = bar;
  const sec = section(inBar)[0];
  const isBreak = sec === 32, isBreath = sec === 64, isDrop = sec === 40 || sec === 72;
  const outro = sec === 88;
  if (i === 0 && inBar === 32) { drone(t, BAR * 8); }
  if (i === 0 && (inBar === 39 || inBar === 71)) riser(t, BAR);
  // bombo
  if (!isBreak && i % 4 === 0 && !(inBar === 39 && i >= 8) && !(inBar === 71 && i >= 8)) kick(t, outro ? 1 - (inBar - 88) / 10 : 1);
  // rumble
  if (inBar >= 8 && !isBreak && !outro && i % 4 === 2) rumble(t, inBar);
  if (isDrop && i % 4 === 3) rumble(t, inBar);
  // hats
  if (!isBreak) { if (i % 4 === 2) hat(t, true, .8); if (inBar >= 4 && i % 2 === 1) hat(t, false, .6 + .4 * (i % 4 === 3)); }
  if (isDrop && i % 2 === 0) hat(t, false, .35);
  // clap
  if ((inBar >= 16 && !isBreak && !outro) && (i === 4 || i === 12)) clap(t);
  // acid: el corte sube por sección
  if ((inBar >= 16 && !isBreak) || isBreath) {
    const target = isBreath ? 900 : isDrop ? 520 + (inBar % 8) * 60 : 220 + (inBar - 16) * 18;
    acidCut += (target - acidCut) * .05;
    if (!(outro && inBar > 92)) acid(t, i, isDrop ? .6 : isBreath ? 1 : 0);
  }
  // stabs: en el drop, attack de 1 ms (golpe); en el break, el attack se abre de 2 a 400 ms
  if (isDrop && (i === 3 || i === 10) && inBar % 2 === 0) stab(t, STAB[(inBar >> 1) % 2], .001, .09);
  if (isBreak && i === 0) {
    const k = (inBar - 32) / 7, att = .002 + Math.pow(k, 1.6) * .398;
    stab(t, STAB[inBar % 2], att, .5, .12); events.push([t, 'open', att]);
  }
  if (i === 0) events.push([t, 'bar', inBar]);
}
function pump() {
  while (nextT < ac.currentTime + .12) { schedule(step, nextT); nextT += S16; step++; }
  // entrega eventos vencidos a la imagen
  const now = ac.currentTime;
  while (events.length && events[0][0] <= now) {
    const [, type, v] = events.shift();
    if (type === 'kick') vis.kick = Math.max(vis.kick, v);
    else if (type === 'clap') vis.clap = 1;
    else if (type === 'acid') vis.acid = Math.min(1, vis.acid + .15 + .2 * v);
    else if (type === 'stab') vis.stab = 1;
    else if (type === 'open') { vis.open = v / .4; read.innerHTML = 'attack del acorde: <span>' + Math.round(v * 1000) + ' ms</span>'; }
    else if (type === 'bar') { const s = section(v);
      if (s[0] !== 32) read.innerHTML = '<span>' + s[1] + '</span><br>compás ' + (v + 1) + ' / ' + BARS; }
  }
}
function start() {
  if (!ac) build();
  ac.resume(); running = true; step = 0; events.length = 0; nextT = ac.currentTime + .08; acidCut = 300; prevAcid = null;
  master.gain.cancelScheduledValues(ac.currentTime); master.gain.setValueAtTime(.8, ac.currentTime);
  timer = setInterval(pump, 25);
  document.getElementById('sphere-go').hidden = true; document.getElementById('sphere-stop').hidden = false;
}
function stop() {
  running = false; clearInterval(timer);
  master.gain.setTargetAtTime(0, ac.currentTime, .08);
  setTimeout(() => ac.suspend(), 400);
  document.getElementById('sphere-go').hidden = false; document.getElementById('sphere-stop').hidden = true;
  read.textContent = 'silencio hasta que la toques';
}
document.getElementById('sphere-go').onclick = start;
document.getElementById('sphere-stop').onclick = stop;
document.getElementById('confess')?.addEventListener('pointerdown', () => { vis.kick = 1; vis.stab = 1; });
document.querySelectorAll('.controls input').forEach(el => el.addEventListener('input', () => { vis.acid = Math.min(1, vis.acid + .2); }));
})();
