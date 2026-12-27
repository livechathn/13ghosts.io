/**
 * Escena 3: «Acuña tu sello» (el corazón de la lección).
 * - Matriz curva 3D de 160 bits reales (SHA-1) con InstancedMesh + shader de glifos 0/1.
 * - Marco luminoso 3D que encierra exactamente los primeros N bits objetivo (4..20).
 * - Acuñación real en Web Worker (con respaldo automático por tandas) y cancelación inmediata.
 * - Desglose interactivo de los 7 campos del sello + botón Verificar (1 hash) con comparación
 *   lado a lado de los dos tiempos reales medidos en el equipo de la persona.
 * - Respaldo plano 100% funcional si falta WebGL o se pierde el contexto.
 */

import { sha1Bytes, bytesAHex, bytesABits, cerosInicialesBytes } from '../nucleo/sha1.js';
import {
  crearPrefijoSello,
  contadorBase64,
  parsearSello,
  verificarSello,
  minarTanda,
  limpiarRecurso,
} from '../nucleo/sello.js';
import { TEXTOS, plantilla, formatearNumero, formatearMs } from '../textos.js';

const COLS = 16;
const FILAS = 10;
const TOTAL_BITS = COLS * FILAS; // 160 bits exactos de SHA-1
const WORKER_URL = new URL('../trabajador.js', import.meta.url);
const ORDEN_CAMPOS = ['ver', 'bits', 'fecha', 'recurso', 'ext', 'azar', 'contador'];

export function crearEscena3({ soporte3D, panelEl, respaldoEl, obtenerIdioma, esWebglActivo }) {
  let bitsObj = 14;
  let recurso = 'k@ejemplo.test';
  let fase = 'listo'; // 'listo' | 'minando' | 'cancelado' | 'acunado' | 'verificado'
  let intentos = 0;
  let msAcunar = 0;
  let msVerificar = null;
  let mejorCeros = 0;
  let selloActual = '';
  let hexActual = '';
  let cerosActuales = 0;
  let bitsArray = new Uint8Array(TOTAL_BITS);
  let campoActivo = 'contador';
  let verificadoOk = false;

  let trabajoId = 0;
  let worker = null;
  let timerTanda = 0;
  let pulsoVerif = 0; // 0..1 para la onda instantánea al pulsar Verificar
  let pulsoAcierto = 0; // 0..1 al acertar el sello
  let destruida = false;

  // --- Construcción de la escena 3D en Three.js ---
  let mesh3D = null;
  let marco3D = null;
  let anilloFondo = null;
  let attrBit = null;
  let attrEstado = null;
  let grupoLocal = null;
  let geomBit = null;
  let matBit = null;
  let geomMarco = null;
  let matMarco = null;
  let geomAnillo = null;
  let matAnillo = null;

  const pasoX = 1.02;
  const pasoY = 1.12;
  const anchoMatriz = (COLS - 1) * pasoX;
  const altoMatriz = (FILAS - 1) * pasoY;

  function posCelda(idx) {
    const col = idx % COLS;
    const fila = Math.floor(idx / COLS);
    const x = (col - (COLS - 1) / 2) * pasoX;
    const y = ((FILAS - 1) / 2 - fila) * pasoY;
    // Curvatura cilíndrica sutil para darle volumen real sin deformar los glifos
    const curv = -0.022 * x * x;
    return { x, y, z: curv };
  }

  function actualizarMarcoObjetivo3D() {
    if (!soporte3D || !marco3D) return;
    const pts = [];
    // Trazar segmentos luminosos alrededor de cada celda dentro del rango 0..bitsObj-1
    const hw = pasoX * 0.46;
    const hh = pasoY * 0.46;
    for (let i = 0; i < bitsObj; i++) {
      const { x, y, z } = posCelda(i);
      const col = i % COLS;
      const fila = Math.floor(i / COLS);
      const zf = z + 0.14;
      const hayArr = fila > 0 && (i - COLS) < bitsObj;
      const hayAbj = (i + COLS) < bitsObj;
      const hayIzq = col > 0;
      const hayDer = col < COLS - 1 && (i + 1) < bitsObj;
      if (!hayArr) pts.push(x - hw, y + hh, zf, x + hw, y + hh, zf);
      if (!hayAbj) pts.push(x - hw, y - hh, zf, x + hw, y - hh, zf);
      if (!hayIzq) pts.push(x - hw, y - hh, zf, x - hw, y + hh, zf);
      if (!hayDer) pts.push(x + hw, y - hh, zf, x + hw, y + hh, zf);
    }
    const nuevo = new soporte3D.THREE.BufferGeometry();
    nuevo.setAttribute('position', new soporte3D.THREE.Float32BufferAttribute(pts, 3));
    marco3D.geometry.dispose();
    marco3D.geometry = nuevo;
    geomMarco = nuevo;
  }

  if (soporte3D) {
    const { THREE, grupoEscena, atlas } = soporte3D;
    grupoLocal = new THREE.Group();
    grupoEscena.add(grupoLocal);

    geomBit = new THREE.PlaneGeometry(0.84, 0.96);
    attrBit = new THREE.InstancedBufferAttribute(new Float32Array(TOTAL_BITS), 1);
    attrEstado = new THREE.InstancedBufferAttribute(new Float32Array(TOTAL_BITS), 1);
    const attrIdx = new THREE.InstancedBufferAttribute(new Float32Array(TOTAL_BITS), 1);
    for (let i = 0; i < TOTAL_BITS; i++) attrIdx.array[i] = i / TOTAL_BITS;

    geomBit.setAttribute('aBit', attrBit);
    geomBit.setAttribute('aEstado', attrEstado);
    geomBit.setAttribute('aIdx', attrIdx);

    matBit = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uAtlas: { value: atlas },
        uPulsoVerif: { value: 0 },
        uPulsoAcierto: { value: 0 },
      },
      vertexShader: `
        attribute float aBit;
        attribute float aEstado;
        attribute float aIdx;
        uniform float uPulsoVerif;
        uniform float uPulsoAcierto;
        varying vec2 vUv;
        varying float vEstado;
        varying float vOnda;
        void main() {
          vUv = vec2(uv.x * 0.5 + aBit * 0.5, uv.y);
          vEstado = aEstado;
          // Onda de verificación (1 hash) barriendo los 160 bits de izquierda a derecha
          float frente = uPulsoVerif * 1.25 - 0.1;
          vOnda = uPulsoVerif > 0.001 ? exp(-pow((aIdx - frente) * 14.0, 2.0)) : 0.0;
          vec3 p = position;
          float elev = (aEstado > 1.5 ? 0.55 : (aEstado > 0.5 ? 0.16 : 0.0)) + vOnda * 0.45;
          if (aEstado > 1.5) elev += uPulsoAcierto * 0.42;
          vec4 mundo = instanceMatrix * vec4(p, 1.0);
          mundo.z += elev;
          gl_Position = projectionMatrix * modelViewMatrix * mundo;
        }
      `,
      fragmentShader: `
        uniform sampler2D uAtlas;
        uniform float uPulsoAcierto;
        varying vec2 vUv;
        varying float vEstado;
        varying float vOnda;
        void main() {
          float a = texture2D(uAtlas, vUv).a;
          if (a < 0.06) discard;
          // Estados: 0 = resto del hash, 1 = objetivo sin 0 (ámbar), 2 = cero fijado (esmeralda)
          vec3 colResto = vec3(0.46, 0.52, 0.58);
          vec3 colAmbar = vec3(0.96, 0.67, 0.24);
          vec3 colVerde = vec3(0.24, 0.86, 0.52);
          vec3 col = colResto;
          float alfa = 0.58;
          if (vEstado > 1.5) {
            col = mix(colVerde, vec3(0.84, 1.0, 0.90), uPulsoAcierto * 0.65);
            alfa = 0.98;
          } else if (vEstado > 0.5) {
            col = colAmbar;
            alfa = 0.92;
          }
          col = mix(col, vec3(0.55, 0.96, 1.0), vOnda * 0.85);
          alfa = min(1.0, alfa + vOnda * 0.35);
          gl_FragColor = vec4(col, a * alfa);
        }
      `,
    });

    mesh3D = new THREE.InstancedMesh(geomBit, matBit, TOTAL_BITS);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < TOTAL_BITS; i++) {
      const { x, y, z } = posCelda(i);
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, -x * 0.032, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      mesh3D.setMatrixAt(i, dummy.matrix);
    }
    mesh3D.instanceMatrix.needsUpdate = true;
    grupoLocal.add(mesh3D);

    geomMarco = new THREE.BufferGeometry();
    matMarco = new THREE.LineBasicMaterial({ color: 0x3cc878, transparent: true, opacity: 0.85 });
    marco3D = new THREE.LineSegments(geomMarco, matMarco);
    grupoLocal.add(marco3D);
    actualizarMarcoObjetivo3D();

    // Anillo sutil detrás de la matriz que gira al minar
    geomAnillo = new THREE.RingGeometry(8.9, 9.02, 72);
    matAnillo = new THREE.MeshBasicMaterial({
      color: 0x3cc878,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
    });
    anilloFondo = new THREE.Mesh(geomAnillo, matAnillo);
    anilloFondo.position.set(0, 0, -2.6);
    grupoLocal.add(anilloFondo);
  }

  function actualizarBits3D() {
    if (!attrBit || !attrEstado) return;
    for (let i = 0; i < TOTAL_BITS; i++) {
      const bit = bitsArray[i] ? 1 : 0;
      attrBit.array[i] = bit;
      if (i < bitsObj) {
        // Si es parte de la racha inicial de ceros, esmeralda; si falla, ámbar
        attrEstado.array[i] = i < cerosActuales ? 2 : 1;
      } else {
        attrEstado.array[i] = 0;
      }
    }
    attrBit.needsUpdate = true;
    attrEstado.needsUpdate = true;
    if (matMarco) {
      const cumplido = cerosActuales >= bitsObj && (fase === 'acunado' || fase === 'verificado');
      matMarco.color.setHex(cumplido ? 0x5df2a1 : fase === 'minando' ? 0xf5ab3d : 0x3cc878);
      matMarco.opacity = cumplido ? 0.95 : 0.72;
    }
    if (soporte3D) soporte3D.pedirCuadro();
  }

  // --- Respaldo plano (sin WebGL o contexto perdido) ---
  let celdasRespaldo = [];
  let notaRespaldo = null;

  function construirRespaldoPlano() {
    respaldoEl.replaceChildren();
    const wrap = document.createElement('div');
    wrap.className = 'respaldo-bits-wrap';

    notaRespaldo = document.createElement('p');
    notaRespaldo.className = 'respaldo-nota';

    const grid = document.createElement('div');
    grid.className = 'respaldo-grid';
    grid.setAttribute('aria-hidden', 'true');

    celdasRespaldo = [];
    for (let i = 0; i < TOTAL_BITS; i++) {
      const sp = document.createElement('span');
      sp.className = 'rbit';
      sp.textContent = '0';
      grid.appendChild(sp);
      celdasRespaldo.push(sp);
    }

    wrap.append(notaRespaldo, grid);
    respaldoEl.appendChild(wrap);
  }

  function sincronizarRespaldo() {
    if (!celdasRespaldo.length) construirRespaldoPlano();
    const t = TEXTOS[obtenerIdioma()].e3;
    if (notaRespaldo) notaRespaldo.textContent = t.respaldoNota;
    for (let i = 0; i < TOTAL_BITS; i++) {
      const sp = celdasRespaldo[i];
      sp.textContent = bitsArray[i] ? '1' : '0';
      if (i < bitsObj) {
        sp.className = i < cerosActuales ? 'rbit cero' : 'rbit obj';
      } else {
        sp.className = 'rbit';
      }
    }
  }

  // --- Construcción del panel de la Escena 3 (compacto, sin scroll) ---
  panelEl.replaceChildren();

  const telemetria = document.createElement('div');
  telemetria.className = 'e3-telemetria';
  telemetria.setAttribute('aria-live', 'polite');

  const metIntentos = document.createElement('div');
  metIntentos.className = 'met-item';
  const metIntentosLab = document.createElement('span');
  metIntentosLab.className = 'met-lab';
  const metIntentosVal = document.createElement('strong');
  metIntentosVal.className = 'met-val';
  metIntentos.append(metIntentosLab, metIntentosVal);

  const metVel = document.createElement('div');
  metVel.className = 'met-item';
  const metVelLab = document.createElement('span');
  metVelLab.className = 'met-lab';
  const metVelVal = document.createElement('strong');
  metVelVal.className = 'met-val';
  metVel.append(metVelLab, metVelVal);

  const metHex = document.createElement('code');
  metHex.className = 'met-hex';

  telemetria.append(metIntentos, metVel, metHex);

  const panel = document.createElement('section');
  panel.className = 'e3-panel';
  panel.setAttribute('aria-labelledby', 'e3-titulo');

  const cab = document.createElement('div');
  cab.className = 'e3-cab';
  const kicker = document.createElement('span');
  kicker.className = 'kicker';
  const titulo = document.createElement('h1');
  titulo.id = 'e3-titulo';
  const frase = document.createElement('p');
  frase.className = 'e3-frase';
  cab.append(kicker, titulo, frase);

  // Fila de controles: selector de bits + destinatario + acción principal
  const controles = document.createElement('div');
  controles.className = 'e3-controles';

  const bloqueBits = document.createElement('div');
  bloqueBits.className = 'e3-bits';
  const bitsTop = document.createElement('div');
  bitsTop.className = 'e3-bits-top';
  const bitsLabel = document.createElement('label');
  bitsLabel.htmlFor = 'e3-rango';
  const bitsOut = document.createElement('strong');
  bitsOut.className = 'e3-bits-val';
  const bitsProm = document.createElement('span');
  bitsProm.className = 'e3-prom';
  bitsTop.append(bitsLabel, bitsOut, bitsProm);

  const rango = document.createElement('input');
  rango.id = 'e3-rango';
  rango.type = 'range';
  rango.min = '4';
  rango.max = '20';
  rango.step = '1';
  rango.value = String(bitsObj);

  const presets = document.createElement('div');
  presets.className = 'e3-presets';
  const botonesPreset = [];
  for (const b of [4, 8, 12, 16, 20]) {
    const bp = document.createElement('button');
    bp.type = 'button';
    bp.className = 'chip-preset';
    bp.dataset.bits = String(b);
    bp.textContent = String(b);
    bp.addEventListener('click', () => fijarBits(b));
    presets.appendChild(bp);
    botonesPreset.push(bp);
  }
  const bitsFila = document.createElement('div');
  bitsFila.className = 'e3-bits-fila';
  bitsFila.append(rango, presets);
  bloqueBits.append(bitsTop, bitsFila);

  const bloqueRecurso = document.createElement('div');
  bloqueRecurso.className = 'e3-recurso';
  const recLabel = document.createElement('label');
  recLabel.htmlFor = 'e3-recurso-in';
  const recInput = document.createElement('input');
  recInput.id = 'e3-recurso-in';
  recInput.type = 'text';
  recInput.value = recurso;
  recInput.maxLength = 48;
  recInput.spellcheck = false;
  recInput.autocomplete = 'off';
  bloqueRecurso.append(recLabel, recInput);

  const acciones = document.createElement('div');
  acciones.className = 'e3-acciones';
  const btnAcunar = document.createElement('button');
  btnAcunar.type = 'button';
  btnAcunar.className = 'btn primario';
  const btnCancelar = document.createElement('button');
  btnCancelar.type = 'button';
  btnCancelar.className = 'btn peligro';
  btnCancelar.hidden = true;
  const btnVerificar = document.createElement('button');
  btnVerificar.type = 'button';
  btnVerificar.className = 'btn acento';
  btnVerificar.hidden = true;
  acciones.append(btnAcunar, btnCancelar, btnVerificar);

  controles.append(bloqueBits, bloqueRecurso, acciones);

  // Banda de estado + desglose del sello + comparación lado a lado
  const estadoEl = document.createElement('p');
  estadoEl.className = 'e3-estado';
  estadoEl.setAttribute('role', 'status');
  estadoEl.setAttribute('aria-live', 'polite');

  const selloZona = document.createElement('div');
  selloZona.className = 'e3-sello-zona';
  selloZona.hidden = true;
  const selloTokens = document.createElement('div');
  selloTokens.className = 'e3-sello-tokens';
  const selloDesc = document.createElement('p');
  selloDesc.className = 'e3-sello-desc';
  selloZona.append(selloTokens, selloDesc);

  const comparador = document.createElement('div');
  comparador.className = 'e3-comparador';
  comparador.hidden = true;
  const cmpCrear = document.createElement('div');
  cmpCrear.className = 'cmp-col crear';
  const cmpVerif = document.createElement('div');
  cmpVerif.className = 'cmp-col verif';
  const cmpRazon = document.createElement('div');
  cmpRazon.className = 'cmp-razon';
  comparador.append(cmpCrear, cmpVerif, cmpRazon);

  panel.append(cab, controles, estadoEl, selloZona, comparador);
  panelEl.append(telemetria, panel);

  // --- Lógica de vista previa y actualización ---
  function actualizarVistaPrevia() {
    const prefijo = crearPrefijoSello({ bits: bitsObj, recurso, azar: 'Preview00000' });
    const sello0 = prefijo + contadorBase64(0);
    const digest = sha1Bytes(sello0);
    bitsArray = bytesABits(digest);
    hexActual = bytesAHex(digest);
    cerosActuales = cerosInicialesBytes(digest);
    selloActual = '';
    intentos = 0;
    msAcunar = 0;
    msVerificar = null;
    mejorCeros = cerosActuales;
    fase = 'listo';
    actualizarBits3D();
    if (!esWebglActivo()) sincronizarRespaldo();
    pintarUI();
  }

  function fijarBits(n) {
    if (fase === 'minando') cancelarMinado();
    bitsObj = Math.max(4, Math.min(20, Math.trunc(n)));
    rango.value = String(bitsObj);
    actualizarMarcoObjetivo3D();
    actualizarVistaPrevia();
  }

  function cancelarMinado() {
    trabajoId += 1;
    if (worker) {
      try { worker.postMessage({ tipo: 'cancelar' }); } catch { /* noop */ }
    }
    if (timerTanda) {
      clearTimeout(timerTanda);
      timerTanda = 0;
    }
    if (fase === 'minando') {
      fase = 'cancelado';
      actualizarBits3D();
      if (!esWebglActivo()) sincronizarRespaldo();
      pintarUI();
    }
  }

  function obtenerWorker() {
    if (worker) return worker;
    if (typeof Worker === 'undefined') return null;
    try {
      worker = new Worker(WORKER_URL, { type: 'module' });
      worker.addEventListener('error', () => {
        // Si el navegador rechaza module worker (p. ej. file://), caer a tandas sin error visible
        try { worker.terminate(); } catch { /* noop */ }
        worker = null;
      });
      return worker;
    } catch {
      return null;
    }
  }

  function iniciarMinado() {
    cancelarMinado();
    recurso = limpiarRecurso(recInput.value);
    recInput.value = recurso;
    const id = ++trabajoId;
    const prefijo = crearPrefijoSello({ bits: bitsObj, recurso });

    fase = 'minando';
    intentos = 0;
    msAcunar = 0;
    msVerificar = null;
    mejorCeros = 0;
    selloActual = '';
    verificadoOk = false;
    pulsoAcierto = 0;
    pulsoVerif = 0;
    pintarUI();
    if (soporte3D) soporte3D.pedirCuadro();

    const alProgreso = (data) => {
      if (destruida || id !== trabajoId) return;
      intentos = data.intentos;
      msAcunar = data.ms;
      mejorCeros = Math.max(mejorCeros, data.mejorCeros || 0);
      if (data.muestra) {
        bitsArray = data.muestra.bits instanceof Uint8Array
          ? data.muestra.bits
          : Uint8Array.from(data.muestra.bits);
        hexActual = data.muestra.hex;
        cerosActuales = data.muestra.ceros;
        actualizarBits3D();
        if (!esWebglActivo()) sincronizarRespaldo();
      }
      pintarUI();
    };

    const alCompletar = (data) => {
      if (destruida || id !== trabajoId) return;
      intentos = data.intentos;
      msAcunar = data.ms;
      selloActual = data.sello;
      hexActual = data.hex;
      cerosActuales = data.ceros;
      mejorCeros = data.ceros;
      bitsArray = data.bits instanceof Uint8Array ? data.bits : Uint8Array.from(data.bits);
      fase = 'acunado';
      pulsoAcierto = 1;
      campoActivo = 'contador';
      actualizarBits3D();
      if (!esWebglActivo()) sincronizarRespaldo();
      pintarUI();
      if (soporte3D) soporte3D.pedirCuadro();
    };

    const w = obtenerWorker();
    if (w) {
      let respondio = false;
      const onMsg = (ev) => {
        const d = ev.data || {};
        if (d.id !== id) return;
        respondio = true;
        if (d.tipo === 'progreso') alProgreso(d);
        else if (d.tipo === 'hecho') {
          w.removeEventListener('message', onMsg);
          alCompletar(d);
        }
      };
      w.addEventListener('message', onMsg);
      w.postMessage({ tipo: 'acunar', id, prefijo, bits: bitsObj });

      // Cinturón de seguridad: si el worker no arranca en 250 ms (p. ej. CORS en file://), pasar a tandas
      setTimeout(() => {
        if (!respondio && !destruida && id === trabajoId && fase === 'minando') {
          w.removeEventListener('message', onMsg);
          correrEnTandas(id, prefijo, alProgreso, alCompletar);
        }
      }, 250);
    } else {
      correrEnTandas(id, prefijo, alProgreso, alCompletar);
    }
  }

  function correrEnTandas(id, prefijo, alProgreso, alCompletar) {
    let desde = 0;
    let mejor = 0;
    const inicio = performance.now();
    const tam = bitsObj <= 12 ? 1024 : bitsObj <= 16 ? 3500 : 8000;

    function paso() {
      if (destruida || id !== trabajoId) return;
      const r = minarTanda({ prefijo, bits: bitsObj, desde, limite: tam });
      desde = r.siguienteInicio;
      const ms = performance.now() - inicio;

      if (r.encontrado) {
        alCompletar({
          sello: r.sello,
          intentos: desde,
          ms,
          hex: r.hex,
          ceros: r.ceros,
          bits: r.bits,
        });
        return;
      }

      const m = r.muestra || r.ultima;
      if (m && m.ceros > mejor) mejor = m.ceros;
      alProgreso({ intentos: desde, ms, mejorCeros: mejor, muestra: m });
      timerTanda = setTimeout(paso, 0);
    }
    paso();
  }

  function ejecutarVerificacion() {
    if (!selloActual) return;
    const t0 = performance.now();
    const res = verificarSello(selloActual, { recursoEsperado: recurso, bitsMinimos: bitsObj });
    msVerificar = performance.now() - t0;
    verificadoOk = res.valido;
    if (res.bits) {
      bitsArray = res.bits;
      hexActual = res.hex;
      cerosActuales = res.ceros;
    }
    fase = 'verificado';
    pulsoVerif = 0.01;
    actualizarBits3D();
    if (!esWebglActivo()) sincronizarRespaldo();
    pintarUI();
    if (soporte3D) soporte3D.pedirCuadro();
  }

  function pintarDesgloseSello() {
    const idioma = obtenerIdioma();
    const t = TEXTOS[idioma].e3;
    const campos = parsearSello(selloActual);
    if (!campos) {
      selloZona.hidden = true;
      return;
    }
    selloZona.hidden = false;
    selloTokens.replaceChildren();

    const valores = {
      ver: campos.ver,
      bits: String(campos.bits),
      fecha: campos.fecha,
      recurso: campos.recurso,
      ext: campos.ext || '∅',
      azar: campos.azar,
      contador: campos.contador,
    };

    ORDEN_CAMPOS.forEach((clave, idx) => {
      if (idx > 0) {
        const sep = document.createElement('span');
        sep.className = 'sello-sep';
        sep.textContent = ':';
        sep.setAttribute('aria-hidden', 'true');
        selloTokens.appendChild(sep);
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sello-chip' + (clave === campoActivo ? ' activo' : '');
      btn.setAttribute('aria-pressed', clave === campoActivo ? 'true' : 'false');
      btn.textContent = valores[clave];
      btn.title = t.campos[clave].nombre;
      btn.addEventListener('click', () => {
        campoActivo = clave;
        pintarDesgloseSello();
      });
      selloTokens.appendChild(btn);
    });

    const info = t.campos[campoActivo];
    selloDesc.textContent = `${info.nombre}: ${info.desc}`;
  }

  function pintarUI() {
    const idioma = obtenerIdioma();
    const t = TEXTOS[idioma].e3;
    const esperado = Math.pow(2, bitsObj);

    kicker.textContent = t.kicker;
    titulo.textContent = t.titulo;
    frase.textContent = plantilla(t.frase, { bits: bitsObj });
    bitsLabel.textContent = t.dificultad;
    bitsOut.textContent = plantilla(t.bitsUnidad, { bits: bitsObj });
    bitsProm.textContent = plantilla(t.promedio, {
      bits: bitsObj,
      esperado: formatearNumero(esperado, idioma),
    });
    recLabel.textContent = t.recursoLabel;
    recInput.placeholder = t.recursoPlaceholder;

    for (const bp of botonesPreset) {
      const activo = Number(bp.dataset.bits) === bitsObj;
      bp.setAttribute('aria-pressed', activo ? 'true' : 'false');
      bp.disabled = fase === 'minando';
    }
    rango.disabled = fase === 'minando';
    recInput.disabled = fase === 'minando';

    btnAcunar.hidden = fase === 'minando';
    btnAcunar.textContent = fase === 'acunado' || fase === 'verificado' ? t.btnOtro : t.btnAcunar;
    btnCancelar.hidden = fase !== 'minando';
    btnCancelar.textContent = t.btnCancelar;
    btnVerificar.hidden = fase !== 'acunado' && fase !== 'verificado';
    btnVerificar.textContent = t.btnVerificar;

    metIntentosLab.textContent = t.metricaIntentos;
    metIntentosVal.textContent = formatearNumero(intentos, idioma);
    metVelLab.textContent = t.metricaVelocidad;
    const khs = msAcunar > 0 ? intentos / msAcunar : 0;
    metVelVal.textContent = khs > 0 ? `${Math.round(khs).toLocaleString(idioma === 'en' ? 'en-US' : 'es-MX')} kH/s` : '—';

    // Resalta los dígitos hexadecimales iniciales en 0
    metHex.replaceChildren();
    const cerosHex = Math.floor(cerosActuales / 4);
    const spCeros = document.createElement('span');
    spCeros.className = 'hex-ceros';
    spCeros.textContent = hexActual.slice(0, cerosHex);
    const spResto = document.createElement('span');
    spResto.textContent = hexActual.slice(cerosHex);
    metHex.append(spCeros, spResto);

    estadoEl.className = 'e3-estado';
    if (fase === 'listo') {
      estadoEl.textContent = plantilla(t.estadoListo, { bits: bitsObj });
    } else if (fase === 'minando') {
      estadoEl.classList.add('minando');
      estadoEl.textContent = plantilla(t.estadoMinando, { mejor: mejorCeros, bits: bitsObj });
    } else if (fase === 'cancelado') {
      estadoEl.textContent = plantilla(t.estadoCancelado, { intentos: formatearNumero(intentos, idioma) });
    } else if (fase === 'acunado') {
      estadoEl.classList.add('ok');
      estadoEl.textContent = plantilla(t.estadoAcunado, { ceros: cerosActuales });
    } else if (fase === 'verificado') {
      estadoEl.classList.add(verificadoOk ? 'ok' : 'mal');
      estadoEl.textContent = verificadoOk
        ? plantilla(t.estadoVerificadoOk, { ceros: cerosActuales })
        : t.estadoVerificadoMal;
    }

    pintarDesgloseSello();

    if (fase === 'verificado' && msVerificar !== null) {
      comparador.hidden = false;
      cmpCrear.replaceChildren();
      const l1 = document.createElement('span');
      l1.textContent = `${t.metricaAcunar} (${formatearNumero(intentos, idioma)})`;
      const v1 = document.createElement('strong');
      v1.textContent = formatearMs(msAcunar, idioma);
      cmpCrear.append(l1, v1);

      cmpVerif.replaceChildren();
      const l2 = document.createElement('span');
      l2.textContent = t.metricaVerificar;
      const v2 = document.createElement('strong');
      const bajoResolucion = msVerificar < 0.05;
      v2.textContent = bajoResolucion ? t.menorQueResolucion : formatearMs(msVerificar, idioma);
      cmpVerif.append(l2, v2);

      const divisor = bajoResolucion ? 0.1 : msVerificar;
      const veces = Math.max(1, Math.round(msAcunar / divisor));
      cmpRazon.textContent = plantilla(
        bajoResolucion ? t.metricaRazonMayor : t.metricaRazon,
        { veces: formatearNumero(veces, idioma) },
      );
    } else {
      comparador.hidden = true;
    }
  }

  rango.addEventListener('input', () => fijarBits(Number(rango.value)));
  recInput.addEventListener('change', () => {
    recurso = limpiarRecurso(recInput.value);
    recInput.value = recurso;
    if (fase === 'listo') actualizarVistaPrevia();
  });
  btnAcunar.addEventListener('click', iniciarMinado);
  btnCancelar.addEventListener('click', cancelarMinado);
  btnVerificar.addEventListener('click', ejecutarVerificacion);

  construirRespaldoPlano();
  actualizarVistaPrevia();

  return {
    redimensionar(w, h, camera) {
      if (!grupoLocal || !camera) return;
      const aspecto = w / Math.max(1, h);
      const fovRad = (camera.fov * Math.PI) / 180;
      const tanHalfV = Math.tan(fovRad / 2);
      const tanHalfH = tanHalfV * aspecto;

      // Encuadra la matriz completa dejando espacio arriba (HUD) y abajo (panel)
      const margenAncho = w < 640 ? 1.12 : 1.24;
      const margenAlto = w < 640 ? 2.25 : 1.95;
      const distX = (anchoMatriz * 0.5 * margenAncho) / Math.max(0.25, tanHalfH);
      const distY = (altoMatriz * 0.5 * margenAlto) / Math.max(0.25, tanHalfV);
      const dist = Math.max(distX, distY, 15.5);

      camera.position.set(0, w < 640 ? -1.4 : -1.25, dist);
      camera.lookAt(0, w < 640 ? -1.4 : -1.25, 0);
      // Desplaza el grupo ligeramente hacia arriba para despejar el panel inferior
      grupoLocal.position.set(0, w < 640 ? 1.8 : 1.35, 0);
    },
    actualizar(dt, tAcum, reducido) {
      if (!grupoLocal) return;
      if (pulsoVerif > 0) {
        pulsoVerif = Math.min(1, pulsoVerif + dt * 3.1);
        if (pulsoVerif >= 1) pulsoVerif = 0;
      }
      if (pulsoAcierto > 0) {
        pulsoAcierto = Math.max(0, pulsoAcierto - dt * 1.4);
      }
      if (matBit) {
        matBit.uniforms.uPulsoVerif.value = pulsoVerif;
        matBit.uniforms.uPulsoAcierto.value = pulsoAcierto;
      }
      if (!reducido) {
        const amp = fase === 'minando' ? 0.09 : 0.045;
        grupoLocal.rotation.y = Math.sin(tAcum * 0.55) * amp;
        grupoLocal.rotation.x = Math.cos(tAcum * 0.42) * (amp * 0.35);
        if (anilloFondo) {
          anilloFondo.rotation.z += dt * (fase === 'minando' ? 1.4 : 0.14);
          matAnillo.opacity = fase === 'minando' ? 0.28 : 0.12;
          matAnillo.color.setHex(fase === 'minando' ? 0xf5ab3d : 0x3cc878);
        }
      } else {
        grupoLocal.rotation.set(0, 0, 0);
      }
    },
    necesitaAnimar() {
      // Mantiene 60 fps mientras mina, dura el pulso de acierto o corre la onda de verificación;
      // en reposo total no quema GPU innecesaria
      return fase === 'minando' || pulsoVerif > 0 || pulsoAcierto > 0;
    },
    cambiarIdioma() {
      pintarUI();
      if (!esWebglActivo()) sincronizarRespaldo();
    },
    sincronizarRespaldo,
    destroy() {
      destruida = true;
      cancelarMinado();
      if (worker) {
        try { worker.terminate(); } catch { /* noop */ }
        worker = null;
      }
      if (soporte3D && grupoLocal) {
        soporte3D.grupoEscena.remove(grupoLocal);
        if (geomBit) geomBit.dispose();
        if (matBit) matBit.dispose();
        if (mesh3D) mesh3D.dispose();
        if (geomMarco) geomMarco.dispose();
        if (matMarco) matMarco.dispose();
        if (geomAnillo) geomAnillo.dispose();
        if (matAnillo) matAnillo.dispose();
      }
    },
  };
}
