/**
 * Escena three.js de las piezas del transformer para Dojo Code.
 * - operacion(traza): matrices 3D con valores legibles, arcos y paquetes de datos
 *   que salen de las celdas leídas (o de fuera si `fuera: true`) y caen en la salida.
 * - recorrido(rec): flujo completo por las etapas del modelo y gradiente de regreso.
 * - ir(paso, avance): 100 % determinista (también hacia atrás), sin reloj propio ni Math.random.
 * - Render bajo demanda (solo en ir, resize o montaje), sin lazo permanente.
 */

const COL_FONDO = '#07050a';
const COL_BAJO = '#173324';
const COL_ALTO = '#7fe0a8';
const COL_NEG = '#3987e5';
const COL_ERR = '#ff8a80';
const COL_TEXTO = '#f2eff4';
const COL_TEXTO_OSCURO = '#04140b';
const COL_INF = '#0d0b12';
const COL_MURO = '#221d2b';
const PITCH_CAMARA = -Math.atan2(0.91, 0.41); // perpendicular exacta al rayo de cámara (0, 0.91, 0.41)

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const easeInOut = (x) => {
  const t = clamp01(x);
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
};

export function formatearCelda(v) {
  if (Number.isNaN(v)) return 'NaN';
  if (v === Infinity) return 'inf';
  if (v === -Infinity) return '-inf';
  if (Math.abs(v) < 1e-9) return '0';
  const abs = Math.abs(v);
  if (abs >= 100) return String(Math.round(v));
  if (abs >= 10) return String(Number(v.toFixed(1)));
  return String(Number(v.toFixed(2)));
}

/**
 * Color determinista [r, g, b] en 0..1 según magnitud y signo.
 * Positivos: #173324 -> #7fe0a8; negativos: #173324 -> #3987e5; -Infinity: #14111a; NaN: #ff8a80.
 */
export function colorValor(v, escala = 1) {
  if (Number.isNaN(v)) return [1.0, 0.541, 0.502]; // #ff8a80
  if (v === -Infinity) return [0.051, 0.043, 0.071]; // #0d0b12 (claramente apagada)
  if (v === Infinity) return [0.498, 0.878, 0.659];
  const base = [0.09, 0.2, 0.141]; // #173324
  const mag = clamp01(Math.sqrt(Math.abs(v) / Math.max(escala, 1e-6)));
  const dest = v < 0 ? [0.224, 0.529, 0.898] : [0.498, 0.878, 0.659]; // #3987e5 / #7fe0a8
  return [
    base[0] + (dest[0] - base[0]) * mag,
    base[1] + (dest[1] - base[1]) * mag,
    base[2] + (dest[2] - base[2]) * mag,
  ];
}

/**
 * Devuelve '#04140b' cuando la celda es clara y '#f2eff4' cuando es oscura.
 */
export function colorTextoCelda(v, escala = 1, { activo = false, error = false } = {}) {
  if (v === -Infinity) return '#9b93a8';
  if (error) return COL_TEXTO_OSCURO;
  const [r, g, b] = colorValor(v, escala);
  const rFin = activo ? r + (0.498 - r) * 0.35 : r;
  const gFin = activo ? g + (0.878 - g) * 0.35 : g;
  const bFin = activo ? b + (0.659 - b) * 0.35 : b;
  const lum = 0.299 * rFin + 0.587 * gFin + 0.114 * bFin;
  return lum > 0.42 ? COL_TEXTO_OSCURO : COL_TEXTO;
}

/**
 * Reconstruye de forma 100 % determinista los valores de todas las matrices de una traza
 * hasta el índice `hastaPaso` (exclusivo si `incluirActual` es false, inclusivo si es true).
 */
export function estadoValoresOperacion(traza, pasoIdx, incluirActual = false) {
  const mapa = new Map();
  for (const m of traza.matrices) {
    mapa.set(m.id, m.valores.slice());
  }
  const limite = incluirActual ? Math.min(pasoIdx, traza.pasos.length - 1) : Math.min(pasoIdx - 1, traza.pasos.length - 1);
  for (let p = 0; p <= limite; p++) {
    const step = traza.pasos[p];
    if (!step || step.error) break;
    for (const e of step.escribe || []) {
      const arr = mapa.get(e.m);
      if (arr && Number.isInteger(e.k) && e.k >= 0 && e.k < arr.length) {
        arr[e.k] = e.valor;
      }
    }
  }
  return mapa;
}

/**
 * Calcula la escala máxima finita de una traza para normalizar colores y alturas.
 */
export function escalaTraza(traza) {
  let maxAbs = 1;
  for (const m of traza.matrices) {
    for (const v of m.valores) {
      if (Number.isFinite(v) && Math.abs(v) > maxAbs) maxAbs = Math.abs(v);
    }
  }
  for (const p of traza.pasos) {
    for (const e of p.escribe || []) {
      if (Number.isFinite(e.valor) && Math.abs(e.valor) > maxAbs) maxAbs = Math.abs(e.valor);
    }
  }
  return maxAbs;
}

/**
 * Calcula posiciones 3D (x, z) limpias y centradas para 1, 2 o 3 matrices de una operación.
 * Devuelve { items: [{ matriz, cx, cz, ancho, alto, paso }], bounds: { minX, maxX, minZ, maxZ } }.
 */
export function calcularLayoutOperacion(matrices) {
  const paso = 1.06;
  const gapX = 1.05;
  // Con letras de columna, el título necesita una fila más de aire.
  const gapZ = matrices.some((m) => m.etqC) ? 1.75 : 1.05;

  const dims = matrices.map((m) => ({
    matriz: m,
    ancho: m.cols * paso,
    alto: m.filas * paso,
    padIzq: m.etqF ? 0.68 : 0.14,
    padArr: (m.etqC ? 0.86 : 0.14) + 0.56,
  }));

  const items = [];
  if (dims.length === 1) {
    items.push({ ...dims[0], cx: 0, cz: 0, paso });
  } else if (dims.length === 2) {
    const totalW = dims[0].ancho + dims[1].ancho + gapX;
    const x0 = -totalW / 2 + dims[0].ancho / 2;
    const x1 = totalW / 2 - dims[1].ancho / 2;
    items.push({ ...dims[0], cx: x0, cz: 0, paso });
    items.push({ ...dims[1], cx: x1, cz: 0, paso });
  } else {
    // 3 matrices: entradas a la izquierda (apiladas si son anchas, o en fila superior) y salida a la derecha
    const entradas = dims.filter((d) => d.matriz.rol !== 'salida');
    const salidas = dims.filter((d) => d.matriz.rol === 'salida');
    const izquierda = entradas.length ? entradas : dims.slice(0, 2);
    const derecha = salidas.length ? salidas : dims.slice(2);

    const izqW = Math.max(...izquierda.map((d) => d.ancho));
    const derW = Math.max(...derecha.map((d) => d.ancho));
    const totalW = izqW + derW + gapX * 1.15;
    const xIzq = -totalW / 2 + izqW / 2;
    const xDer = totalW / 2 - derW / 2;

    const izqTotalH = izquierda.reduce((s, d) => s + d.alto, 0) + gapZ * (izquierda.length - 1);
    let curZ = -izqTotalH / 2;
    for (const d of izquierda) {
      items.push({ ...d, cx: xIzq, cz: curZ + d.alto / 2, paso });
      curZ += d.alto + gapZ;
    }
    const derTotalH = derecha.reduce((s, d) => s + d.alto, 0) + gapZ * (derecha.length - 1);
    let curZD = -derTotalH / 2;
    for (const d of derecha) {
      items.push({ ...d, cx: xDer, cz: curZD + d.alto / 2, paso });
      curZD += d.alto + gapZ;
    }
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const it of items) {
    minX = Math.min(minX, it.cx - it.ancho / 2 - it.padIzq);
    maxX = Math.max(maxX, it.cx + it.ancho / 2 + 0.35);
    minZ = Math.min(minZ, it.cz - it.alto / 2 - it.padArr);
    maxZ = Math.max(maxZ, it.cz + it.alto / 2 + 0.45);
  }
  // Centrar exactamente alrededor de (0, 0)
  const shiftX = (minX + maxX) / 2;
  const shiftZ = (minZ + maxZ) / 2;
  for (const it of items) {
    it.cx -= shiftX;
    it.cz -= shiftZ;
  }
  return {
    items,
    bounds: {
      minX: minX - shiftX,
      maxX: maxX - shiftX,
      minZ: minZ - shiftZ,
      maxZ: maxZ - shiftZ,
    },
  };
}

/**
 * Calcula posiciones 3D (x, z) en 4 filas ordenadas para las etapas de `crearRecorrido()`.
 * Soporta matrices desde 5×1 (`nll`) hasta 5×28 (`p`, `dz`) sin recortes en 360×300 / 640×380.
 */
export function calcularLayoutRecorrido(etapas) {
  const filasIds = [
    ['x', 'q', 'k', 'v'],
    ['s', 'm', 'a', 'z'],
    ['h', 'p'],
    ['nll', 'dz'],
  ];
  const porId = new Map(etapas.map((e) => [e.id, e]));
  const usados = new Set();
  const filas = [];

  for (const ids of filasIds) {
    const fila = [];
    for (const id of ids) {
      if (porId.has(id)) {
        fila.push(porId.get(id));
        usados.add(id);
      }
    }
    if (fila.length) filas.push(fila);
  }
  const extras = etapas.filter((e) => !usados.has(e.id));
  if (extras.length) filas.push(extras);

  const cellZ = 0.24;
  const gapX = 0.62;
  const gapZ = 0.92;
  const items = [];

  const dimsDe = (etapa) => {
    const cellX = etapa.cols >= 20 ? 0.14 : etapa.cols >= 8 ? 0.23 : etapa.cols === 1 ? 0.42 : 0.27;
    return {
      etapa,
      cellX,
      cellZ,
      ancho: Math.max(0.42, etapa.cols * cellX),
      alto: Math.max(0.42, etapa.filas * cellZ),
    };
  };

  let curZ = 0;
  for (let rIdx = 0; rIdx < filas.length; rIdx++) {
    const rowDims = filas[rIdx].map(dimsDe);
    const rowW = rowDims.reduce((s, d) => s + d.ancho, 0) + gapX * (rowDims.length - 1);
    const rowH = Math.max(...rowDims.map((d) => d.alto));
    let curX = -rowW / 2;
    for (const d of rowDims) {
      items.push({
        ...d,
        cx: curX + d.ancho / 2,
        cz: curZ + rowH / 2,
      });
      curX += d.ancho + gapX;
    }
    curZ += rowH + gapZ;
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const it of items) {
    minX = Math.min(minX, it.cx - it.ancho / 2 - 0.25);
    maxX = Math.max(maxX, it.cx + it.ancho / 2 + 0.25);
    minZ = Math.min(minZ, it.cz - it.alto / 2 - 0.55);
    maxZ = Math.max(maxZ, it.cz + it.alto / 2 + 0.3);
  }
  const shiftX = (minX + maxX) / 2;
  const shiftZ = (minZ + maxZ) / 2;
  for (const it of items) {
    it.cx -= shiftX;
    it.cz -= shiftZ;
  }

  return {
    items,
    bounds: {
      minX: minX - shiftX,
      maxX: maxX - shiftX,
      minZ: minZ - shiftZ,
      maxZ: maxZ - shiftZ,
    },
  };
}

/**
 * Etiqueta corta legible para cada etapa del recorrido.
 */
function nombreEtapaRecorrido(etapa) {
  if (etapa.id === 'm') return 'mask';
  if (etapa.id === 'a') return 'softmax';
  return etapa.nombre || etapa.id;
}

/**
 * Cadena de aristas inversas para el último paso (gradiente regresando de dz hacia x).
 */
export function aristasGradiente(etapas) {
  const aristas = [];
  const orden = etapas.map((e) => e.id);
  const idxDe = new Map(orden.map((id, i) => [id, i]));
  // Recorrer de atrás hacia adelante: cada etapa manda gradiente a sus `desde`
  for (let i = etapas.length - 1; i >= 0; i--) {
    const e = etapas[i];
    if (e.id === 'nll') continue; // la pérdida es escalar; el gradiente arranca en dz
    for (const src of e.desde || []) {
      if (idxDe.has(src)) {
        aristas.push({ de: e.id, a: src, nivel: (etapas.length - 1 - i) / Math.max(1, etapas.length - 1) });
      }
    }
  }
  return aristas;
}

/**
 * Calcula foco de cámara determinista (targetX, targetZ, spanX, spanZ) para `recorrido(rec)`
 * únicamente a partir de `(paso, avance)`:
 * - paso -1 y paso final (gradiente): plano general completo.
 * - paso 0..n-1: transición suave (avance 0..0.35) hacia la etapa activa + sus fuentes `desde`.
 */
export function calcularFocoRecorrido(layoutRec, rec, paso, avance) {
  const nEtapas = rec.etapas.length;
  const full = {
    tx: 0,
    tz: 0,
    spanX: Math.max(2, layoutRec.bounds.maxX - layoutRec.bounds.minX),
    spanZ: Math.max(2, layoutRec.bounds.maxZ - layoutRec.bounds.minZ),
  };
  if (paso < 0 || paso >= nEtapas) return full;

  const porId = new Map(layoutRec.items.map((it) => [it.etapa.id, it]));
  const focoDePaso = (idx) => {
    if (idx < 0 || idx >= nEtapas) return full;
    const etapa = rec.etapas[idx];
    const ids = [etapa.id, ...(etapa.desde || [])];
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const id of ids) {
      const it = porId.get(id);
      if (!it) continue;
      minX = Math.min(minX, it.cx - it.ancho / 2 - 0.45);
      maxX = Math.max(maxX, it.cx + it.ancho / 2 + 0.45);
      minZ = Math.min(minZ, it.cz - it.alto / 2 - 0.72);
      maxZ = Math.max(maxZ, it.cz + it.alto / 2 + 0.45);
    }
    if (!Number.isFinite(minX)) return full;
    return {
      tx: (minX + maxX) / 2,
      tz: (minZ + maxZ) / 2,
      spanX: Math.max(3.2, maxX - minX),
      spanZ: Math.max(2.4, maxZ - minZ),
    };
  };

  const destino = focoDePaso(paso);
  const origen = paso === 0 ? full : focoDePaso(paso - 1);
  const k = easeInOut(clamp01(avance / 0.35));
  return {
    tx: origen.tx + (destino.tx - origen.tx) * k,
    tz: origen.tz + (destino.tz - origen.tz) * k,
    spanX: origen.spanX + (destino.spanX - origen.spanX) * k,
    spanZ: origen.spanZ + (destino.spanZ - origen.spanZ) * k,
  };
}

/**
 * Devuelve la posición 3D (x, z) de la celda `k` en un bloque del layout.
 * Si `fuera` es true o `k` cae fuera de rango, devuelve una posición claramente fuera del borde.
 */
export function posicionCelda(item, k, fuera = false) {
  const { matriz: m, cx, cz, paso } = item;
  const x0 = cx - ((m.cols - 1) * paso) / 2;
  const z0 = cz - ((m.filas - 1) * paso) / 2;
  if (!fuera && Number.isInteger(k) && k >= 0 && k < m.filas * m.cols) {
    const fila = Math.floor(k / m.cols);
    const col = k % m.cols;
    return [x0 + col * paso, z0 + fila * paso];
  }
  // Posición determinista fuera de la matriz (a la derecha/abajo según k)
  const dir = k < 0 ? -1 : 1;
  return [
    cx + dir * ((m.cols * paso) / 2 + 0.85),
    cz + (dir > 0 ? (m.filas * paso) / 2 + 0.45 : -(m.filas * paso) / 2 - 0.35),
  ];
}

function crearCanvasTextoMatriz(matriz, valores, opts = {}) {
  const cellPx = 160;
  const c = document.createElement('canvas');
  c.width = Math.max(1, matriz.cols * cellPx);
  c.height = Math.max(1, matriz.filas * cellPx);
  pintarCanvasTextoMatriz(c, matriz, valores, opts);
  return c;
}

function pintarCanvasTextoMatriz(c, matriz, valores, { escala = 1, activos = new Set(), errores = new Set() } = {}) {
  const ctx = c.getContext && c.getContext('2d');
  if (!ctx) return;
  const cellPx = c.width / Math.max(1, matriz.cols);
  ctx.clearRect(0, 0, c.width, c.height);

  for (let fila = 0; fila < matriz.filas; fila++) {
    for (let col = 0; col < matriz.cols; col++) {
      const k = fila * matriz.cols + col;
      const v = valores[k];
      const x = col * cellPx;
      const y = fila * cellPx;
      const esErr = errores.has(k);
      const esAct = activos.has(k);

      // Celda -Infinity: fondo oscuro apagado + rayado diagonal claro e inequívoco
      if (v === -Infinity) {
        ctx.fillStyle = 'rgba(13, 11, 18, 0.72)';
        ctx.fillRect(x + 4, y + 4, cellPx - 8, cellPx - 8);
        ctx.strokeStyle = 'rgba(242, 239, 244, 0.34)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x + 12, y + cellPx - 12);
        ctx.lineTo(x + cellPx - 12, y + 12);
        ctx.moveTo(x + 12, y + cellPx * 0.56);
        ctx.lineTo(x + cellPx * 0.56, y + 12);
        ctx.moveTo(x + cellPx * 0.44, y + cellPx - 12);
        ctx.lineTo(x + cellPx - 12, y + cellPx * 0.44);
        ctx.stroke();
      }

      // Marco fino si está activa o con error
      if (esErr || esAct) {
        ctx.strokeStyle = esErr ? COL_ERR : COL_ALTO;
        ctx.lineWidth = 7;
        ctx.strokeRect(x + 6, y + 6, cellPx - 12, cellPx - 12);
      }

      // Valor numérico grande y nítido con contraste automático (#04140b en celdas claras)
      const txt = formatearCelda(v);
      const fontSize = txt.length >= 5 ? 40 : txt.length === 4 ? 48 : 58;
      ctx.fillStyle = colorTextoCelda(v, escala, { activo: esAct, error: esErr });
      ctx.font = `700 ${fontSize}px ui-monospace, Menlo, Consolas, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, x + cellPx / 2, y + cellPx / 2 + 2);
    }
  }
}

function crearEtiquetaPlane(THREE, texto, anchoMundo, altoMundo, colorHex = COL_TEXTO, align = 'center', renderer = null) {
  const c = document.createElement('canvas');
  // Misma proporción que el plano (letras sin estirar) y letra reducida solo si no cabe.
  c.height = 96;
  c.width = Math.max(96, Math.round((96 * anchoMundo) / altoMundo));
  const ctx = c.getContext && c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = colorHex;
    const letra = Math.min(66, Math.floor((c.width - 20) / (String(texto).length * 0.62)));
    ctx.font = `700 ${letra}px ui-monospace, Menlo, Consolas, monospace`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    const tx = align === 'left' ? 10 : align === 'right' ? c.width - 10 : c.width / 2;
    ctx.fillText(String(texto), tx, c.height / 2 + 2);
  }
  const tex = new THREE.CanvasTexture(c);
  if (THREE.LinearMipmapLinearFilter) {
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
  }
  if (renderer?.capabilities && typeof renderer.capabilities.getMaxAnisotropy === 'function') {
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  }
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 1, depthWrite: false });
  // Orientada mirando directo a la cámara (perpendicular al rayo), nunca acostada en el suelo
  const geo = new THREE.PlaneGeometry(anchoMundo, altoMundo).rotateX(PITCH_CAMARA);
  const mesh = new THREE.Mesh(geo, mat);
  return { mesh, geo, mat, tex };
}

export async function crearPiezas(caja, { alPerder = () => {}, threeModule = null } = {}) {
  const THREE = threeModule || (await import(new URL('../../../board/vendor/three.module.min.js', import.meta.url).href));
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'low-power' });
  renderer.setClearColor(COL_FONDO, 1);
  const dprMax = typeof window !== 'undefined' && window.innerWidth < 768 ? 1.5 : 2;
  renderer.setPixelRatio(Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, dprMax));
  renderer.domElement.setAttribute('aria-hidden', 'true');
  caja.replaceChildren(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight('#ffffff', '#1a1720', 1.45));
  const sol = new THREE.DirectionalLight('#ffffff', 1.75);
  sol.position.set(-4, 12, 6);
  scene.add(sol);

  const root = new THREE.Group();
  scene.add(root);

  const boxGeo = new THREE.BoxGeometry(0.92, 1, 0.92).translate(0, 0.5, 0);
  const cellMat = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.08 });
  const packetGeo = new THREE.BoxGeometry(0.32, 0.32, 0.32);
  const packetMat = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.15 });
  const basePlateMat = new THREE.MeshBasicMaterial({ color: COL_MURO });

  const mtx = new THREE.Matrix4();
  const tmpCol = new THREE.Color();
  const colOk = new THREE.Color(COL_ALTO);
  const colErr = new THREE.Color(COL_ERR);

  let modo = null; // 'operacion' | 'recorrido'
  let trazaActual = null;
  let recActual = null;
  let layoutOp = null;
  let layoutRec = null;
  let gradAristas = [];
  let escalaActual = 1;
  let boundsActual = { minX: -3, maxX: 3, minZ: -2, maxZ: 2 };
  let focoActual = { tx: 0, tz: 0, spanX: 6, spanZ: 4 };
  let ultimoPaso = -1;
  let ultimoAvance = 0;
  let vivo = true;

  // Recursos dinámicos de la escena montada actual
  let opBlocks = []; // [{ item, mesh, overlayMesh, overlayGeo, overlayMat, overlayTex, overlayCanvas, baseGeo, baseMesh, labels, lastKey }]
  let recBlocks = []; // [{ item, idx, escala, mesh, baseGeo, baseMesh, label }]
  let packetMesh = null;
  let packetMax = 0;
  let arcLines = []; // [{ line, geo, mat }]

  function limpiarEscena() {
    for (const b of opBlocks) {
      root.remove(b.mesh);
      b.mesh.dispose();
      root.remove(b.baseMesh);
      b.baseGeo.dispose();
      if (b.overlayMesh) {
        root.remove(b.overlayMesh);
        b.overlayGeo.dispose();
        b.overlayMat.dispose();
        b.overlayTex.dispose();
      }
      for (const lb of b.labels) {
        root.remove(lb.mesh);
        lb.geo.dispose();
        lb.mat.dispose();
        lb.tex.dispose();
      }
    }
    opBlocks = [];

    for (const b of recBlocks) {
      root.remove(b.mesh);
      b.mesh.dispose();
      root.remove(b.baseMesh);
      b.baseGeo.dispose();
      if (b.label) {
        root.remove(b.label.mesh);
        b.label.geo.dispose();
        b.label.mat.dispose();
        b.label.tex.dispose();
      }
    }
    recBlocks = [];

    if (packetMesh) {
      root.remove(packetMesh);
      packetMesh.dispose();
      packetMesh = null;
      packetMax = 0;
    }

    for (const a of arcLines) {
      root.remove(a.line);
      a.geo.dispose();
      a.mat.dispose();
    }
    arcLines = [];
  }

  function encuadrarYDibujar() {
    if (!vivo) return;
    const w = caja.clientWidth || 360;
    const h = caja.clientHeight || 300;
    if (!w || !h) return;

    renderer.setSize(w, h, false);
    camera.aspect = w / h;

    const spanX = Math.max(1.8, focoActual.spanX);
    const spanZ = Math.max(1.6, focoActual.spanZ);
    const vFovRad = (camera.fov * Math.PI) / 180;
    const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * camera.aspect);

    // Llenar ~87 % del ancho o alto útil sin cortar en 550x340, 358x320, 360x300 y 640x380
    const ocupacion = 0.87;
    const distH = (spanX * 0.5 / ocupacion) / Math.tan(hFovRad / 2);
    const distV = ((spanZ * 0.5 * 0.91 + 0.24) / ocupacion) / Math.tan(vFovRad / 2);
    const dist = Math.max(distH, distV, 2.6);

    const tx = focoActual.tx || 0;
    const tz = focoActual.tz || 0;
    camera.position.set(tx, dist * 0.91, tz + dist * 0.41);
    camera.lookAt(tx, 0.14, tz + 0.04);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }

  function crearArcosPool(cantidad) {
    for (let i = 0; i < cantidad; i++) {
      const geo = new THREE.BufferGeometry();
      const pos = new Float32Array(17 * 3);
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.LineBasicMaterial({ color: COL_ALTO, transparent: true, opacity: 0.72 });
      const line = new THREE.Line(geo, mat);
      line.visible = false;
      root.add(line);
      arcLines.push({ line, geo, mat });
    }
  }

  function operacion(traza) {
    if (!vivo) return;
    limpiarEscena();
    modo = 'operacion';
    trazaActual = traza;
    recActual = null;
    escalaActual = escalaTraza(traza);
    layoutOp = calcularLayoutOperacion(traza.matrices);
    boundsActual = layoutOp.bounds;
    focoActual = {
      tx: 0,
      tz: 0,
      spanX: boundsActual.maxX - boundsActual.minX,
      spanZ: boundsActual.maxZ - boundsActual.minZ,
    };

    for (const item of layoutOp.items) {
      const m = item.matriz;
      const totalCeldas = m.filas * m.cols;
      const mesh = new THREE.InstancedMesh(boxGeo, cellMat, totalCeldas);
      mesh.frustumCulled = false;
      root.add(mesh);

      const baseGeo = new THREE.BoxGeometry(item.ancho + 0.18, 0.06, item.alto + 0.18);
      const baseMesh = new THREE.Mesh(baseGeo, basePlateMat);
      baseMesh.position.set(item.cx, -0.04, item.cz);
      root.add(baseMesh);

      const overlayCanvas = crearCanvasTextoMatriz(m, m.valores, { escala: escalaActual });
      const overlayTex = new THREE.CanvasTexture(overlayCanvas);
      if (THREE.LinearMipmapLinearFilter) {
        overlayTex.generateMipmaps = true;
        overlayTex.minFilter = THREE.LinearMipmapLinearFilter;
      }
      if (renderer?.capabilities && typeof renderer.capabilities.getMaxAnisotropy === 'function') {
        overlayTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      }
      const overlayMat = new THREE.MeshBasicMaterial({ map: overlayTex, transparent: true, depthWrite: false });
      const overlayGeo = new THREE.PlaneGeometry(item.ancho, item.alto).rotateX(-Math.PI / 2);
      const overlayMesh = new THREE.Mesh(overlayGeo, overlayMat);
      overlayMesh.position.set(item.cx, 0.42, item.cz);
      root.add(overlayMesh);

      const labels = [];
      // Título de la matriz arriba mirando a cámara
      const titleColor = m.rol === 'salida' ? COL_ALTO : COL_TEXTO;
      const lbTitle = crearEtiquetaPlane(THREE, m.nombre, Math.max(2.0, item.ancho * 0.85), 0.66, titleColor, 'center', renderer);
      lbTitle.mesh.position.set(item.cx, 0.34, item.cz - item.alto / 2 - (m.etqC ? 1.0 : 0.42));
      root.add(lbTitle.mesh);
      labels.push(lbTitle);

      // Etiquetas de filas (etqF) a la izquierda mirando a cámara
      if (Array.isArray(m.etqF)) {
        const z0 = item.cz - ((m.filas - 1) * item.paso) / 2;
        m.etqF.forEach((etq, fIdx) => {
          const lb = crearEtiquetaPlane(THREE, etq, 0.82, 0.56, COL_TEXTO, 'right', renderer);
          lb.mesh.position.set(item.cx - item.ancho / 2 - 0.46, 0.3, z0 + fIdx * item.paso);
          root.add(lb.mesh);
          labels.push(lb);
        });
      }

      // Etiquetas de columnas (etqC) arriba mirando a cámara
      if (Array.isArray(m.etqC)) {
        const x0 = item.cx - ((m.cols - 1) * item.paso) / 2;
        m.etqC.forEach((etq, cIdx) => {
          const lb = crearEtiquetaPlane(THREE, etq, 1.05, 0.54, COL_TEXTO, 'center', renderer);
          lb.mesh.position.set(x0 + cIdx * item.paso, 0.3, item.cz - item.alto / 2 - 0.36);
          root.add(lb.mesh);
          labels.push(lb);
        });
      }

      opBlocks.push({
        item,
        mesh,
        baseGeo,
        baseMesh,
        overlayCanvas,
        overlayTex,
        overlayMat,
        overlayGeo,
        overlayMesh,
        labels,
        lastKey: '',
      });
    }

    // Pool de paquetes voladores + arcos según el máximo de lecturas en la traza
    let maxVuelos = 2;
    for (const p of traza.pasos) {
      const nLee = Math.max(1, (p.lee || []).length);
      const nEsc = Math.max(1, (p.escribe || []).length);
      maxVuelos = Math.max(maxVuelos, nLee * nEsc);
    }
    packetMax = Math.min(maxVuelos, 24);
    packetMesh = new THREE.InstancedMesh(packetGeo, packetMat, packetMax);
    packetMesh.frustumCulled = false;
    packetMesh.count = 0;
    root.add(packetMesh);
    crearArcosPool(packetMax);

    ir(-1, 0);
  }

  function actualizarOperacion(pasoRaw, avanceRaw) {
    if (!trazaActual || !layoutOp) return;
    const totalPasos = trazaActual.pasos.length;
    const paso = Math.max(-1, Math.min(totalPasos - 1, Math.trunc(pasoRaw)));
    const avance = clamp01(Number.isFinite(avanceRaw) ? avanceRaw : 0);
    const step = paso >= 0 ? trazaActual.pasos[paso] : null;
    const yaAterrizo = Boolean(step && !step.error && avance >= 0.78);

    const valoresMapa = estadoValoresOperacion(trazaActual, paso, yaAterrizo);
    const esMal = Boolean(step && (!step.bien || step.error));

    const activosPorMat = new Map();
    const erroresPorMat = new Map();
    const marcar = (mapa, mId, k) => {
      if (!mapa.has(mId)) mapa.set(mId, new Set());
      mapa.get(mId).add(k);
    };

    if (step) {
      for (const l of step.lee || []) {
        if (!l.fuera) marcar(l.fuera || esMal ? erroresPorMat : activosPorMat, l.m, l.k);
      }
      for (const e of step.escribe || []) {
        marcar(esMal ? erroresPorMat : activosPorMat, e.m, e.k);
      }
      if (step.error) {
        for (const b of opBlocks) {
          if (b.item.matriz.rol === 'salida') {
            for (let k = 0; k < b.item.matriz.filas * b.item.matriz.cols; k++) marcar(erroresPorMat, b.item.matriz.id, k);
          }
        }
      }
    }

    const bloquePorId = new Map();
    for (const b of opBlocks) {
      const m = b.item.matriz;
      bloquePorId.set(m.id, b);
      const vals = valoresMapa.get(m.id) || m.valores;
      const actSet = activosPorMat.get(m.id) || new Set();
      const errSet = erroresPorMat.get(m.id) || new Set();
      const x0 = b.item.cx - ((m.cols - 1) * b.item.paso) / 2;
      const z0 = b.item.cz - ((m.filas - 1) * b.item.paso) / 2;

      let maxH = 0.22;
      for (let fila = 0; fila < m.filas; fila++) {
        for (let col = 0; col < m.cols; col++) {
          const k = fila * m.cols + col;
          const v = vals[k];
          const [r, g, bl] = colorValor(v, escalaActual);
          const magH = v === -Infinity ? 0.025 : Number.isFinite(v) ? 0.14 + 0.24 * clamp01(Math.sqrt(Math.abs(v) / escalaActual)) : 0.08;
          const lift = errSet.has(k) || actSet.has(k) ? 0.1 * Math.sin(avance * Math.PI) : 0;
          const hCelda = magH + lift;
          if (hCelda > maxH) maxH = hCelda;

          mtx.makeScale(1, hCelda, 1).setPosition(x0 + col * b.item.paso, 0, z0 + fila * b.item.paso);
          b.mesh.setMatrixAt(k, mtx);

          tmpCol.setRGB(r, g, bl);
          if (errSet.has(k)) tmpCol.lerp(colErr, 0.55);
          else if (actSet.has(k)) tmpCol.lerp(colOk, 0.35);
          b.mesh.setColorAt(k, tmpCol);
        }
      }
      b.mesh.instanceMatrix.needsUpdate = true;
      if (b.mesh.instanceColor) b.mesh.instanceColor.needsUpdate = true;
      b.overlayMesh.position.y = maxH + 0.04;

      // Repintar texto solo si cambiaron valores o resaltado
      const key = `${paso}:${yaAterrizo ? 1 : 0}:${actSet.size}:${errSet.size}`;
      if (key !== b.lastKey) {
        b.lastKey = key;
        pintarCanvasTextoMatriz(b.overlayCanvas, m, vals, { escala: escalaActual, activos: actSet, errores: errSet });
        b.overlayTex.needsUpdate = true;
      }
    }

    // Paquetes de datos volando de `lee` hacia `escribe` + arcos parabólicos
    let pktCount = 0;
    for (const a of arcLines) a.line.visible = false;

    if (step && !step.error && (step.lee || []).length > 0 && (step.escribe || []).length > 0) {
      const vuelo = easeInOut((avance - 0.1) / 0.72);
      const pares = [];
      for (const l of step.lee) {
        for (const e of step.escribe) pares.push([l, e]);
      }

      for (let i = 0; i < Math.min(pares.length, packetMax); i++) {
        const [lee, esc] = pares[i];
        const bOrig = bloquePorId.get(lee.m);
        const bDest = bloquePorId.get(esc.m);
        if (!bOrig || !bDest) continue;

        const [ox, oz] = posicionCelda(bOrig.item, lee.k, Boolean(lee.fuera));
        const [dx, dz] = posicionCelda(bDest.item, esc.k, false);
        const dist = Math.hypot(dx - ox, dz - oz);
        const hArc = Math.max(0.75, Math.min(2.2, dist * 0.34));
        const esErrVuelo = Boolean(lee.fuera || !step.bien);

        // Actualizar arco parabólico
        const arc = arcLines[i];
        if (arc) {
          const posArr = arc.geo.attributes.position.array;
          for (let s = 0; s <= 16; s++) {
            const u = s / 16;
            posArr[s * 3] = ox + (dx - ox) * u;
            posArr[s * 3 + 1] = 0.42 + Math.sin(u * Math.PI) * hArc;
            posArr[s * 3 + 2] = oz + (dz - oz) * u;
          }
          arc.geo.attributes.position.needsUpdate = true;
          arc.mat.color.set(esErrVuelo ? COL_ERR : COL_ALTO);
          arc.mat.opacity = 0.25 + 0.55 * Math.sin(avance * Math.PI);
          arc.line.visible = true;
        }

        // Paquete 3D viajando por el arco
        if (avance > 0.05 && avance < 0.96) {
          const px = ox + (dx - ox) * vuelo;
          const py = 0.45 + Math.sin(vuelo * Math.PI) * hArc;
          const pz = oz + (dz - oz) * vuelo;
          const sc = (0.7 + 0.45 * Math.sin(vuelo * Math.PI)) * (lee.fuera ? 1.15 : 1.0);
          mtx.makeScale(sc, sc, sc).setPosition(px, py, pz);
          packetMesh.setMatrixAt(pktCount, mtx);
          packetMesh.setColorAt(pktCount, esErrVuelo ? colErr : colOk);
          pktCount++;
        }
      }
    }

    if (packetMesh) {
      packetMesh.count = pktCount;
      packetMesh.instanceMatrix.needsUpdate = true;
      if (packetMesh.instanceColor) packetMesh.instanceColor.needsUpdate = true;
    }
  }

  function recorrido(rec) {
    if (!vivo) return;
    limpiarEscena();
    modo = 'recorrido';
    trazaActual = null;
    recActual = rec;
    layoutOp = null;
    layoutRec = calcularLayoutRecorrido(rec.etapas);
    gradAristas = aristasGradiente(rec.etapas);
    boundsActual = layoutRec.bounds;

    const idxPorId = new Map(rec.etapas.map((e, i) => [e.id, i]));
    for (const item of layoutRec.items) {
      const e = item.etapa;
      const totalCeldas = e.filas * e.cols;
      let maxAbs = 0.01;
      for (const v of e.valores) {
        if (Number.isFinite(v) && Math.abs(v) > maxAbs) maxAbs = Math.abs(v);
      }

      const mesh = new THREE.InstancedMesh(boxGeo, cellMat, totalCeldas);
      mesh.frustumCulled = false;
      root.add(mesh);

      const baseGeo = new THREE.BoxGeometry(item.ancho + 0.14, 0.05, item.alto + 0.14);
      const baseMesh = new THREE.Mesh(baseGeo, basePlateMat);
      baseMesh.position.set(item.cx, -0.035, item.cz);
      root.add(baseMesh);

      const titleColor = e.id === 'dz' || e.id === 'nll' ? COL_ERR : COL_ALTO;
      const label = crearEtiquetaPlane(
        THREE,
        nombreEtapaRecorrido(e),
        Math.max(1.65, Math.min(2.6, item.ancho * 0.95)),
        0.64,
        titleColor,
        'center',
        renderer,
      );
      label.mesh.position.set(item.cx, 0.34, item.cz - item.alto / 2 - 0.3);
      root.add(label.mesh);

      recBlocks.push({
        item,
        idx: idxPorId.get(e.id) ?? 0,
        escala: maxAbs,
        mesh,
        baseGeo,
        baseMesh,
        label,
      });
    }

    packetMax = Math.max(16, gradAristas.length + 4);
    packetMesh = new THREE.InstancedMesh(packetGeo, packetMat, packetMax);
    packetMesh.frustumCulled = false;
    packetMesh.count = 0;
    root.add(packetMesh);
    crearArcosPool(packetMax);

    ir(-1, 0);
  }

  function actualizarRecorrido(pasoRaw, avanceRaw) {
    if (!recActual || !layoutRec) return;
    const nEtapas = recActual.etapas.length;
    const paso = Math.max(-1, Math.min(nEtapas, Math.trunc(pasoRaw)));
    const avance = clamp01(Number.isFinite(avanceRaw) ? avanceRaw : 0);
    const esGradiente = paso === nEtapas;

    // Cámara determinista: plano general en -1 y final; se acerca a la etapa activa + fuentes `desde`
    focoActual = calcularFocoRecorrido(layoutRec, recActual, paso, avance);

    const bloquePorId = new Map();
    for (const b of recBlocks) bloquePorId.set(b.item.etapa.id, b);

    const fuentesActivas = new Set(paso >= 0 && paso < nEtapas ? (recActual.etapas[paso].desde || []) : []);

    // Etapas aún no visitadas claramente más oscuras (#0b0910)
    const rOff = 0.043;
    const gOff = 0.035;
    const bOff = 0.063;

    for (const b of recBlocks) {
      const { etapa: e, cx, cz, cellX, cellZ } = b.item;
      const x0 = cx - ((e.cols - 1) * cellX) / 2;
      const z0 = cz - ((e.filas - 1) * cellZ) / 2;

      let activo = 0;
      let pulsoGrad = 0;
      if (esGradiente) {
        activo = 1;
        const posNorm = (nEtapas - 1 - b.idx) / Math.max(1, nEtapas - 1);
        const distOnda = Math.abs(avance - posNorm);
        pulsoGrad = clamp01(1 - distOnda * 4.5);
      } else if (paso >= 0) {
        if (b.idx < paso) activo = 1;
        else if (b.idx === paso) activo = easeInOut(avance);
      }

      // Etiqueta nítida en la etapa activa y sus fuentes; atenuada en las no visitadas
      if (b.label) {
        const esFoco = esGradiente || b.idx === paso || fuentesActivas.has(e.id);
        b.label.mat.opacity = esFoco ? 1.0 : activo > 0.1 ? 0.65 : 0.25;
      }

      const sx = cellX * 0.92;
      const sz = cellZ * 0.92;

      for (let fila = 0; fila < e.filas; fila++) {
        for (let col = 0; col < e.cols; col++) {
          const k = fila * e.cols + col;
          const v = e.valores[k];
          const [r, g, bl] = colorValor(v, b.escala);
          const mag = Number.isFinite(v) ? clamp01(Math.sqrt(Math.abs(v) / b.escala)) : 0;
          const hTarget = v === -Infinity ? 0.02 : 0.08 + 0.34 * mag;
          const h = 0.02 + (hTarget - 0.02) * activo + pulsoGrad * 0.12;

          mtx.makeScale(sx, h, sz).setPosition(x0 + col * cellX, 0, z0 + fila * cellZ);
          b.mesh.setMatrixAt(k, mtx);

          tmpCol.setRGB(
            rOff + (r - rOff) * activo,
            gOff + (g - gOff) * activo,
            bOff + (bl - bOff) * activo,
          );
          if (b.idx === paso && !esGradiente) {
            tmpCol.lerp(colOk, 0.25 * Math.sin(avance * Math.PI));
          } else if (pulsoGrad > 0.02) {
            tmpCol.lerp(colErr, pulsoGrad * 0.62);
          }
          b.mesh.setColorAt(k, tmpCol);
        }
      }
      b.mesh.instanceMatrix.needsUpdate = true;
      if (b.mesh.instanceColor) b.mesh.instanceColor.needsUpdate = true;
    }

    // Arcos y paquetes: en forward salen de `etapa.desde` -> `etapa`; en el último paso regresan de dz -> x
    let pktCount = 0;
    for (const a of arcLines) a.line.visible = false;

    if (esGradiente) {
      for (let i = 0; i < Math.min(gradAristas.length, packetMax); i++) {
        const ar = gradAristas[i];
        const bDe = bloquePorId.get(ar.de);
        const bA = bloquePorId.get(ar.a);
        if (!bDe || !bA) continue;

        // Cada arista inversa se activa cuando la onda de gradiente pasa por su nivel
        const localAv = clamp01((avance - ar.nivel * 0.62) / 0.38);
        if (localAv <= 0.01) continue;

        const ox = bDe.item.cx;
        const oz = bDe.item.cz;
        const dx = bA.item.cx;
        const dz = bA.item.cz;
        const dist = Math.hypot(dx - ox, dz - oz);
        const hArc = Math.max(0.55, Math.min(1.65, dist * 0.28));

        const arc = arcLines[i];
        if (arc) {
          const posArr = arc.geo.attributes.position.array;
          for (let s = 0; s <= 16; s++) {
            const u = s / 16;
            posArr[s * 3] = ox + (dx - ox) * u;
            posArr[s * 3 + 1] = 0.28 + Math.sin(u * Math.PI) * hArc;
            posArr[s * 3 + 2] = oz + (dz - oz) * u;
          }
          arc.geo.attributes.position.needsUpdate = true;
          arc.mat.color.set(COL_ERR);
          arc.mat.opacity = 0.35 + 0.55 * Math.sin(localAv * Math.PI);
          arc.line.visible = true;
        }

        if (localAv < 0.98) {
          const u = easeInOut(localAv);
          const sc = 0.65 + 0.35 * Math.sin(u * Math.PI);
          mtx.makeScale(sc, sc, sc).setPosition(
            ox + (dx - ox) * u,
            0.3 + Math.sin(u * Math.PI) * hArc,
            oz + (dz - oz) * u,
          );
          packetMesh.setMatrixAt(pktCount, mtx);
          packetMesh.setColorAt(pktCount, colErr);
          pktCount++;
        }
      }
    } else if (paso >= 0 && paso < nEtapas) {
      const etapa = recActual.etapas[paso];
      const bDest = bloquePorId.get(etapa.id);
      if (bDest) {
        const fuentes = etapa.desde || [];
        const vuelo = easeInOut((avance - 0.06) / 0.8);
        for (let i = 0; i < Math.min(fuentes.length, packetMax); i++) {
          const bOrig = bloquePorId.get(fuentes[i]);
          if (!bOrig) continue;
          const ox = bOrig.item.cx;
          const oz = bOrig.item.cz;
          const dx = bDest.item.cx;
          const dz = bDest.item.cz;
          const dist = Math.hypot(dx - ox, dz - oz);
          const hArc = Math.max(0.55, Math.min(1.65, dist * 0.28));

          const arc = arcLines[i];
          if (arc) {
            const posArr = arc.geo.attributes.position.array;
            for (let s = 0; s <= 16; s++) {
              const u = s / 16;
              posArr[s * 3] = ox + (dx - ox) * u;
              posArr[s * 3 + 1] = 0.28 + Math.sin(u * Math.PI) * hArc;
              posArr[s * 3 + 2] = oz + (dz - oz) * u;
            }
            arc.geo.attributes.position.needsUpdate = true;
            arc.mat.color.set(etapa.id === 'dz' || etapa.id === 'nll' ? COL_ERR : COL_ALTO);
            arc.mat.opacity = 0.25 + 0.6 * Math.sin(avance * Math.PI);
            arc.line.visible = true;
          }

          if (avance > 0.04 && avance < 0.96) {
            const sc = 0.72 + 0.35 * Math.sin(vuelo * Math.PI);
            mtx.makeScale(sc, sc, sc).setPosition(
              ox + (dx - ox) * vuelo,
              0.3 + Math.sin(vuelo * Math.PI) * hArc,
              oz + (dz - oz) * vuelo,
            );
            packetMesh.setMatrixAt(pktCount, mtx);
            packetMesh.setColorAt(pktCount, etapa.id === 'dz' || etapa.id === 'nll' ? colErr : colOk);
            pktCount++;
          }
        }
      }
    }

    if (packetMesh) {
      packetMesh.count = pktCount;
      packetMesh.instanceMatrix.needsUpdate = true;
      if (packetMesh.instanceColor) packetMesh.instanceColor.needsUpdate = true;
    }
  }

  function ir(paso, avance = 0) {
    if (!vivo) return;
    ultimoPaso = paso;
    ultimoAvance = avance;
    if (modo === 'operacion') {
      actualizarOperacion(paso, avance);
    } else if (modo === 'recorrido') {
      actualizarRecorrido(paso, avance);
    }
    encuadrarYDibujar();
  }

  function total() {
    if (modo === 'operacion' && trazaActual) return trazaActual.pasos.length;
    if (modo === 'recorrido' && recActual) return recActual.etapas.length + 1;
    return 0;
  }

  const lienzo = renderer.domElement;
  const onContextLost = (e) => {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    if (vivo) alPerder();
  };
  lienzo.addEventListener('webglcontextlost', onContextLost);

  const ojo = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => encuadrarYDibujar()) : null;
  if (ojo) ojo.observe(caja);

  return {
    operacion,
    recorrido,
    ir,
    total,
    cerrar() {
      if (!vivo) return;
      vivo = false;
      if (ojo) ojo.disconnect();
      lienzo.removeEventListener('webglcontextlost', onContextLost);
      limpiarEscena();
      boxGeo.dispose();
      cellMat.dispose();
      packetGeo.dispose();
      packetMat.dispose();
      basePlateMat.dispose();
      renderer.dispose();
      if (typeof renderer.forceContextLoss === 'function') renderer.forceContextLoss();
      caja.replaceChildren();
    },
  };
}
