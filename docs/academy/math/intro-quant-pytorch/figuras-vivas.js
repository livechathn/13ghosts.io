// Figuras vivas para la lección de quant: se dibujan en canvas, sin PNG.
// Sin dependencias. Reemplaza las imágenes retornos.png y perdida.png.
(() => {
  'use strict';

  const ZH = (document.documentElement.lang || '').toLowerCase().startsWith('zh');
  const L = ZH
    ? { date: '日期', ret: '对数收益率', epoch: '训练轮次', mse: '训练 MSE', zero: '0', fail: '无法加载序列' }
    : { date: 'Fecha', ret: 'Log-retorno', epoch: 'Época', mse: 'MSE de entrenamiento', zero: '0', fail: 'No se pudo cargar la serie' };

  const ACCENT = '#cf4a6b';
  const GRID = 'rgba(255,255,255,.09)';
  const DIM = 'rgba(232,225,214,.62)';

  const heights = new WeakMap();

  function setup(canvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || 900;
    const h = heights.get(canvas) || Number(canvas.getAttribute('height')) || 320;
    heights.set(canvas, h);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.height = h + 'px';
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  function frame(ctx, w, h, pad) {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = GRID;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad.l, pad.t);
    ctx.lineTo(pad.l, h - pad.b);
    ctx.lineTo(w - pad.r, h - pad.b);
    ctx.stroke();
  }

  function label(ctx, text, x, y, align) {
    ctx.fillStyle = DIM;
    ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = align || 'left';
    ctx.fillText(text, x, y);
  }

  function drawReturns(canvas, data) {
    const { ctx, w, h } = setup(canvas);
    const pad = { l: 52, r: 16, t: 16, b: 34 };
    frame(ctx, w, h, pad);

    let lo = Infinity, hi = -Infinity;
    for (const v of data) { if (v < lo) lo = v; if (v > hi) hi = v; }
    const span = Math.max(Math.abs(lo), Math.abs(hi)) * 1.1 || 0.01;
    lo = -span; hi = span;

    const X = (i) => pad.l + (i / (data.length - 1)) * (w - pad.l - pad.r);
    const Y = (v) => pad.t + ((hi - v) / (hi - lo)) * (h - pad.t - pad.b);
    const y0 = Y(0);

    // Área bajo la curva hacia la línea cero, para leer el signo.
    ctx.beginPath();
    ctx.moveTo(X(0), y0);
    data.forEach((v, i) => ctx.lineTo(X(i), Y(v)));
    ctx.lineTo(X(data.length - 1), y0);
    ctx.closePath();
    ctx.fillStyle = 'rgba(207,74,107,.12)';
    ctx.fill();

    ctx.beginPath();
    data.forEach((v, i) => (i ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v))));
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.strokeStyle = GRID;
    ctx.beginPath();
    ctx.moveTo(pad.l, y0);
    ctx.lineTo(w - pad.r, y0);
    ctx.stroke();

    label(ctx, hi.toFixed(2), 8, pad.t + 4);
    label(ctx, L.zero, 8, y0 + 4);
    label(ctx, lo.toFixed(2), 8, h - pad.b);
    label(ctx, L.ret, pad.l, h - 8);
    label(ctx, L.date, w - pad.r, h - 8, 'right');
  }

  function drawLoss(canvas, history) {
    const { ctx, w, h } = setup(canvas);
    const pad = { l: 62, r: 16, t: 16, b: 34 };
    frame(ctx, w, h, pad);

    const lg = (v) => Math.log10(Math.max(v, 1e-12));
    let lo = lg(history[0]), hi = lg(history[0]);
    for (const v of history) { const t = lg(v); if (t < lo) lo = t; if (t > hi) hi = t; }
    const span = Math.max(hi - lo, 0.05);
    lo -= span * 0.08; hi += span * 0.08;

    const X = (i) => pad.l + (i / (history.length - 1)) * (w - pad.l - pad.r);
    const Y = (v) => pad.t + ((hi - lg(v)) / (hi - lo)) * (h - pad.t - pad.b);

    ctx.beginPath();
    history.forEach((v, i) => (i ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v))));
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    label(ctx, '1e' + Math.round(hi), 8, pad.t + 4);
    label(ctx, '1e' + Math.round(lo), 8, h - pad.b);
    label(ctx, L.epoch, pad.l, h - 8);
    label(ctx, L.mse, w - pad.r, h - 8, 'right');
  }

  // Mismo procedimiento que el cuaderno: cinco retornos previos, objetivo el sexto,
  // escala calculada solo con el tramo de entrenamiento y SGD con lr 0.05.
  function trainLoss(returns, cutoff) {
    const dates = returns.dates, vals = returns.vals;
    const X = [], y = [], isTrain = [];
    for (let i = 5; i < vals.length; i++) {
      X.push(vals.slice(i - 5, i));
      y.push(vals[i]);
      isTrain.push(dates[i] < cutoff);
    }
    const n = X[0].length;
    const mean = new Array(n).fill(0), scale = new Array(n).fill(0);
    let count = 0;
    for (let i = 0; i < X.length; i++) {
      if (!isTrain[i]) continue;
      count++;
      for (let j = 0; j < n; j++) mean[j] += X[i][j];
    }
    for (let j = 0; j < n; j++) mean[j] /= count;
    for (let i = 0; i < X.length; i++) {
      if (!isTrain[i]) continue;
      for (let j = 0; j < n; j++) scale[j] += (X[i][j] - mean[j]) ** 2;
    }
    for (let j = 0; j < n; j++) scale[j] = Math.max(Math.sqrt(scale[j] / count), 1e-8);

    // Generador determinista para que la curva no cambie entre cargas.
    let seed = 13;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    const k = 1 / Math.sqrt(n);
    const wgt = Array.from({ length: n }, () => (rand() * 2 - 1) * k);
    let bias = (rand() * 2 - 1) * k;

    const history = [];
    for (let epoch = 0; epoch < 200; epoch++) {
      const gw = new Array(n).fill(0);
      let gb = 0, loss = 0, seen = 0;
      for (let i = 0; i < X.length; i++) {
        if (!isTrain[i]) continue;
        let pred = bias;
        for (let j = 0; j < n; j++) pred += wgt[j] * ((X[i][j] - mean[j]) / scale[j]);
        const err = pred - y[i];
        loss += err * err;
        seen++;
        gb += (2 * err) / seen;
        for (let j = 0; j < n; j++) gw[j] += (2 * err * ((X[i][j] - mean[j]) / scale[j])) / seen;
      }
      for (let j = 0; j < n; j++) wgt[j] -= 0.05 * gw[j];
      bias -= 0.05 * gb;
      history.push(loss / seen);
    }
    return history;
  }

  function parseCSV(text) {
    const lines = text.trim().split(/\r?\n/);
    const head = lines[0].split(',');
    const di = head.indexOf('date'), ci = head.indexOf('close');
    const dates = [], closes = [];
    for (let i = 1; i < lines.length; i++) {
      const parts = lines[i].split(',');
      if (parts.length <= Math.max(di, ci)) continue;
      dates.push(parts[di].trim());
      closes.push(Number(parts[ci]));
    }
    const vals = [];
    for (let i = 1; i < closes.length; i++) vals.push(Math.log(closes[i] / closes[i - 1]));
    return { dates: dates.slice(1), vals };
  }

  const csvCandidates = () => {
    const out = [];
    const attr = document.querySelector('[data-fig-csv]');
    if (attr) out.push(attr.getAttribute('data-fig-csv'));
    out.push('btc-usdt-diario.csv', '../btc-usdt-diario.csv', '../../btc-usdt-diario.csv');
    return [...new Set(out)];
  };

  async function loadCSV() {
    for (const url of csvCandidates()) {
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        const text = await res.text();
        if (text.includes('close')) return parseCSV(text);
      } catch (_) { /* siguiente ruta */ }
    }
    return null;
  }

  async function main() {
    const returnsCanvases = [...document.querySelectorAll('canvas[data-fig="returns"]')];
    const lossCanvas = document.querySelector('canvas[data-fig="loss"]');
    if (!returnsCanvases.length && !lossCanvas) return;

    const data = await loadCSV();
    if (!data) {
      for (const c of [...returnsCanvases, lossCanvas]) {
        if (!c) continue;
        const { ctx, w, h } = setup(c);
        ctx.fillStyle = DIM;
        ctx.font = '12px ui-sans-serif, system-ui, sans-serif';
        ctx.fillText(L.fail, 16, h / 2);
      }
      return;
    }

    const paints = [];
    for (const canvas of returnsCanvases) paints.push(() => drawReturns(canvas, data.vals));
    if (lossCanvas) {
      const history = trainLoss(data, '2024-08-01');
      paints.push(() => drawLoss(lossCanvas, history));
    }
    const paint = () => paints.forEach((fn) => fn());
    paint();

    let raf = 0;
    window.addEventListener('resize', () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(paint);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', main);
  else main();
})();
