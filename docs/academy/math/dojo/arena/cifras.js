/**
 * Cifras 3D de luz pura (sin cajas ni aspecto de botones):
 * - Mismo material luminoso que el fantasma: doble aura + núcleo incandescente.
 * - El hueco en Forma es una herida vertical de luz que late, no una caja con "?".
 * - Mismo `id` = viaja; `id` nuevo con `de` = nace del centroide; `id` ausente = se funde rápido.
 * - `neg: true` = barra de luz dorada flotante (vinculum).
 * La arena NO hace aritmética: solo representa los `pasos` de la cuenta.
 */

const PALETA_LUZ = {
  dato: { core: '#fffaf8', inner: '#ffdce2', halo: 'rgba(255, 62, 92, 0.72)' },
  op: { core: '#ff8a96', inner: '#ff3858', halo: 'rgba(255, 46, 76, 0.85)' },
  apoyo: { core: '#fff4d4', inner: '#ffd27a', halo: 'rgba(255, 174, 66, 0.82)' },
  resultado: { core: '#ebfff8', inner: '#7df8d5', halo: 'rgba(60, 232, 180, 0.85)' },
};

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function crearTexturaHueco(THREE) {
  const w = 144;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // Halo difuso carmesí de la herida
  const grad = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, 68);
  grad.addColorStop(0, 'rgba(255, 120, 140, 0.92)');
  grad.addColorStop(0.32, 'rgba(255, 36, 72, 0.58)');
  grad.addColorStop(0.75, 'rgba(180, 12, 44, 0.14)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Fisura / herida vertical afilada (rombo orgánico luminoso)
  ctx.save();
  ctx.shadowColor = '#ff2e4c';
  ctx.shadowBlur = 24;
  ctx.beginPath();
  ctx.moveTo(w / 2, 22);
  ctx.quadraticCurveTo(w / 2 + 22, h / 2, w / 2, h - 22);
  ctx.quadraticCurveTo(w / 2 - 22, h / 2, w / 2, 22);
  ctx.closePath();
  ctx.fillStyle = '#ff3655';
  ctx.fill();

  // Núcleo blanco incandescente interior
  ctx.beginPath();
  ctx.moveTo(w / 2, 40);
  ctx.quadraticCurveTo(w / 2 + 8, h / 2, w / 2, h - 40);
  ctx.quadraticCurveTo(w / 2 - 8, h / 2, w / 2, 40);
  ctx.closePath();
  ctx.fillStyle = '#fff5f2';
  ctx.fill();

  // Dos trazos finos laterales como chispas de tensión
  ctx.strokeStyle = 'rgba(255, 210, 122, 0.78)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 38, h / 2);
  ctx.lineTo(w / 2 - 22, h / 2);
  ctx.moveTo(w / 2 + 22, h / 2);
  ctx.lineTo(w / 2 + 38, h / 2);
  ctx.stroke();

  // Signo "?" claro dentro de la herida para que cualquier primerizo sepa qué completar
  ctx.font = '900 96px ui-monospace, SFMono-Regular, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(7, 5, 10, 0.95)';
  ctx.shadowBlur = 16;
  ctx.fillStyle = 'rgba(7, 5, 10, 0.8)';
  ctx.fillText('?', w / 2, h / 2 + 4);
  ctx.shadowColor = 'rgba(255, 62, 92, 0.9)';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#fffaf8';
  ctx.fillText('?', w / 2, h / 2 + 4);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return { texture: tex, aspect: w / h };
}

const SUPER_MAP = {
  '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4',
  '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9',
};

function textoFicha(ficha, idioma) {
  if (!ficha) return '';
  return idioma === 'en' && ficha.txtEn ? String(ficha.txtEn) : String(ficha.txt ?? '');
}

function dibujarTextoConSuperindice(ctx, txt, cx, cy, fontSize) {
  const s = String(txt);
  const tieneSuper = /[⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(s);
  if (!tieneSuper) {
    ctx.font = `900 ${fontSize}px ui-monospace, SFMono-Regular, Consolas, monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(s, cx, cy);
    return;
  }
  const supSize = Math.round(fontSize * 0.56);
  const segs = [];
  let totalW = 0;
  for (const ch of s) {
    const esSup = ch in SUPER_MAP;
    const sz = esSup ? supSize : fontSize;
    const disp = esSup ? SUPER_MAP[ch] : ch;
    ctx.font = `900 ${sz}px ui-monospace, SFMono-Regular, Consolas, monospace`;
    const w = ctx.measureText(disp).width;
    segs.push({ disp, sz, w, esSup });
    totalW += w;
  }
  ctx.textAlign = 'left';
  let x = cx - totalW / 2;
  for (const seg of segs) {
    ctx.font = `900 ${seg.sz}px ui-monospace, SFMono-Regular, Consolas, monospace`;
    ctx.fillText(seg.disp, x, seg.esSup ? cy - fontSize * 0.28 : cy);
    x += seg.w;
  }
  ctx.textAlign = 'center';
}

function crearTexturaFicha(THREE, { txt, rol, neg, esHueco }) {
  if (esHueco) return crearTexturaHueco(THREE);

  const chars = Math.max(1, txt.length);
  const esFrase = chars > 12;
  const fontSize = chars > 22 ? 44 : chars > 14 ? 52 : chars > 7 ? 62 : chars > 4 ? 76 : chars > 2 ? 92 : 114;
  const anchoPorChar = esFrase ? Math.round(fontSize * 0.68) : 92;
  const w = Math.min(1280, Math.max(140, chars * anchoPorChar + 72));
  const h = 192;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  const pal = PALETA_LUZ[rol] || PALETA_LUZ.dato;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const cy = h / 2 + (neg ? 14 : 4);

  // Halo elíptico oscuro suave dentro de la textura (se desvanece antes de tocar cualquier borde)
  ctx.save();
  ctx.translate(w / 2, cy);
  ctx.scale(w * 0.45, h * 0.44);
  const bgRad = ctx.createRadialGradient(0, 0, 0.14, 0, 0, 1);
  bgRad.addColorStop(0, 'rgba(7, 5, 10, 0.90)');
  bgRad.addColorStop(0.54, 'rgba(7, 5, 10, 0.56)');
  bgRad.addColorStop(0.86, 'rgba(7, 5, 10, 0.08)');
  bgRad.addColorStop(1, 'rgba(7, 5, 10, 0)');
  ctx.fillStyle = bgRad;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Sombra oscura sutil para separar la cifra de luz sobre el fantasma sin usar cajas
  ctx.save();
  ctx.shadowColor = 'rgba(4, 2, 8, 0.95)';
  ctx.shadowBlur = 22;
  ctx.fillStyle = 'rgba(4, 2, 8, 0.85)';
  dibujarTextoConSuperindice(ctx, txt, w / 2, cy, fontSize);
  ctx.restore();

  // Resplandor exterior del mismo color que el fantasma / energía
  ctx.save();
  ctx.shadowColor = pal.halo;
  ctx.shadowBlur = 30;
  ctx.fillStyle = pal.inner;
  dibujarTextoConSuperindice(ctx, txt, w / 2, cy, fontSize);
  ctx.restore();

  // Núcleo incandescente nítido
  ctx.save();
  ctx.shadowColor = pal.inner;
  ctx.shadowBlur = 10;
  ctx.fillStyle = pal.core;
  dibujarTextoConSuperindice(ctx, txt, w / 2, cy, fontSize);
  ctx.restore();

  // Barra superior de luz dorada para vinculum (neg: true)
  if (neg) {
    ctx.save();
    ctx.strokeStyle = '#ffd27a';
    ctx.shadowColor = 'rgba(255, 190, 80, 0.95)';
    ctx.shadowBlur = 18;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(w * 0.2, 34);
    ctx.lineTo(w * 0.8, 34);
    ctx.stroke();
    ctx.strokeStyle = '#fff9e6';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return { texture: tex, aspect: w / h };
}

function calcularLayout(fichas, maxAncho = 5.2, idioma = 'es') {
  const filas = new Map();
  for (const f of fichas) {
    const r = f.fila ?? 0;
    if (!filas.has(r)) filas.set(r, []);
    filas.get(r).push(f);
  }
  const filasOrdenadas = [...filas.keys()].sort((a, b) => a - b);
  const posiciones = new Map();
  const totalFilas = filasOrdenadas.length;
  const altoFila = totalFilas >= 3 ? 0.96 : 1.08;

  filasOrdenadas.forEach((filaKey, idxFila) => {
    const lista = filas.get(filaKey);
    const densa = lista.length >= 6;
    const anchos = lista.map((f) => {
      const len = Math.max(1, textoFicha(f, idioma).length);
      return f.rol === 'op' ? (densa ? 0.34 : 0.44) : Math.min(2.75, (densa ? 0.44 : 0.52) + len * (densa ? 0.38 : 0.44));
    });
    const gap = densa ? 0.08 : 0.14;
    const totalW = anchos.reduce((a, b) => a + b, 0) + gap * Math.max(0, lista.length - 1);
    const escala = totalW > maxAncho ? maxAncho / totalW : 1.0;
    let cursor = (-totalW / 2) * escala;
    const y = ((totalFilas - 1) / 2 - idxFila) * altoFila * escala;

    lista.forEach((f, i) => {
      const w = anchos[i] * escala;
      posiciones.set(f.id, {
        x: cursor + w / 2,
        y,
        z: f.rol === 'resultado' ? 0.28 : 0,
        escala: escala * (f.rol === 'resultado' ? 1.24 : 1.06),
      });
      cursor += w + gap * escala;
    });
  });

  return posiciones;
}

export function crearCifras(THREE, { idioma: idiomaInicial = 'es' } = {}) {
  const grupo = new THREE.Group();
  grupo.position.set(0, 0.42, -1.65);

  const activas = new Map();
  const geoBase = new THREE.PlaneGeometry(1, 1);
  let anchoMaximo = 5.0;
  let idiomaActual = idiomaInicial;
  let ultimoPaso = null;
  let ultimoMostrarHueco = false;

  function crearEntrada(ficha, esHueco, inicioPos, destinoPos, dur) {
    const txt = textoFicha(ficha, idiomaActual);
    const key = `${txt}|${ficha.rol}|${ficha.neg}|${esHueco}`;
    const { texture, aspect } = crearTexturaFicha(THREE, {
      txt,
      rol: ficha.rol,
      neg: Boolean(ficha.neg),
      esHueco,
    });
    const mat = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      depthTest: false,
      blending: THREE.NormalBlending,
    });
    const mesh = new THREE.Mesh(geoBase, mat);
    mesh.renderOrder = 5;
    mesh.scale.set(aspect * 0.94 * destinoPos.escala, 0.94 * destinoPos.escala, 1);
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
    const layout = calcularLayout(paso.fichas, anchoMaximo, idiomaActual);
    const nuevosIds = new Set(paso.fichas.map((f) => f.id));

    const prevPos = new Map();
    for (const [id, ent] of activas.entries()) {
      prevPos.set(id, {
        x: ent.mesh.position.x,
        y: ent.mesh.position.y,
        z: ent.mesh.position.z,
        escala: ent.to.escala,
      });
    }

    for (const [id, ent] of [...activas.entries()]) {
      if (ent.saliendo) {
        grupo.remove(ent.mesh);
        ent.tex.dispose();
        ent.mesh.material.dispose();
        activas.delete(id);
      } else if (!nuevosIds.has(id)) {
        ent.saliendo = true;
        ent.from = prevPos.get(id);
        ent.to = { x: ent.from.x, y: ent.from.y - 0.14, z: ent.from.z - 0.25, escala: ent.from.escala * 0.45 };
        ent.prog = 0;
        ent.dur = Math.max(0.04, dur * 0.4);
      }
    }

    for (const f of paso.fichas) {
      const dest = layout.get(f.id);
      const esHueco = Boolean(mostrarHueco && paso.hueco === f.id);
      const txt = textoFicha(f, idiomaActual);
      const key = `${txt}|${f.rol}|${f.neg}|${esHueco}`;
      const existente = activas.get(f.id);

      if (existente && !existente.saliendo) {
        existente.from = prevPos.get(f.id);
        existente.to = dest;
        existente.prog = 0;
        existente.dur = dur;
        existente.esHueco = esHueco;
        if (existente.key !== key) {
          existente.tex.dispose();
          const nueva = crearTexturaFicha(THREE, { txt, rol: f.rol, neg: Boolean(f.neg), esHueco });
          existente.tex = nueva.texture;
          existente.aspect = nueva.aspect;
          existente.mesh.material.map = nueva.texture;
          existente.mesh.material.needsUpdate = true;
          existente.key = key;
        }
      } else {
        let origen = { x: dest.x, y: dest.y + 0.3, z: dest.z - 0.25, escala: dest.escala * 0.7 };
        if (Array.isArray(f.de) && f.de.length > 0) {
          const fuentes = f.de.map((fid) => prevPos.get(fid)).filter(Boolean);
          if (fuentes.length > 0) {
            const cx = fuentes.reduce((a, p) => a + p.x, 0) / fuentes.length;
            const cy = fuentes.reduce((a, p) => a + p.y, 0) / fuentes.length;
            origen = { x: cx, y: cy, z: dest.z - 0.12, escala: dest.escala * 0.78 };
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

  function partirEnDosLineas(str) {
    const s = String(str || '').trim();
    const idxComa = s.indexOf(', ');
    if (idxComa > 0 && idxComa < s.length - 3) {
      return [s.slice(0, idxComa + 1), s.slice(idxComa + 2)];
    }
    const palabras = s.split(/\s+/);
    const mitad = Math.ceil(palabras.length / 2);
    return [palabras.slice(0, mitad).join(' '), palabras.slice(mitad).join(' ')];
  }

  function mostrarTextoDirecto(texto, { inmediato = false, textoEn = null } = {}) {
    const partes = texto.split(/\s+/).filter(Boolean);
    const esPreguntaLarga = texto.length > 18 || partes.length > 5;
    if (esPreguntaLarga) {
      const [l1Es, l2Es] = partirEnDosLineas(texto);
      const [l1En, l2En] = textoEn ? partirEnDosLineas(textoEn) : [undefined, undefined];
      const fichas = [
        { id: 'q_l0', txt: l1Es, txtEn: l1En, rol: 'dato', neg: false, fila: 0, col: 0 },
        { id: 'q_l1', txt: l2Es, txtEn: l2En, rol: 'dato', neg: false, fila: 1, col: 0 },
      ];
      aplicarPaso({ clave: 'directo', fichas, hueco: null }, { duracion: 0.2, inmediato });
      return;
    }
    const partesEn = textoEn ? String(textoEn).split(/\s+/).filter(Boolean) : null;
    const fichas = partes.map((p, i) => ({
      id: `q_${i}`,
      txt: p,
      txtEn: partesEn && partesEn[i] ? partesEn[i] : undefined,
      rol: p === '+' || p === '−' || p === '×' || p === '÷' ? 'op' : 'dato',
      neg: false,
      fila: 0,
      col: i,
    }));
    aplicarPaso({ clave: 'directo', fichas, hueco: null }, { duracion: 0.2, inmediato });
  }

  function setIdioma(nuevoIdioma) {
    idiomaActual = nuevoIdioma === 'en' ? 'en' : 'es';
    if (ultimoPaso) {
      aplicarPaso(ultimoPaso, { duracion: 0.01, mostrarHueco: ultimoMostrarHueco, inmediato: true });
    }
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
      const pulso = ent.esHueco && !reduced ? 1 + 0.1 * Math.sin(tiempo * 6.2) : 1;
      ent.mesh.scale.set(ent.aspect * 0.94 * esc * pulso, 0.94 * esc * pulso, 1);

      if (ent.saliendo) {
        ent.mesh.material.opacity = Math.max(0, 1 - k);
        if (ent.prog >= 1) {
          grupo.remove(ent.mesh);
          ent.tex.dispose();
          ent.mesh.material.dispose();
          activas.delete(id);
        }
      } else {
        ent.mesh.material.opacity = Math.min(1, k * 1.3);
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
    setIdioma,
    limpiar,
    actualizar,
    dispose,
  };
}
