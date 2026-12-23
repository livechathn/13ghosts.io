/**
 * Cifras 3D que explican la cuenta delante del fantasma:
 * - Mismo `id` = la ficha viaja a su nueva posición.
 * - `id` nuevo con `de` = nace desde el centroide de las fichas origen.
 * - `id` que falta = se funde hacia afuera.
 * - `neg: true` = barra superior de vinculum dibujada nítidamente.
 * - `hueco` = casilla pulsante con `?` en Forma.
 * La arena NO hace aritmética: solo dibuja lo que entregan los `pasos` de la cuenta.
 */

const COLORES_ROL = {
  dato: { fg: '#fff8f6', glow: 'rgba(255,248,246,0.22)', borde: 'rgba(255,248,246,0.16)' },
  op: { fg: '#ff6674', glow: 'rgba(255,102,116,0.28)', borde: 'transparent' },
  apoyo: { fg: '#ffd27a', glow: 'rgba(255,210,122,0.34)', borde: 'rgba(255,210,122,0.45)' },
  resultado: { fg: '#7df8d5', glow: 'rgba(125,248,213,0.42)', borde: 'rgba(125,248,213,0.55)' },
  hueco: { fg: '#ff6674', glow: 'rgba(255,102,116,0.55)', borde: '#ff6674' },
};

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function crearTexturaFicha(THREE, { txt, rol, neg, esHueco }) {
  const display = esHueco ? '?' : txt;
  const chars = Math.max(1, display.length);
  const w = Math.min(512, Math.max(128, chars * 92 + 52));
  const h = 160;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  const pal = esHueco ? COLORES_ROL.hueco : (COLORES_ROL[rol] || COLORES_ROL.dato);

  // Fondo sutil solo para fichas de apoyo/resultado/hueco para máxima lectura sobre el fantasma
  if (rol !== 'op') {
    ctx.fillStyle = esHueco ? 'rgba(42, 12, 22, 0.88)' : 'rgba(10, 8, 15, 0.68)';
    const r = 20;
    ctx.beginPath();
    ctx.roundRect(6, 14, w - 12, h - 28, r);
    ctx.fill();

    if (pal.borde !== 'transparent') {
      ctx.strokeStyle = pal.borde;
      ctx.lineWidth = esHueco ? 4.5 : 2.5;
      ctx.stroke();
    }
  }

  // Barra superior de vinculum (cifra negativa)
  if (neg && !esHueco) {
    ctx.strokeStyle = '#ffd27a';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(w * 0.22, 34);
    ctx.lineTo(w * 0.78, 34);
    ctx.stroke();
  }

  ctx.font = `800 ${chars > 3 ? 74 : 92}px ui-monospace, SFMono-Regular, Consolas, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = pal.glow;
  ctx.shadowBlur = 18;
  ctx.fillStyle = pal.fg;
  ctx.fillText(display, w / 2, h / 2 + (neg ? 10 : 2));

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return { texture: tex, aspect: w / h };
}

function calcularLayout(fichas, maxAncho = 5.2) {
  // Agrupa por fila (default 0) y centra horizontalmente respetando el ancho visible real
  const filas = new Map();
  for (const f of fichas) {
    const r = f.fila ?? 0;
    if (!filas.has(r)) filas.set(r, []);
    filas.get(r).push(f);
  }
  const filasOrdenadas = [...filas.keys()].sort((a, b) => a - b);
  const posiciones = new Map();
  const totalFilas = filasOrdenadas.length;
  const altoFila = 1.02;

  filasOrdenadas.forEach((filaKey, idxFila) => {
    const lista = filas.get(filaKey);
    const anchos = lista.map((f) => {
      const len = Math.max(1, String(f.txt).length);
      return f.rol === 'op' ? 0.46 : Math.min(2.6, 0.56 + len * 0.42);
    });
    const gap = 0.14;
    const totalW = anchos.reduce((a, b) => a + b, 0) + gap * Math.max(0, lista.length - 1);
    const escala = totalW > maxAncho ? maxAncho / totalW : 1.0;
    let cursor = (-totalW / 2) * escala;
    const y = ((totalFilas - 1) / 2 - idxFila) * altoFila * escala;

    lista.forEach((f, i) => {
      const w = anchos[i] * escala;
      posiciones.set(f.id, {
        x: cursor + w / 2,
        y,
        z: f.rol === 'resultado' ? 0.25 : 0,
        escala: escala * (f.rol === 'resultado' ? 1.14 : 1.0),
      });
      cursor += w + gap * escala;
    });
  });

  return posiciones;
}

export function crearCifras(THREE) {
  const grupo = new THREE.Group();
  grupo.position.set(0, 0.35, -1.65);

  const activas = new Map(); // id -> { mesh, tex, from, to, prog, dur, saliendo, esHueco, key }
  const geoBase = new THREE.PlaneGeometry(1, 1);
  let anchoMaximo = 5.0;
  let ultimoPaso = null;
  let ultimoMostrarHueco = false;

  function crearEntrada(ficha, esHueco, inicioPos, destinoPos, dur) {
    const key = `${ficha.txt}|${ficha.rol}|${ficha.neg}|${esHueco}`;
    const { texture, aspect } = crearTexturaFicha(THREE, {
      txt: ficha.txt,
      rol: ficha.rol,
      neg: Boolean(ficha.neg),
      esHueco,
    });
    const mat = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geoBase, mat);
    mesh.scale.set(aspect * 0.85 * destinoPos.escala, 0.85 * destinoPos.escala, 1);
    mesh.position.set(inicioPos.x, inicioPos.y, inicioPos.z);
    grupo.add(mesh);

    return {
      mesh,
      tex: texture,
      aspect,
      from: { ...inicioPos },
      to: { ...destinoPos },
      prog: 0,
      dur: Math.max(0.05, dur),
      saliendo: false,
      esHueco,
      key,
    };
  }

  function aplicarPaso(paso, { duracion = 0.28, mostrarHueco = false, inmediato = false } = {}) {
    if (!paso || !paso.fichas) return;
    ultimoPaso = paso;
    ultimoMostrarHueco = mostrarHueco;
    const dur = inmediato ? 0.01 : duracion;
    const layout = calcularLayout(paso.fichas, anchoMaximo);
    const nuevosIds = new Set(paso.fichas.map((f) => f.id));

    // Guardar posiciones previas antes de marcar salientes (para calcular centroides de `de`)
    const prevPos = new Map();
    for (const [id, ent] of activas.entries()) {
      prevPos.set(id, {
        x: ent.mesh.position.x,
        y: ent.mesh.position.y,
        z: ent.mesh.position.z,
        escala: ent.to.escala,
      });
    }

    // Retirar inmediatamente salientes previas que no terminaron, y fundir rápido las que desaparecen
    for (const [id, ent] of [...activas.entries()]) {
      if (ent.saliendo) {
        grupo.remove(ent.mesh);
        ent.tex.dispose();
        ent.mesh.material.dispose();
        activas.delete(id);
      } else if (!nuevosIds.has(id)) {
        ent.saliendo = true;
        ent.from = prevPos.get(id);
        ent.to = { x: ent.from.x, y: ent.from.y - 0.14, z: ent.from.z - 0.25, escala: ent.from.escala * 0.5 };
        ent.prog = 0;
        ent.dur = Math.max(0.04, dur * 0.42);
      }
    }

    // Actualizar existentes o crear nuevas (naciendo desde `de` si existe)
    for (const f of paso.fichas) {
      const dest = layout.get(f.id);
      const esHueco = Boolean(mostrarHueco && paso.hueco === f.id);
      const key = `${f.txt}|${f.rol}|${f.neg}|${esHueco}`;
      const existente = activas.get(f.id);

      if (existente && !existente.saliendo) {
        existente.from = prevPos.get(f.id);
        existente.to = dest;
        existente.prog = 0;
        existente.dur = dur;
        existente.esHueco = esHueco;
        if (existente.key !== key) {
          existente.tex.dispose();
          const nueva = crearTexturaFicha(THREE, { txt: f.txt, rol: f.rol, neg: Boolean(f.neg), esHueco });
          existente.tex = nueva.texture;
          existente.aspect = nueva.aspect;
          existente.mesh.material.map = nueva.texture;
          existente.mesh.material.needsUpdate = true;
          existente.key = key;
        }
      } else {
        let origen = { x: dest.x, y: dest.y + 0.35, z: dest.z - 0.25, escala: dest.escala * 0.72 };
        if (Array.isArray(f.de) && f.de.length > 0) {
          const fuentes = f.de.map((fid) => prevPos.get(fid)).filter(Boolean);
          if (fuentes.length > 0) {
            const cx = fuentes.reduce((a, p) => a + p.x, 0) / fuentes.length;
            const cy = fuentes.reduce((a, p) => a + p.y, 0) / fuentes.length;
            origen = { x: cx, y: cy, z: dest.z - 0.15, escala: dest.escala * 0.78 };
          }
        }
        if (existente) {
          grupo.remove(existente.mesh);
          existente.tex.dispose();
          existente.mesh.material.dispose();
        }
        activas.set(f.id, crearEntrada(f, esHueco, origen, dest, dur));
      }
    }
  }

  function mostrarTextoDirecto(texto, { inmediato = false } = {}) {
    // Representa la cuenta completa en 3D grande y legible delante del fantasma
    const partes = texto.split(/\s+/).filter(Boolean);
    const fichas = partes.map((p, i) => ({
      id: `q_${i}`,
      txt: p,
      rol: p === '+' || p === '−' || p === '×' ? 'op' : 'dato',
      neg: false,
      fila: 0,
      col: i,
    }));
    aplicarPaso({ clave: 'directo', fichas, hueco: null }, { duracion: 0.22, inmediato });
  }

  function limpiar() {
    ultimoPaso = null;
    for (const ent of activas.values()) {
      grupo.remove(ent.mesh);
      ent.tex.dispose();
      ent.mesh.material.dispose();
    }
    activas.clear();
  }

  function setAnchoMaximo(w) {
    anchoMaximo = Math.max(2.0, w);
    if (ultimoPaso) {
      aplicarPaso(ultimoPaso, { duracion: 0.01, mostrarHueco: ultimoMostrarHueco, inmediato: true });
    }
  }

  function actualizar(dt, tiempo, { reduced = false } = {}) {
    let enMovimiento = false;
    for (const [id, ent] of [...activas.entries()]) {
      if (ent.prog < 1) {
        ent.prog = Math.min(1, ent.prog + dt / ent.dur);
        enMovimiento = true;
      }
      const k = reduced ? 1 : easeOutCubic(ent.prog);
      const x = ent.from.x + (ent.to.x - ent.from.x) * k;
      const y = ent.from.y + (ent.to.y - ent.from.y) * k;
      const z = ent.from.z + (ent.to.z - ent.from.z) * k;
      const esc = ent.from.escala + (ent.to.escala - ent.from.escala) * k;

      ent.mesh.position.set(x, y, z);
      const pulso = ent.esHueco && !reduced ? 1 + 0.06 * Math.sin(tiempo * 5.2) : 1;
      ent.mesh.scale.set(ent.aspect * 0.85 * esc * pulso, 0.85 * esc * pulso, 1);

      if (ent.saliendo) {
        ent.mesh.material.opacity = Math.max(0, 1 - k);
        if (ent.prog >= 1) {
          grupo.remove(ent.mesh);
          ent.tex.dispose();
          ent.mesh.material.dispose();
          activas.delete(id);
        }
      } else {
        ent.mesh.material.opacity = Math.min(1, k * 1.25);
        if (ent.esHueco && !reduced) enMovimiento = true;
      }
    }
    return enMovimiento;
  }

  function dispose() {
    limpiar();
    geoBase.dispose();
  }

  return {
    grupo,
    aplicarPaso,
    mostrarTextoDirecto,
    setAnchoMaximo,
    limpiar,
    actualizar,
    dispose,
  };
}
