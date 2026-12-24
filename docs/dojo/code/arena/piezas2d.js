/** Misma interfaz que piezas.js, en HTML y canvas 2D: para equipos sin WebGL. */
const fmt = (v) => (Number.isNaN(v) ? 'NaN' : v === Infinity ? 'inf' : v === -Infinity ? '-inf' : String(Number(v.toFixed(2))));

export function crearPiezas2D(caja) {
  let monta = null;
  const nodo = (clase, texto) => { const e = document.createElement('div'); e.className = clase; if (texto !== undefined) e.textContent = texto; return e; };

  function operacion(traza) {
    const vistas = new Map();
    const raiz = nodo('p2');
    for (const m of traza.matrices) {
      const bloque = nodo('p2-m');
      const g = nodo('p2-g');
      g.style.gridTemplateColumns = `${m.etqF ? 'auto ' : ''}repeat(${m.cols}, minmax(0, 46px))`;
      if (m.etqC) { if (m.etqF) g.append(nodo('p2-e')); m.etqC.forEach((s) => g.append(nodo('p2-e', s))); }
      const celdas = [];
      for (let k = 0; k < m.filas * m.cols; k++) {
        if (m.etqF && k % m.cols === 0) g.append(nodo('p2-e', m.etqF[k / m.cols]));
        const c = nodo('p2-c');
        celdas.push(c);
        g.append(c);
      }
      bloque.append(nodo('p2-n', m.nombre), g);
      raiz.append(bloque);
      vistas.set(m.id, celdas);
    }
    caja.replaceChildren(raiz);
    monta = {
      total: traza.pasos.length,
      ir(paso, avance) {
        const val = new Map(traza.matrices.map((m) => [m.id, m.valores.slice()]));
        for (let i = 0; i <= paso; i++) {
          if (i === paso && avance < 0.6) break;
          for (const e of traza.pasos[i].escribe) val.get(e.m)[e.k] = e.valor;
        }
        const p = traza.pasos[paso];
        for (const [id, celdas] of vistas) celdas.forEach((c, k) => {
          const lee = p?.lee.some((x) => x.m === id && x.k === k);
          const esc = p && avance >= 0.6 && p.escribe.some((x) => x.m === id && x.k === k);
          c.textContent = fmt(val.get(id)[k]);
          c.className = `p2-c${lee ? ' lee' : ''}${esc ? ' esc' : ''}${(lee || esc) && !p.bien ? ' mal' : ''}`;
        });
      },
    };
  }

  function recorrido(rec) {
    const por = new Map(rec.etapas.map((e) => [e.id, e]));
    const raiz = nodo('p2');
    caja.replaceChildren(raiz);
    let visto = '';
    const pinta = (e, actual) => {
      const b = nodo(`p2-m${actual ? ' actual' : ''}`);
      const c = document.createElement('canvas');
      c.width = e.cols;
      c.height = e.filas;
      c.style.width = `${Math.min(280, Math.max(16, e.cols * 18))}px`;
      c.style.height = `${e.filas * 16}px`;
      const fin = e.valores.filter(Number.isFinite).map(Math.abs);
      const max = Math.max(1e-9, ...fin);
      const k = c.getContext('2d');
      e.valores.forEach((v, i) => {
        k.fillStyle = !Number.isFinite(v) ? '#1d1a23' : `color-mix(in oklab, ${v < 0 ? '#3987e5' : '#7fe0a8'} ${Math.round((Math.abs(v) / max) * 100)}%, #173324)`;
        k.fillRect(i % e.cols, Math.floor(i / e.cols), 1, 1);
      });
      b.append(nodo('p2-n', e.nombre), c);
      return b;
    };
    monta = {
      total: rec.etapas.length + 1,
      ir(paso) {
        const i = Math.max(0, paso);
        if (visto === String(i)) return;
        visto = String(i);
        const e = rec.etapas[i];
        raiz.replaceChildren(...(e ? [...e.desde.map((d) => pinta(por.get(d))), pinta(e, true)] : [pinta(por.get('dz')), pinta(por.get('x'), true)]));
      },
    };
  }

  return {
    operacion, recorrido,
    ir: (p, a) => monta?.ir(p, a),
    total: () => monta?.total || 0,
    cerrar() { monta = null; caja.replaceChildren(); },
  };
}
