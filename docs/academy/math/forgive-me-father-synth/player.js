// Peccatum Primum — techno oscuro centrado en el attack.
// Motor WebAudio sin dependencias: todo el sonido se sintetiza aquí.
(() => {
  'use strict';

  const BPM = 130;
  const BEAT = 60 / BPM;
  const BAR = BEAT * 4;
  const SIX = BEAT / 4;

  const SECTIONS = [
    { id: 'intro',  label: 'Intro',        bars: 8 },
    { id: 'build',  label: 'Construcción', bars: 8 },
    { id: 'drop1',  label: 'Drop I',       bars: 8 },
    { id: 'break',  label: 'Break',        bars: 8 },
    { id: 'drop2',  label: 'Drop II',      bars: 8 },
    { id: 'outro',  label: 'Outro',        bars: 8 },
  ];
  const TOTAL_BARS = SECTIONS.reduce((n, s) => n + s.bars, 0);
  const TOTAL_BEATS = TOTAL_BARS * 4;
  let acc = 0;
  for (const s of SECTIONS) { s.startBar = acc; acc += s.bars; }

  const sectionAtBar = (bar) => SECTIONS.find((s) => bar >= s.startBar && bar < s.startBar + s.bars) || SECTIONS[SECTIONS.length - 1];
  const sectionOf = (id) => SECTIONS.find((s) => s.id === id);

  // Envolvente del órgano durante el break: 5 → 300 ms
  const breakAttackMs = (bar) => {
    const s = sectionOf('break');
    const p = Math.min(1, Math.max(0, (bar - s.startBar) / s.bars));
    return 5 + (300 - 5) * p;
  };

  const $ = (sel) => document.querySelector(sel);
  const ui = {
    play: $('#play'), breakBtn: $('#break'),
    section: $('#section'), bar: $('#bar'), attack: $('#attack'), time: $('#time'),
    hint: $('#hint'), canvas: $('#env'), timeline: $('#timeline'),
  };
  const bars = ui.timeline ? [...ui.timeline.querySelectorAll('i')] : [];

  const NAMES = ['D', 'F', 'G', 'A', 'C'];
  const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const D3 = hz(50), F3 = hz(53), A3 = hz(57), D2 = hz(38), A2 = hz(45), C4 = hz(60);
  const D4 = hz(62), F4 = hz(65), A4 = hz(69), C5 = hz(72);

  let ctx = null, comp = null, master = null, delaySend = null, wet = null, noiseBuf = null;
  let playing = false, timer = null, step = 0, nextStepTime = 0;
  let startBeat = 0, playStartTime = 0;

  function initAudio() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();

    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.18;
    comp.connect(ctx.destination);

    // Eco amplio para el espacio del confesionario.
    const delay = ctx.createDelay(1.2);
    delay.delayTime.value = BEAT * 0.75;
    const fb = ctx.createGain(); fb.gain.value = 0.34;
    wet = ctx.createGain(); wet.gain.value = 0.3;
    delaySend = ctx.createGain(); delaySend.gain.value = 1;
    delaySend.connect(delay);
    delay.connect(fb).connect(delay);
    delay.connect(wet);
    newBus();

    // Ruido blanco reutilizable.
    const len = Math.floor(ctx.sampleRate * 1.5);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  function noise(t, dur, level, type, freq, q) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type || 'highpass';
    f.frequency.value = freq || 1600;
    if (q) f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  function kick(t, level = 0.95) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(44, t + 0.12);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(level, t + 0.004); // attack corto: golpea
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + 0.37);
    noise(t, 0.022, 0.3, 'highpass', 2200);
  }

  // Órgano aditivo con attack variable: el protagonista de la pista.
  function organ(t, dur, freqs, attackMs, level) {
    const attack = Math.max(0.0005, attackMs / 1000);
    const partials = [1, 2, 3, 4, 6];
    freqs.forEach((f, idx) => {
      partials.forEach((h, hi) => {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = f * h;
        o.detune.value = idx % 2 ? 4 : -3;
        const g = ctx.createGain();
        const peak = (level / (hi + 1.6)) * (idx === 0 ? 1 : 0.7);
        const decEnd = t + attack + 0.28;
        const holdEnd = Math.max(decEnd, t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(peak, t + attack);
        g.gain.linearRampToValueAtTime(peak * 0.55, decEnd);
        g.gain.setValueAtTime(peak * 0.55, holdEnd);
        g.gain.exponentialRampToValueAtTime(0.0001, holdEnd + 0.18);
        o.connect(g).connect(master);
        if (attackMs < 20) g.connect(delaySend);
        o.start(t);
        o.stop(holdEnd + 0.22);
      });
    });
  }

  const stab = (t, freqs) => organ(t, 0.16, freqs, 2, 0.16);

  function choir(t, dur, freqs, level = 0.1) {
    freqs.forEach((f) => {
      [-7, 0, 7].forEach((det) => {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = f;
        o.detune.value = det;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 850;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(level, t + 0.16);
        g.gain.setValueAtTime(level, t + Math.max(0.16, dur));
        g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.16, dur) + 0.3);
        o.connect(lp).connect(g).connect(master);
        g.connect(delaySend);
        o.start(t);
        o.stop(t + Math.max(0.16, dur) + 0.34);
      });
    });
  }

  function bass(t, dur, freq, level = 0.28) {
    const saw = ctx.createOscillator();
    saw.type = 'sawtooth';
    saw.frequency.value = freq;
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.value = freq / 2;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(900, t);
    lp.frequency.exponentialRampToValueAtTime(220, t + dur);
    lp.Q.value = 6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(level, t + 0.012);
    g.gain.setValueAtTime(level, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    saw.connect(lp);
    sub.connect(lp);
    lp.connect(g).connect(master);
    saw.start(t); sub.start(t);
    saw.stop(t + dur + 0.02); sub.stop(t + dur + 0.02);
  }

  function bell(t, freq, level = 0.14) {
    const car = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const mg = ctx.createGain();
    car.type = 'sine';
    mod.type = 'sine';
    car.frequency.value = freq;
    mod.frequency.value = freq * 2.76;
    mg.gain.setValueAtTime(freq * 1.6, t);
    mg.gain.exponentialRampToValueAtTime(1, t + 0.9);
    mod.connect(mg).connect(car.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(level, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
    car.connect(g).connect(master);
    g.connect(delaySend);
    car.start(t); mod.start(t);
    car.stop(t + 1.6); mod.stop(t + 1.6);
  }

  function hat(t, level = 0.09) {
    noise(t, 0.045, level, 'highpass', 7200);
  }

  let shaper = null;
  function lead(t, dur, freq) {
    if (!shaper) {
      shaper = ctx.createWaveShaper();
      const n = 1024, curve = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const x = (i / (n - 1)) * 2 - 1;
        curve[i] = Math.tanh(x * 3.2);
      }
      shaper.curve = curve;
    }
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = freq;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2600, t);
    lp.frequency.exponentialRampToValueAtTime(700, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.09, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(shaper).connect(lp).connect(g).connect(master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function drone(t, dur) {
    [D2, A2, D3].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = i === 2 ? 'triangle' : 'sawtooth';
      o.frequency.value = f;
      o.detune.value = i * 5 - 5;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 420;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.06, t + 2.2);
      g.gain.setValueAtTime(0.06, t + dur - 1.2);
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(lp).connect(g).connect(master);
      o.start(t);
      o.stop(t + dur + 0.1);
    });
  }

  // ---- Patrón: se agenda por semicorcheas ----
  function scheduleStep(i, t) {
    const beat = i * 0.25;
    const bar = Math.floor(beat / 4);
    const inBar = beat - bar * 4;         // 0..4
    const sec = sectionAtBar(bar);
    const sBar = bar - sec.startBar;      // compás dentro de la sección
    const stepInBar = i % 16;             // 0..15

    const onQuarter = inBar % 1 === 0;
    const onEighth = stepInBar % 2 === 0;

    switch (sec.id) {
      case 'intro': {
        if (sBar === 0 && stepInBar === 0) drone(t, sec.bars * BAR);
        if (bar % 2 === 0 && stepInBar === 0) organ(t, BAR * 1.5, [D3, F3, A3], 180, 0.13);
        if (sBar >= 4 && (bar % 2 === 1) && stepInBar === 8) bell(t, C5);
        if (sBar >= 6 && inBar % 2 === 0) bell(t, D4, 0.08);
        break;
      }
      case 'build': {
        if (sBar === 0 && stepInBar === 0) organ(t, BAR * 1.8, [D3, F3, A3, C4], 90, 0.12);
        if (sBar >= 4 && onQuarter) kick(t, 0.55 + (sBar - 4) * 0.05);
        if (sBar >= 2 && inBar % 2 === 0) bass(t, BEAT * 0.9, D2);
        if (sBar >= 4 && onEighth) hat(t, 0.05);
        if (sBar >= 5 && stepInBar % 4 === 2) stab(t, [D4, F4, A4]);
        break;
      }
      case 'drop1': {
        if (onQuarter) kick(t);
        if (onEighth) hat(t, inBar % 1 === 0.5 ? 0.1 : 0.06);
        if (stepInBar % 4 === 0) bass(t, BEAT * 0.95, D2);
        if (stepInBar % 4 === 2) bass(t, BEAT * 0.7, D2);
        if (stepInBar === 0) choir(t, BAR * 0.95, [D3, A3, D4], 0.07);
        if (stepInBar === 4 || stepInBar === 12) stab(t, [D4, F4, A4, D4 * 2]);
        if (stepInBar === 10) stab(t, [F4, A4, C5]);
        if (sBar === 7 && stepInBar >= 8) hat(t, 0.12);
        break;
      }
      case 'break': {
        if (stepInBar === 0) {
          const a = breakAttackMs(bar);
          organ(t, BAR * 0.98, [D3, F3, A3, D4], a, 0.16);
        }
        if (sBar === 0 && stepInBar === 0) {
          drone(t, sec.bars * BAR);
          choir(t, sec.bars * BAR * 0.96, [D3, A3], 0.08);
        }
        if (stepInBar === 8 && bar % 2 === 1) bell(t, F4, 0.1);
        break;
      }
      case 'drop2': {
        if (onQuarter) kick(t);
        if (onEighth) hat(t, 0.08);
        if (stepInBar % 2 === 0) bass(t, BEAT * 0.45, D2);
        if (stepInBar === 0) choir(t, BAR * 0.95, [D3, A3, D4, F4], 0.09);
        if (stepInBar === 0 || stepInBar === 6 || stepInBar === 10) stab(t, [D4, F4, A4]);
        const leadNotes = [D4, F4, G4, A4, C5, A4, G4, F4];
        if (stepInBar % 2 === 0) lead(t, BEAT * 0.42, leadNotes[(stepInBar / 2) % leadNotes.length]);
        if (bar % 2 === 1 && stepInBar === 12) bell(t, D4, 0.07);
        break;
      }
      case 'outro': {
        if (sBar === 0 && stepInBar === 0) {
          drone(t, sec.bars * BAR);
          organ(t, sec.bars * BAR * 0.9, [D3, F3, A3], 260, 0.1);
        }
        if (sBar < 3 && onQuarter) kick(t, 0.5 - sBar * 0.12);
        if (sBar < 2 && onEighth) bass(t, BEAT * 0.5, D2, 0.2);
        if (sBar >= 5 && (sBar % 2 === 0) && stepInBar === 0) bell(t, A4, 0.09);
        break;
      }
    }
  }

  function tick() {
    const horizon = ctx.currentTime + 0.16;
    while (nextStepTime < horizon) {
      scheduleStep(step, nextStepTime);
      step += 1;
      if (step >= TOTAL_BARS * 16) step = 0;
      nextStepTime += SIX;
    }
  }

  // Cada reproducción usa un bus nuevo: al parar, las voces antiguas quedan aisladas.
  function newBus() {
    if (master) {
      const old = master;
      try { wet.disconnect(old); } catch (_) { /* ya desconectado */ }
      setTimeout(() => { try { old.disconnect(); } catch (_) {} }, 400);
    }
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(comp);
    wet.connect(master);
  }

  function startAt(beatOffset) {
    initAudio();
    if (ctx.state === 'suspended') ctx.resume();
    newBus();
    playing = true;
    startBeat = beatOffset;
    playStartTime = ctx.currentTime + 0.08;
    step = Math.round(beatOffset * 4);
    nextStepTime = playStartTime;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(0.9, ctx.currentTime);
    if (timer) clearInterval(timer);
    timer = setInterval(tick, 25);
    tick();
    ui.play.textContent = '■ Parar';
    ui.play.setAttribute('aria-pressed', 'true');
  }

  function stop() {
    playing = false;
    if (timer) { clearInterval(timer); timer = null; }
    if (master) {
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(0.0001, now + 0.25);
    }
    ui.play.textContent = '▶ Tocar';
    ui.play.setAttribute('aria-pressed', 'false');
  }

  function elapsedBeats() {
    if (!playing) return startBeat;
    const raw = startBeat + Math.max(0, ctx.currentTime - playStartTime) / BEAT;
    return raw % TOTAL_BEATS;   // la pista se repite
  }

  const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  function drawEnvelope(attackMs, active) {
    const c = ui.canvas;
    if (!c) return;
    const g2 = c.getContext('2d');
    const W = c.width, H = c.height;
    g2.clearRect(0, 0, W, H);

    const pad = 26, base = H - 28, top = 18;
    g2.strokeStyle = '#241d1c';
    g2.lineWidth = 1;
    g2.beginPath();
    g2.moveTo(pad, base); g2.lineTo(W - pad, base);
    g2.stroke();

    const totalMs = 900;
    const attack = Math.min(attackMs, 600);
    const x = (ms) => pad + (ms / totalMs) * (W - pad * 2);
    const y = (v) => base - v * (base - top);

    const dec = attack + 240;
    const hold = 620;
    g2.beginPath();
    g2.moveTo(x(0), base);
    g2.lineTo(x(attack), y(1));
    g2.lineTo(x(dec), y(0.55));
    g2.lineTo(x(hold), y(0.55));
    g2.lineTo(x(hold + 180), base);
    g2.strokeStyle = active ? '#d2432f' : '#8a1218';
    g2.lineWidth = 2.2;
    g2.stroke();

    g2.lineWidth = 1;
    g2.setLineDash([3, 4]);
    g2.beginPath();
    g2.moveTo(x(attack), base);
    g2.lineTo(x(attack), y(1));
    g2.strokeStyle = '#d9a441';
    g2.stroke();
    g2.setLineDash([]);

    g2.fillStyle = '#948a80';
    g2.font = '11px ui-sans-serif, system-ui, sans-serif';
    g2.fillText('0', pad, base + 15);
    g2.fillText('attack', Math.min(x(attack) + 4, W - pad - 40), base + 15);
    g2.fillText(`${Math.round(attackMs)} ms`, x(attack) + 4, y(1) + 14);
  }

  function updateUI() {
    const beats = elapsedBeats();
    const bar = Math.min(TOTAL_BARS - 1, Math.floor(beats / 4));
    const sec = sectionAtBar(bar);
    const sBar = bar - sec.startBar;

    let attackMs = 8;
    let hintText;
    if (playing && sec.id === 'break') {
      attackMs = breakAttackMs(bar);
      hintText = `Break: el attack del órgano está en ${Math.round(attackMs)} ms. Escucha cómo el mismo acorde pasa de golpe a oleada.`;
    } else if (playing) {
      hintText = sec.id === 'drop1' || sec.id === 'drop2'
        ? 'Stabs con attack de 2 ms contra el coro y el pad de ataque lento: el contraste es la lección.'
        : sec.id === 'intro' ? 'Órgano con attack de 180 ms: el acorde crece, no golpea.'
        : sec.id === 'build' ? 'Entra el kick: attack de 4 ms. Compara con el bajo que empuja detrás.'
        : 'Se retiran las capas: quedan drone, pad y campana.';
    } else {
      hintText = 'Pulsa Tocar. Durante el break, el attack del órgano se abre de 5 a 300 ms: el mismo acorde pasa de golpe a oleada.';
    }
    if (ui.hint) ui.hint.textContent = hintText;
    if (ui.section) ui.section.textContent = sec.label;
    if (ui.bar) ui.bar.textContent = `${sBar + 1} / ${sec.bars}`;
    if (ui.attack) ui.attack.textContent = `${Math.round(attackMs)} ms`;
    if (ui.time) ui.time.textContent = fmtTime(playing ? (beats * BEAT) : 0);

    const idx = SECTIONS.indexOf(sec);
    bars.forEach((el, k) => {
      el.classList.toggle('active', playing && k === idx);
      el.classList.toggle('on', playing && k < idx);
    });

    drawEnvelope(attackMs, playing);
  }

  function frame() {
    updateUI();
    requestAnimationFrame(frame);
  }

  if (ui.play) {
    ui.play.addEventListener('click', () => {
      if (playing) stop();
      else startAt(0);
    });
  }
  if (ui.breakBtn) {
    ui.breakBtn.addEventListener('click', () => {
      if (playing) stop();
      // pequeño respiro para que el fade de parada no se mezcle con el seek
      setTimeout(() => startAt(sectionOf('break').startBar * 4), 140);
    });
  }

  drawEnvelope(8, false);
  requestAnimationFrame(frame);
})();
