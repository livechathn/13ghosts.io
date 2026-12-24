/** Curva de pérdida en SVG: hasta dos series, un solo eje, lectura al pasar por encima. */
const NS = 'http://www.w3.org/2000/svg';
const M = { iz: 34, de: 10, ar: 8, ab: 22 };

export function crearCurva(caja, leyenda) {
  let series = [];
  let azar = null;
  let guia = null;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('role', 'img');
  const globo = document.createElement('div');
  globo.className = 'globo';
  globo.hidden = true;
  caja.append(svg, globo);

  const el = (n, a, padre = svg) => {
    const e = document.createElementNS(NS, n);
    for (const k in a) e.setAttribute(k, a[k]);
    padre.append(e);
    return e;
  };
  let esc = null;

  function pintar() {
    const w = caja.clientWidth;
    const h = caja.clientHeight;
    if (!w) return;
    svg.replaceChildren();
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const datos = series.flatMap((s) => s.puntos);
    const xMax = Math.max(100, ...datos.map((p) => p[0]));
    let min = Math.min(0, Math.floor(Math.min(0, ...datos.map((p) => p[1]))));
    let max = Math.min(20, Math.max(4, Math.ceil(Math.max(0, ...datos.map((p) => p[1])))));
    if (min < -12) min = -12;
    const x = (v) => M.iz + (v / xMax) * (w - M.iz - M.de);
    const y = (v) => M.ar + ((max - Math.min(max, Math.max(min, v))) / (max - min)) * (h - M.ar - M.ab);
    esc = { x, xMax, w };
    const salto = max - min > 8 ? 4 : max - min > 5 ? 2 : 1;
    for (let v = min; v <= max; v += salto) {
      el('line', { x1: M.iz, x2: w - M.de, y1: y(v), y2: y(v), stroke: '#29262f' });
      el('text', { x: M.iz - 8, y: y(v) + 4, 'text-anchor': 'end' }).textContent = v;
    }
    el('text', { x: M.iz, y: h - 4 }).textContent = '0';
    el('text', { x: w - M.de, y: h - 4, 'text-anchor': 'end' }).textContent = xMax;
    if (azar) {
      el('line', { x1: M.iz, x2: w - M.de, y1: y(azar.v), y2: y(azar.v), stroke: '#b3adba', 'stroke-width': 1.5, 'stroke-dasharray': '6 4' });
      el('text', { x: w - M.de, y: y(azar.v) - 6, 'text-anchor': 'end' }).textContent = `${azar.nombre} ${azar.v.toFixed(2)}`;
    }
    for (const s of series) {
      if (!s.puntos.length) continue;
      el('polyline', { points: s.puntos.map((p) => `${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join(' '), fill: 'none', stroke: s.color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
      const u = s.puntos.at(-1);
      el('circle', { cx: x(u[0]), cy: y(u[1]), r: 4, fill: s.color, stroke: '#07050a', 'stroke-width': 2 });
    }
    guia = el('line', { y1: M.ar, y2: h - M.ab, stroke: '#b3adba', visibility: 'hidden' });
  }

  svg.addEventListener('pointermove', (e) => {
    const larga = series.reduce((a, s) => (s.puntos.length > (a?.puntos.length || 0) ? s : a), null);
    if (!esc || !larga) return;
    const px = e.clientX - svg.getBoundingClientRect().left;
    let p = larga.puntos[0];
    for (const q of larga.puntos) if (Math.abs(esc.x(q[0]) - px) < Math.abs(esc.x(p[0]) - px)) p = q;
    const gx = esc.x(p[0]);
    guia.setAttribute('x1', gx);
    guia.setAttribute('x2', gx);
    guia.setAttribute('visibility', 'visible');
    globo.replaceChildren();
    globo.append(String(p[0]));
    for (const s of series) {
      const q = s.puntos.find((z) => z[0] === p[0]);
      if (!q) continue;
      const d = document.createElement('div');
      const b = document.createElement('b');
      b.textContent = q[1].toFixed(2);
      d.append(b, ` ${s.nombre}`);
      globo.append(d);
    }
    globo.hidden = false;
    globo.style.left = `${Math.min(Math.max(0, gx + 10), esc.w - globo.offsetWidth)}px`;
  });
  svg.addEventListener('pointerleave', () => { globo.hidden = true; guia?.setAttribute('visibility', 'hidden'); });
  new ResizeObserver(pintar).observe(caja);

  return {
    poner(nuevas, linea, titulo) {
      series = nuevas;
      azar = linea;
      svg.setAttribute('aria-label', [titulo, ...series.filter((s) => s.puntos.length).map((s) => `${s.nombre}: ${s.puntos.at(-1)[1].toFixed(2)}`)].join('. '));
      leyenda.replaceChildren(...series.map((s) => {
        const e = document.createElement('span');
        e.style.setProperty('--c', s.color);
        e.textContent = s.nombre;
        return e;
      }));
      pintar();
    },
  };
}
