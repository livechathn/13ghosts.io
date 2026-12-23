/**
 * Motor de sonido Web Audio del Dojo (reutiliza el enfoque master + compresor + ruido de docs/medusa/index.html).
 * Cero archivos externos, se desbloquea en el primer gesto del usuario y soporta silencio limpio.
 */

export function crearSonido() {
  let ac = null;
  let master = null;
  let comp = null;
  let noiseBuf = null;
  let activo = true;

  function asegurar() {
    if (!activo || typeof window === 'undefined') return false;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;
    if (!ac) {
      ac = new Ctx();
      master = ac.createGain();
      master.gain.value = 0.55;

      comp = ac.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4.5;
      comp.attack.value = 0.002;
      comp.release.value = 0.12;

      master.connect(comp);
      comp.connect(ac.destination);

      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === 'suspended') {
      ac.resume().catch(() => {});
    }
    return true;
  }

  function env(param, t, atk, peak, dec) {
    param.cancelScheduledValues(t);
    param.setValueAtTime(0.0001, t);
    param.linearRampToValueAtTime(peak, t + atk);
    param.exponentialRampToValueAtTime(0.0001, t + atk + dec);
  }

  function tocarTecla() {
    if (!asegurar()) return;
    const t = ac.currentTime;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(520, t);
    o.frequency.exponentialRampToValueAtTime(280, t + 0.03);
    env(g.gain, t, 0.002, 0.12, 0.035);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + 0.045);
  }

  function tocarCorte(racha = 1) {
    if (!asegurar()) return;
    const t = ac.currentTime;
    const pasoSemitono = Math.min(racha, 12);
    const freqBase = 293.66 * Math.pow(2, pasoSemitono / 12); // D4 subiendo con la racha

    // 1. Filo de ruido filtrado (whoosh de corte)
    const n = ac.createBufferSource();
    n.buffer = noiseBuf;
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 2.4;
    bp.frequency.setValueAtTime(3400, t);
    bp.frequency.exponentialRampToValueAtTime(620, t + 0.14);
    const ng = ac.createGain();
    env(ng.gain, t, 0.004, 0.34, 0.15);
    n.connect(bp);
    bp.connect(ng);
    ng.connect(master);
    n.start(t);
    n.stop(t + 0.18);

    // 2. Impacto subgrave (peso del golpe)
    const sub = ac.createOscillator();
    const sg = ac.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(145, t);
    sub.frequency.exponentialRampToValueAtTime(44, t + 0.16);
    env(sg.gain, t, 0.002, 0.48, 0.17);
    sub.connect(sg);
    sg.connect(master);
    sub.start(t);
    sub.stop(t + 0.2);

    // 3. Campana metálica que escala con la racha
    const bell = ac.createOscillator();
    const bg = ac.createGain();
    bell.type = 'triangle';
    bell.frequency.setValueAtTime(freqBase, t + 0.015);
    bell.frequency.exponentialRampToValueAtTime(freqBase * 1.5, t + 0.06);
    env(bg.gain, t + 0.015, 0.005, 0.22, 0.24);
    bell.connect(bg);
    bg.connect(master);
    bell.start(t + 0.015);
    bell.stop(t + 0.28);
  }

  function tocarFallo(esTiempo = false) {
    if (!asegurar()) return;
    const t = ac.currentTime;

    // Golpe apagado / vela extinta
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = 'sawtooth';
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(esTiempo ? 420 : 540, t);
    lp.frequency.exponentialRampToValueAtTime(110, t + 0.28);

    o.frequency.setValueAtTime(esTiempo ? 165 : 196, t);
    o.frequency.exponentialRampToValueAtTime(82, t + 0.26);
    env(g.gain, t, 0.006, 0.28, 0.28);
    o.connect(lp);
    lp.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + 0.32);

    // Soplo de vela
    const n = ac.createBufferSource();
    n.buffer = noiseBuf;
    const hp = ac.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1800;
    const ng = ac.createGain();
    env(ng.gain, t + 0.04, 0.01, 0.14, 0.18);
    n.connect(hp);
    hp.connect(ng);
    ng.connect(master);
    n.start(t + 0.04);
    n.stop(t + 0.25);
  }

  function tocarGuardian() {
    if (!asegurar()) return;
    const t = ac.currentTime;
    const notas = [110, 164.81, 207.65]; // A2, E3, G#3 (tensión oscura)
    notas.forEach((f, i) => {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = i === 0 ? 'sawtooth' : 'triangle';
      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 620;
      o.frequency.setValueAtTime(f, t + i * 0.05);
      env(g.gain, t + i * 0.05, 0.06, 0.2, 0.65);
      o.connect(lp);
      lp.connect(g);
      g.connect(master);
      o.start(t + i * 0.05);
      o.stop(t + 0.85);
    });
  }

  function tocarVictoria() {
    if (!asegurar()) return;
    const t = ac.currentTime;
    const acorde = [293.66, 369.99, 440, 587.33]; // D mayor luminoso
    acorde.forEach((f, i) => {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, t + i * 0.07);
      env(g.gain, t + i * 0.07, 0.01, 0.2, 0.42);
      o.connect(g);
      g.connect(master);
      o.start(t + i * 0.07);
      o.stop(t + 0.65 + i * 0.07);
    });
  }

  function alternar() {
    activo = !activo;
    if (activo) tocarTecla();
    return activo;
  }

  function estaActivo() {
    return activo;
  }

  return {
    desbloquear: asegurar,
    tocarTecla,
    tocarCorte,
    tocarFallo,
    tocarGuardian,
    tocarVictoria,
    alternar,
    estaActivo,
  };
}
