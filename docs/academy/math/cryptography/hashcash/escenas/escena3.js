/**
 * Escena 3: «Acuña tu sello» (corazón de la lección).
 * - Empieza en 18 bits (para sentir el trabajo real) y ofrece «Un intento» (paso a paso)
 *   antes o junto a «Que busque sola» (Web Worker con respaldo por tandas).
 * - Matriz 3D adaptable: 16×10 en horizontal y 10×16 en vertical (390px) para que el marco
 *   de ceros quepa entero (hasta 2 filas) sin perder ningún bit ni desbordar.
 * - Récord de ceros marcado en la fila con barra luminosa y pulso al batirse.
 * - Encuadre exacto en el espacio libre real entre telemetría superior y panel inferior.
 * - Verificación medida con miles de repeticiones reales en Worker (µs, promedio de N repeticiones).
 * - Panel minimalista: una sola cosa por fase (listo → minando → acuñado → verificado).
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
import { TEXTOS, plantilla, formatearNumero, formatearMs, formatearUs } from '../textos.js';

const TOTAL_BITS = 160;
const WORKER_URL = new URL('../trabajador.js', import.meta.url);
const ORDEN_CAMPOS = ['ver', 'bits', 'fecha', 'recurso', 'ext', 'azar', 'contador'];

export function crearEscena3({ soporte3D, panelEl, respaldoEl, obtenerIdioma, esWebglActivo }) {
  let bitsObj = 18;
  let recurso = 'k@ejemplo.test';
  let mostrarRecurso = false;

  // Fases: 'listo' | 'paso' | 'minando' | 'cancelado' | 'acunado' | 'verificando' | 'verificado'
  let fase = 'listo';
  let prefijoSesion = '';
  let recursoSesion = '';
  let bitsSesion = bitsObj;
  let intentos = 0;
  let msAcunar = 0;
  let usVerificar = null;
  let repsVerificar = 0;
  let mejorCeros = 0;
  let selloActual = '';
  let ultimoContador = 'AA';
  let hexActual = '';
  let cerosActuales = 0;
  let bitsArray = new Uint8Array(TOTAL_BITS);
  let campoActivo = 'contador';
  let verificadoOk = false;

  let trabajoId = 0;
  let worker = null;
  let workerMsgHandler = null;
  let trabajoFallback = null;
  let timerTanda = 0;
  let pulsoVerif = 0;
  let pulsoAcierto = 0;
  let pulsoRecord = 0;
  let destruida = false;

  // Disposición dinámica: 16×10 en horizontal, 10×16 en vertical
  let cols = 16;
  let filas = 10;
  const pasoX = 1.02;
  const pasoY = 1.12;

  let mesh3D = null;
  let marco3D = null;
  let record3D = null;
  let anilloFondo = null;
  let attrBit = null;
  let attrEstado = null;
  let grupoLocal = null;
  let geomBit = null;
  let matBit = null;
  let geomMarco = null;
  let matMarco = null;
  let geomRecord = null;
  let matRecord = null;
  let geomAnillo = null;
  let matAnillo = null;

  function dimensionesMatriz() {
    return {
      ancho: (cols - 1) * pasoX + 1.1,
      alto: (filas - 1) * pasoY + 1.25,
    };
  }

  function posCelda(idx) {
    const col = idx % cols;
    const fila = Math.floor(idx / cols);
    const x = (col - (cols - 1) / 2) * pasoX;
    const y = ((filas - 1) / 2 - fila) * pasoY;
    const curv = -0.018 * x * x;
    return { x, y, z: curv };
  }

  function recolocarInstancias3D() {
    if (!soporte3D || !mesh3D) return;
    const dummy = new soporte3D.THREE.Object3D();
    for (let i = 0; i < TOTAL_BITS; i++) {
      const { x, y, z } = posCelda(i);
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, -x * 0.028, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      mesh3D.setMatrixAt(i, dummy.matrix);
    }
    mesh3D.instanceMatrix.needsUpdate = true;
    actualizarMarcoObjetivo3D();
    actualizarBarraRecord3D();
  }

  function actualizarMarcoObjetivo3D() {
    if (!soporte3D || !marco3D) return;
    const pts = [];
    const hw = pasoX * 0.47;
    const hh = pasoY * 0.47;
    for (let i = 0; i < bitsObj; i++) {
      const { x, y, z } = posCelda(i);
      const col = i % cols;
      const fila = Math.floor(i / cols);
      const zf = z + 0.16;
      const hayArr = fila > 0 && (i - cols) < bitsObj;
      const hayAbj = (i + cols) < bitsObj;
      const hayIzq = col > 0;
      const hayDer = col < cols - 1 && (i + 1) < bitsObj;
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

  /** Subraya con segmentos brillantes las celdas hasta el récord actual de ceros en la fila. */
  function actualizarBarraRecord3D() {
    if (!soporte3D || !record3D) return;
    const pts = [];
    const hasta = Math.min(bitsObj, mejorCeros);
    const hw = pasoX * 0.42;
    const yOff = -pasoY * 0.44;
    for (let i = 0; i < hasta; i++) {
      const { x, y, z } = posCelda(i);
      const zf = z + 0.24;
      pts.push(x - hw, y + yOff, zf, x + hw, y + yOff, zf);
      pts.push(x - hw, y + yOff - 0.06, zf, x + hw, y + yOff - 0.06, zf);
    }
    const nuevo = new soporte3D.THREE.BufferGeometry();
    nuevo.setAttribute('position', new soporte3D.THREE.Float32BufferAttribute(pts, 3));
    record3D.geometry.dispose();
    record3D.geometry = nuevo;
    geomRecord = nuevo;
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
        uPulsoRecord: { value: 0 },
      },
      vertexShader: `
        attribute float aBit;
        attribute float aEstado;
        attribute float aIdx;
        uniform float uPulsoVerif;
        uniform float uPulsoAcierto;
        uniform float uPulsoRecord;
        varying vec2 vUv;
        varying float vEstado;
        varying float vOnda;
        void main() {
          vUv = vec2(uv.x * 0.5 + aBit * 0.5, uv.y);
          vEstado = aEstado;
          float frente = uPulsoVerif * 1.25 - 0.1;
          vOnda = uPulsoVerif > 0.001 ? exp(-pow((aIdx - frente) * 14.0, 2.0)) : 0.0;
          vec3 p = position;
          float elev = 0.0;
          if (aEstado > 2.5) elev = 0.62 + uPulsoAcierto * 0.42;
          else if (aEstado > 1.5) elev = 0.34 + uPulsoRecord * 0.38;
          else if (aEstado > 0.5) elev = 0.14;
          elev += vOnda * 0.45;
          vec4 mundo = instanceMatrix * vec4(p, 1.0);
          mundo.z += elev;
          gl_Position = projectionMatrix * modelViewMatrix * mundo;
        }
      `,
      fragmentShader: `
        uniform sampler2D uAtlas;
        uniform float uPulsoAcierto;
        uniform float uPulsoRecord;
        varying vec2 vUv;
        varying float vEstado;
        varying float vOnda;
        void main() {
          float a = texture2D(uAtlas, vUv).a;
          if (a < 0.06) discard;
          // 0 = resto, 1 = objetivo sin 0 (ámbar), 2 = zona alcanzada por récord o cero actual, 3 = cero fijado al acertar
          vec3 colResto = vec3(0.44, 0.50, 0.56);
          vec3 colAmbar = vec3(0.96, 0.67, 0.24);
          vec3 colVerde = vec3(0.24, 0.88, 0.54);
          vec3 col = colResto;
          float alfa = 0.55;
          if (vEstado > 2.5) {
            col = mix(colVerde, vec3(0.86, 1.0, 0.92), uPulsoAcierto * 0.7);
            alfa = 0.99;
          } else if (vEstado > 1.5) {
            col = mix(colVerde, vec3(0.98, 0.96, 0.68), uPulsoRecord * 0.65);
            alfa = 0.96;
          } else if (vEstado > 0.5) {
            col = colAmbar;
            alfa = 0.90;
          }
          col = mix(col, vec3(0.55, 0.96, 1.0), vOnda * 0.85);
          alfa = min(1.0, alfa + vOnda * 0.35);
          gl_FragColor = vec4(col, a * alfa);
        }
      `,
    });

    mesh3D = new THREE.InstancedMesh(geomBit, matBit, TOTAL_BITS);
    grupoLocal.add(mesh3D);

    geomMarco = new THREE.BufferGeometry();
    matMarco = new THREE.LineBasicMaterial({ color: 0x3cc878, transparent: true, opacity: 0.85 });
    marco3D = new THREE.LineSegments(geomMarco, matMarco);
    grupoLocal.add(marco3D);

    geomRecord = new THREE.BufferGeometry();
    matRecord = new THREE.LineBasicMaterial({ color: 0x7ff0b1, transparent: true, opacity: 0.95 });
    record3D = new THREE.LineSegments(geomRecord, matRecord);
    grupoLocal.add(record3D);

    geomAnillo = new THREE.RingGeometry(8.6, 8.72, 72);
    matAnillo = new THREE.MeshBasicMaterial({
      color: 0x3cc878,
      transparent: true,
      opacity: 0.12,
      side: THREE.DoubleSide,
    });
    anilloFondo = new THREE.Mesh(geomAnillo, matAnillo);
    anilloFondo.position.set(0, 0, -2.8);
    grupoLocal.add(anilloFondo);

    recolocarInstancias3D();
  }

  function actualizarBits3D() {
    if (!attrBit || !attrEstado) return;
    const acierto = fase === 'acunado' || fase === 'verificando' || fase === 'verificado';
    for (let i = 0; i < TOTAL_BITS; i++) {
      attrBit.array[i] = bitsArray[i] ? 1 : 0;
      if (i < bitsObj) {
        if (acierto && i < cerosActuales) attrEstado.array[i] = 3;
        else if (i < cerosActuales) attrEstado.array[i] = 2;
        else attrEstado.array[i] = 1;
      } else {
        attrEstado.array[i] = 0;
      }
    }
    attrBit.needsUpdate = true;
    attrEstado.needsUpdate = true;
    actualizarBarraRecord3D();

    if (matMarco) {
      matMarco.color.setHex(acierto ? 0x5df2a1 : fase === 'minando' ? 0xf5ab3d : 0x3cc878);
      matMarco.opacity = acierto ? 0.96 : 0.72;
    }
    if (soporte3D) soporte3D.pedirCuadro();
  }

  // --- Respaldo plano (sin WebGL) ---
  let celdasRespaldo = [];
  let gridRespaldo = null;
  let notaRespaldo = null;

  function construirRespaldoPlano() {
    respaldoEl.replaceChildren();
    const wrap = document.createElement('div');
    wrap.className = 'respaldo-bits-wrap';
    notaRespaldo = document.createElement('p');
    notaRespaldo.className = 'respaldo-nota';
    gridRespaldo = document.createElement('div');
    gridRespaldo.className = 'respaldo-grid';
    gridRespaldo.setAttribute('aria-hidden', 'true');

    celdasRespaldo = [];
    for (let i = 0; i < TOTAL_BITS; i++) {
      const sp = document.createElement('span');
      sp.className = 'rbit';
      sp.textContent = '0';
      gridRespaldo.appendChild(sp);
      celdasRespaldo.push(sp);
    }
    wrap.append(notaRespaldo, gridRespaldo);
    respaldoEl.appendChild(wrap);
  }

  function sincronizarRespaldo() {
    if (!celdasRespaldo.length) construirRespaldoPlano();
    const t = TEXTOS[obtenerIdioma()].e3;
    if (notaRespaldo) notaRespaldo.textContent = t.respaldoNota;
    if (gridRespaldo) {
      gridRespaldo.classList.toggle('vertical', cols === 10);
    }
    for (let i = 0; i < TOTAL_BITS; i++) {
      const sp = celdasRespaldo[i];
      sp.textContent = bitsArray[i] ? '1' : '0';
      if (i < bitsObj) {
        sp.className = i < cerosActuales ? 'rbit cero' : i < mejorCeros ? 'rbit obj record' : 'rbit obj';
      } else {
        sp.className = 'rbit';
      }
    }
  }

  // --- DOM: franja superior de telemetría + panel inferior liviano por fase ---
  panelEl.replaceChildren();

  const telemetria = document.createElement('div');
  telemetria.className = 'e3-telemetria';
  telemetria.dataset.zona = 'superior';
  telemetria.setAttribute('aria-live', 'polite');

  function crearMetrica() {
    const d = document.createElement('div');
    d.className = 'met-item';
    const lab = document.createElement('span');
    lab.className = 'met-lab';
    const val = document.createElement('strong');
    val.className = 'met-val';
    d.append(lab, val);
    return { d, lab, val };
  }
  const mInt = crearMetrica();
  const mRec = crearMetrica();
  const mVel = crearMetrica();
  const metHex = document.createElement('code');
  metHex.className = 'met-hex solo-escritorio';
  telemetria.append(mInt.d, mRec.d, mVel.d, metHex);

  const panel = document.createElement('section');
  panel.className = 'e3-panel';
  panel.dataset.zona = 'inferior';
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

  // Bloque A: configuración (solo antes de acertar, oculto mientras mina y tras acertar)
  const zonaConfig = document.createElement('div');
  zonaConfig.className = 'e3-config';

  const bitsTop = document.createElement('div');
  bitsTop.className = 'e3-bits-top';
  const bitsLabel = document.createElement('label');
  bitsLabel.htmlFor = 'e3-rango';
  const bitsOut = document.createElement('strong');
  bitsOut.className = 'e3-bits-val';
  const bitsProm = document.createElement('span');
  bitsProm.className = 'e3-prom';
  const btnToggleRec = document.createElement('button');
  btnToggleRec.type = 'button';
  btnToggleRec.className = 'btn-enlace';
  bitsTop.append(bitsLabel, bitsOut, bitsProm, btnToggleRec);

  const bitsFila = document.createElement('div');
  bitsFila.className = 'e3-bits-fila';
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
  for (const b of [4, 12, 16, 18, 20]) {
    const bp = document.createElement('button');
    bp.type = 'button';
    bp.className = 'chip-preset';
    bp.dataset.bits = String(b);
    bp.textContent = String(b);
    bp.addEventListener('click', () => fijarBits(b));
    presets.appendChild(bp);
    botonesPreset.push(bp);
  }
  bitsFila.append(rango, presets);

  const bloqueRecurso = document.createElement('div');
  bloqueRecurso.className = 'e3-recurso';
  bloqueRecurso.hidden = true;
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

  const filaAccionesConfig = document.createElement('div');
  filaAccionesConfig.className = 'e3-acciones';
  const btnPaso = document.createElement('button');
  btnPaso.type = 'button';
  btnPaso.className = 'btn';
  const btnBuscar = document.createElement('button');
  btnBuscar.type = 'button';
  btnBuscar.className = 'btn primario';
  filaAccionesConfig.append(btnPaso, btnBuscar);

  zonaConfig.append(bitsTop, bitsFila, bloqueRecurso, filaAccionesConfig);

  // Bloque B: buscando (mínimo: solo estado + Cancelar para dejar mirar la matriz)
  const zonaBuscando = document.createElement('div');
  zonaBuscando.className = 'e3-buscando';
  zonaBuscando.hidden = true;
  const estadoBuscando = document.createElement('p');
  estadoBuscando.className = 'e3-estado minando';
  const btnCancelar = document.createElement('button');
  btnCancelar.type = 'button';
  btnCancelar.className = 'btn peligro';
  zonaBuscando.append(estadoBuscando, btnCancelar);

  // Estado general (para listo / paso / cancelado / acuñado / verificado)
  const estadoEl = document.createElement('p');
  estadoEl.className = 'e3-estado';
  estadoEl.setAttribute('role', 'status');
  estadoEl.setAttribute('aria-live', 'polite');

  // Bloque C: sello acuñado (7 campos tocables + Verificar + Probar otro)
  const zonaSello = document.createElement('div');
  zonaSello.className = 'e3-sello-zona';
  zonaSello.hidden = true;
  const selloTokens = document.createElement('div');
  selloTokens.className = 'e3-sello-tokens';
  const selloDesc = document.createElement('p');
  selloDesc.className = 'e3-sello-desc';
  const accionesSello = document.createElement('div');
  accionesSello.className = 'e3-acciones';
  const btnVerificar = document.createElement('button');
  btnVerificar.type = 'button';
  btnVerificar.className = 'btn acento';
  const btnOtroSello = document.createElement('button');
  btnOtroSello.type = 'button';
  btnOtroSello.className = 'btn';
  accionesSello.append(btnVerificar, btnOtroSello);
  zonaSello.append(selloTokens, selloDesc, accionesSello);

  // Bloque D: tras verificar (los dos tiempos lado a lado + Probar otro)
  const zonaVerif = document.createElement('div');
  zonaVerif.className = 'e3-verif-zona';
  zonaVerif.hidden = true;
  const comparador = document.createElement('div');
  comparador.className = 'e3-comparador';
  const cmpCrear = document.createElement('div');
  cmpCrear.className = 'cmp-col crear';
  const cmpVerif = document.createElement('div');
  cmpVerif.className = 'cmp-col verif';
  const cmpRazon = document.createElement('div');
  cmpRazon.className = 'cmp-razon';
  comparador.append(cmpCrear, cmpVerif, cmpRazon);
  const accionesVerif = document.createElement('div');
  accionesVerif.className = 'e3-acciones';
  const btnOtroVerif = document.createElement('button');
  btnOtroVerif.type = 'button';
  btnOtroVerif.className = 'btn primario';
  accionesVerif.append(btnOtroVerif);
  zonaVerif.append(comparador, accionesVerif);

  panel.append(cab, zonaConfig, zonaBuscando, estadoEl, zonaSello, zonaVerif);
  panelEl.append(telemetria, panel);

  function desconectarMensajesWorker() {
    trabajoFallback = null;
    if (!worker || !workerMsgHandler) return;
    worker.removeEventListener('message', workerMsgHandler);
    workerMsgHandler = null;
  }

  function terminarWorker(objetivo = worker) {
    if (!objetivo || worker !== objetivo) return;
    desconectarMensajesWorker();
    worker = null;
    try { objetivo.terminate(); } catch { /* noop */ }
  }

  // --- Lógica de sesión, paso a paso, worker y verificación medida ---
  function nuevaSesion() {
    cancelarTrabajoSilencioso();
    recurso = limpiarRecurso(recInput.value);
    recInput.value = recurso;
    recursoSesion = recurso;
    bitsSesion = bitsObj;
    prefijoSesion = crearPrefijoSello({ bits: bitsObj, recurso: recursoSesion });
    intentos = 0;
    msAcunar = 0;
    usVerificar = null;
    repsVerificar = 0;
    mejorCeros = 0;
    selloActual = '';
    verificadoOk = false;
    pulsoAcierto = 0;
    pulsoVerif = 0;
    pulsoRecord = 0;

    // Mostrar hash real del intento inicial (0) como vista previa antes de empezar
    ultimoContador = contadorBase64(0);
    const digest = sha1Bytes(prefijoSesion + ultimoContador);
    bitsArray = bytesABits(digest);
    hexActual = bytesAHex(digest);
    cerosActuales = cerosInicialesBytes(digest);
    mejorCeros = 0;
    fase = 'listo';
    actualizarBits3D();
    if (!esWebglActivo()) sincronizarRespaldo();
    pintarUI();
    solicitarReencuadre();
  }

  function solicitarReencuadre() {
    if (soporte3D) requestAnimationFrame(() => soporte3D.reencuadrar());
  }

  function fijarBits(n) {
    if (fase === 'minando' || fase === 'verificando') cancelarTrabajoSilencioso();
    bitsObj = Math.max(4, Math.min(20, Math.trunc(n)));
    rango.value = String(bitsObj);
    actualizarMarcoObjetivo3D();
    nuevaSesion();
  }

  function sincronizarDestinatarioOSesion() {
    const limpio = limpiarRecurso(recInput.value);
    if (!prefijoSesion || limpio !== recursoSesion || bitsObj !== bitsSesion || fase === 'acunado' || fase === 'verificado') {
      nuevaSesion();
    }
  }

  function darUnIntento() {
    if (fase === 'minando' || fase === 'verificando') return;
    sincronizarDestinatarioOSesion();
    const t0 = performance.now();
    const contador = contadorBase64(intentos);
    const candidato = prefijoSesion + contador;
    const digest = sha1Bytes(candidato);
    const dt = performance.now() - t0;

    intentos += 1;
    msAcunar += Math.max(0.005, dt);
    ultimoContador = contador;
    bitsArray = bytesABits(digest);
    hexActual = bytesAHex(digest);
    cerosActuales = cerosInicialesBytes(digest);

    if (cerosActuales > mejorCeros) {
      mejorCeros = cerosActuales;
      pulsoRecord = 1;
    }

    if (cerosActuales >= bitsObj) {
      selloActual = candidato;
      fase = 'acunado';
      pulsoAcierto = 1;
      campoActivo = 'contador';
    } else {
      fase = 'paso';
    }

    actualizarBits3D();
    if (!esWebglActivo()) sincronizarRespaldo();
    pintarUI();
    solicitarReencuadre();
  }

  function cancelarTrabajoSilencioso() {
    trabajoId += 1;
    desconectarMensajesWorker();
    if (worker) {
      try { worker.postMessage({ tipo: 'cancelar' }); } catch { /* noop */ }
    }
    if (timerTanda) {
      clearTimeout(timerTanda);
      timerTanda = 0;
    }
  }

  function cancelarMinado() {
    cancelarTrabajoSilencioso();
    if (fase === 'minando') {
      fase = 'cancelado';
      actualizarBits3D();
      if (!esWebglActivo()) sincronizarRespaldo();
      pintarUI();
      solicitarReencuadre();
    }
  }

  function obtenerWorker() {
    if (worker) return worker;
    if (typeof Worker === 'undefined') return null;
    try {
      const instancia = new Worker(WORKER_URL, { type: 'module' });
      instancia.addEventListener('error', () => {
        if (worker !== instancia) return;
        const fb = trabajoFallback;
        terminarWorker(instancia);
        if (!destruida && fb) fb();
      });
      worker = instancia;
      return worker;
    } catch {
      worker = null;
      return null;
    }
  }

  function iniciarBusquedaAutomatica() {
    if (fase === 'minando' || fase === 'verificando') return;
    sincronizarDestinatarioOSesion();
    const id = ++trabajoId;
    const desdeBase = intentos;
    const msPrevio = msAcunar;
    fase = 'minando';
    pulsoAcierto = 0;
    pulsoVerif = 0;
    pintarUI();
    solicitarReencuadre();
    if (soporte3D) soporte3D.pedirCuadro();

    const alProgreso = (data) => {
      if (destruida || id !== trabajoId) return;
      intentos = data.intentos;
      msAcunar = msPrevio + data.ms;
      if ((data.mejorCeros || 0) > mejorCeros) {
        mejorCeros = data.mejorCeros;
        pulsoRecord = 1;
      }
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
      msAcunar = msPrevio + data.ms;
      selloActual = data.sello;
      hexActual = data.hex;
      cerosActuales = data.ceros;
      mejorCeros = Math.max(mejorCeros, data.ceros);
      bitsArray = data.bits instanceof Uint8Array ? data.bits : Uint8Array.from(data.bits);
      fase = 'acunado';
      pulsoAcierto = 1;
      campoActivo = 'contador';
      actualizarBits3D();
      if (!esWebglActivo()) sincronizarRespaldo();
      pintarUI();
      solicitarReencuadre();
    };

    const w = obtenerWorker();
    if (w) {
      desconectarMensajesWorker();
      let respaldoIniciado = false;
      trabajoFallback = () => {
        if (respaldoIniciado || destruida || id !== trabajoId || fase !== 'minando') return;
        respaldoIniciado = true;
        correrEnTandas(id, prefijoSesion, desdeBase, alProgreso, alCompletar);
      };
      workerMsgHandler = (ev) => {
        const d = ev.data || {};
        if (d.id !== id || id !== trabajoId) return;
        if (d.tipo === 'progreso') alProgreso(d);
        else if (d.tipo === 'hecho') {
          desconectarMensajesWorker();
          alCompletar(d);
        }
      };
      w.addEventListener('message', workerMsgHandler);
      w.postMessage({ tipo: 'acunar', id, prefijo: prefijoSesion, bits: bitsObj, desde: desdeBase });
    } else {
      correrEnTandas(id, prefijoSesion, desdeBase, alProgreso, alCompletar);
    }
  }

  function correrEnTandas(id, prefijo, desdeInicial, alProgreso, alCompletar) {
    let desde = desdeInicial;
    let mejor = mejorCeros;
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

  function medirVerificacionLocal(id) {
    const primera = verificarSello(selloActual, { recursoEsperado: recursoSesion, bitsMinimos: bitsSesion });
    let reps = 0;
    const t0 = performance.now();
    let dt = 0;
    while (reps < 2000 || (dt < 55 && reps < 30000)) {
      for (let i = 0; i < 400; i++) {
        verificarSello(selloActual, { recursoEsperado: recursoSesion, bitsMinimos: bitsSesion });
      }
      reps += 400;
      dt = performance.now() - t0;
    }
    if (destruida || id !== trabajoId) return;
    completarVerificacion({
      valido: primera.valido,
      ceros: primera.ceros,
      hex: primera.hex,
      bits: primera.bits,
      repeticiones: reps,
      usPorHash: (dt * 1000) / reps,
    });
  }

  function completarVerificacion(d) {
    verificadoOk = d.valido;
    repsVerificar = d.repeticiones;
    usVerificar = d.usPorHash;
    if (d.bits) {
      bitsArray = d.bits instanceof Uint8Array ? d.bits : Uint8Array.from(d.bits);
      hexActual = d.hex;
      cerosActuales = d.ceros;
    }
    fase = 'verificado';
    pulsoVerif = 0.01;
    actualizarBits3D();
    if (!esWebglActivo()) sincronizarRespaldo();
    pintarUI();
    solicitarReencuadre();
  }

  function ejecutarVerificacion() {
    if (!selloActual || fase === 'verificando') return;
    const id = ++trabajoId;
    fase = 'verificando';
    pintarUI();

    const w = obtenerWorker();
    if (w) {
      desconectarMensajesWorker();
      let respaldoIniciado = false;
      trabajoFallback = () => {
        if (respaldoIniciado || destruida || id !== trabajoId || fase !== 'verificando') return;
        respaldoIniciado = true;
        medirVerificacionLocal(id);
      };
      workerMsgHandler = (ev) => {
        const d = ev.data || {};
        if (d.id !== id || id !== trabajoId || d.tipo !== 'verificadoMedido') return;
        desconectarMensajesWorker();
        if (!destruida) completarVerificacion(d);
      };
      w.addEventListener('message', workerMsgHandler);
      w.postMessage({
        tipo: 'medirVerificar',
        id,
        sello: selloActual,
        recursoEsperado: recursoSesion,
        bitsMinimos: bitsSesion,
      });
    } else {
      setTimeout(() => medirVerificacionLocal(id), 16);
    }
  }

  function pintarDesgloseSello() {
    const t = TEXTOS[obtenerIdioma()].e3;
    const campos = parsearSello(selloActual);
    if (!campos) return;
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

    // Telemetría superior compacta
    mInt.lab.textContent = t.metricaIntentos;
    mInt.val.textContent = formatearNumero(intentos, idioma);
    mRec.lab.textContent = t.metricaRecord;
    mRec.val.textContent = `${Math.min(mejorCeros, bitsObj)}/${bitsObj}`;
    mVel.lab.textContent = t.metricaVel;
    const khs = msAcunar > 0 ? intentos / msAcunar : 0;
    mVel.val.textContent = khs > 0 ? `${Math.round(khs).toLocaleString(idioma === 'en' ? 'en-US' : 'es-MX')} kH/s` : '—';

    metHex.replaceChildren();
    const cerosHex = Math.floor(cerosActuales / 4);
    const spC = document.createElement('span');
    spC.className = 'hex-ceros';
    spC.textContent = hexActual.slice(0, cerosHex);
    const spR = document.createElement('span');
    spR.textContent = hexActual.slice(cerosHex);
    metHex.append(spC, spR);

    // Visibilidad estricta: una cosa a la vez según fase
    const enConfig = fase === 'listo' || fase === 'paso' || fase === 'cancelado';
    const enMinando = fase === 'minando';
    const enSello = fase === 'acunado' || fase === 'verificando';
    const enVerif = fase === 'verificado';

    cab.hidden = enMinando;
    kicker.textContent = t.kicker;
    titulo.textContent = t.titulo;
    frase.textContent = plantilla(t.frase, { bits: bitsObj });
    frase.hidden = enSello || enVerif;

    zonaConfig.hidden = !enConfig;
    zonaBuscando.hidden = !enMinando;
    zonaSello.hidden = !enSello;
    zonaVerif.hidden = !enVerif;
    estadoEl.hidden = enMinando;

    if (enConfig) {
      bitsLabel.textContent = t.dificultad;
      bitsOut.textContent = plantilla(t.bitsUnidad, { bits: bitsObj });
      bitsProm.textContent = plantilla(t.promedio, {
        bits: bitsObj,
        esperado: formatearNumero(esperado, idioma),
      });
      btnToggleRec.textContent = t.btnCambiarRecurso;
      bloqueRecurso.hidden = !mostrarRecurso;
      recLabel.textContent = t.recursoLabel;
      recInput.placeholder = t.recursoPlaceholder;

      for (const bp of botonesPreset) {
        bp.setAttribute('aria-pressed', Number(bp.dataset.bits) === bitsObj ? 'true' : 'false');
      }
      btnPaso.textContent = t.btnPaso;
      btnBuscar.textContent = t.btnBuscar;
    }

    if (enMinando) {
      estadoBuscando.textContent = plantilla(t.estadoMinando, { mejor: mejorCeros, bits: bitsObj });
      btnCancelar.textContent = t.btnCancelar;
    }

    estadoEl.className = 'e3-estado';
    if (fase === 'listo') {
      estadoEl.textContent = t.estadoListo;
    } else if (fase === 'paso') {
      estadoEl.textContent = plantilla(t.estadoPaso, {
        intentos: formatearNumero(intentos, idioma),
        contador: ultimoContador,
        ceros: cerosActuales,
        bits: bitsObj,
        mejor: mejorCeros,
      });
    } else if (fase === 'cancelado') {
      estadoEl.textContent = plantilla(t.estadoCancelado, {
        intentos: formatearNumero(intentos, idioma),
        mejor: mejorCeros,
        bits: bitsObj,
      });
    } else if (fase === 'acunado' || fase === 'verificando') {
      estadoEl.classList.add('ok');
      estadoEl.textContent = plantilla(t.estadoAcunado, {
        intentos: formatearNumero(intentos, idioma),
        ceros: cerosActuales,
      });
      pintarDesgloseSello();
      btnVerificar.textContent = fase === 'verificando' ? t.btnVerificando : t.btnVerificar;
      btnVerificar.disabled = fase === 'verificando';
      btnOtroSello.textContent = t.btnOtro;
    } else if (fase === 'verificado' && usVerificar !== null) {
      estadoEl.classList.add(verificadoOk ? 'ok' : 'mal');
      estadoEl.textContent = verificadoOk
        ? plantilla(t.estadoVerificadoOk, { ceros: cerosActuales })
        : t.estadoVerificadoMal;

      cmpCrear.replaceChildren();
      const l1 = document.createElement('span');
      l1.textContent = plantilla(t.metricaAcunar, { intentos: formatearNumero(intentos, idioma) });
      const v1 = document.createElement('strong');
      v1.textContent = formatearMs(msAcunar, idioma);
      cmpCrear.append(l1, v1);

      cmpVerif.replaceChildren();
      const l2 = document.createElement('span');
      l2.textContent = t.metricaVerificar;
      const v2 = document.createElement('strong');
      v2.textContent = formatearUs(usVerificar, idioma);
      const sub2 = document.createElement('small');
      sub2.textContent = plantilla(t.metricaPromRep, { reps: formatearNumero(repsVerificar, idioma) });
      cmpVerif.append(l2, v2, sub2);

      const usAcunar = msAcunar * 1000;
      const veces = Math.max(1, Math.round(usAcunar / Math.max(0.01, usVerificar)));
      cmpRazon.textContent = plantilla(t.metricaRazon, { veces: formatearNumero(veces, idioma) });
      btnOtroVerif.textContent = t.btnOtro;
    }
  }

  rango.addEventListener('input', () => fijarBits(Number(rango.value)));
  btnToggleRec.addEventListener('click', () => {
    mostrarRecurso = !mostrarRecurso;
    pintarUI();
    solicitarReencuadre();
  });
  recInput.addEventListener('change', () => {
    if (fase === 'minando' || fase === 'verificando') return;
    if (limpiarRecurso(recInput.value) !== recursoSesion) {
      nuevaSesion();
    }
  });
  recInput.addEventListener('input', () => {
    if (fase === 'minando' || fase === 'verificando') return;
    const limpio = limpiarRecurso(recInput.value);
    if (limpio !== recursoSesion) {
      recursoSesion = limpio;
      recurso = limpio;
      prefijoSesion = crearPrefijoSello({ bits: bitsObj, recurso: recursoSesion });
      bitsSesion = bitsObj;
      intentos = 0;
      msAcunar = 0;
      mejorCeros = 0;
      selloActual = '';
      verificadoOk = false;
      usVerificar = null;
      repsVerificar = 0;
      ultimoContador = contadorBase64(0);
      const digest = sha1Bytes(prefijoSesion + ultimoContador);
      bitsArray = bytesABits(digest);
      hexActual = bytesAHex(digest);
      cerosActuales = cerosInicialesBytes(digest);
      fase = 'listo';
      actualizarBits3D();
      if (!esWebglActivo()) sincronizarRespaldo();
      pintarUI();
    }
  });
  btnPaso.addEventListener('click', darUnIntento);
  btnBuscar.addEventListener('click', iniciarBusquedaAutomatica);
  btnCancelar.addEventListener('click', cancelarMinado);
  btnVerificar.addEventListener('click', ejecutarVerificacion);
  btnOtroSello.addEventListener('click', nuevaSesion);
  btnOtroVerif.addEventListener('click', nuevaSesion);

  construirRespaldoPlano();
  nuevaSesion();

  return {
    redimensionar(caja, camera, calcularEncuadreLibre) {
      const esVertical = caja.anchoPx < 640 || caja.altoPx > caja.anchoPx * 1.15;
      const nuevasCols = esVertical ? 10 : 16;
      const nuevasFilas = esVertical ? 16 : 10;
      if (nuevasCols !== cols) {
        cols = nuevasCols;
        filas = nuevasFilas;
        recolocarInstancias3D();
        if (!esWebglActivo()) sincronizarRespaldo();
      }

      if (!grupoLocal || !camera) return;
      const { ancho, alto } = dimensionesMatriz();
      const enc = calcularEncuadreLibre({
        anchoPx: caja.anchoPx,
        altoPx: caja.altoPx,
        topPx: caja.topPx,
        bottomPx: caja.bottomPx,
        anchoObj: ancho,
        altoObj: alto,
        fovGrados: camera.fov,
        rellenoX: esVertical ? 0.90 : 0.86,
        rellenoY: 0.84,
      });

      camera.position.set(0, 0, enc.dist);
      camera.lookAt(0, 0, 0);
      grupoLocal.position.set(0, enc.yMundo, 0);
    },
    actualizar(dt, tAcum, reducido) {
      if (!grupoLocal) return;
      if (pulsoVerif > 0) {
        pulsoVerif = Math.min(1, pulsoVerif + dt * 3.1);
        if (pulsoVerif >= 1) pulsoVerif = 0;
      }
      if (pulsoAcierto > 0) pulsoAcierto = Math.max(0, pulsoAcierto - dt * 1.4);
      if (pulsoRecord > 0) pulsoRecord = Math.max(0, pulsoRecord - dt * 2.2);

      if (matBit) {
        matBit.uniforms.uPulsoVerif.value = pulsoVerif;
        matBit.uniforms.uPulsoAcierto.value = pulsoAcierto;
        matBit.uniforms.uPulsoRecord.value = pulsoRecord;
      }
      if (matRecord) {
        matRecord.opacity = mejorCeros > 0 ? Math.min(1, 0.72 + pulsoRecord * 0.28) : 0;
      }
      if (!reducido) {
        const amp = fase === 'minando' ? 0.08 : 0.035;
        grupoLocal.rotation.y = Math.sin(tAcum * 0.55) * amp;
        grupoLocal.rotation.x = Math.cos(tAcum * 0.42) * (amp * 0.3);
        if (anilloFondo) {
          anilloFondo.rotation.z += dt * (fase === 'minando' ? 1.5 : 0.12);
          matAnillo.opacity = fase === 'minando' ? 0.26 : 0.10;
          matAnillo.color.setHex(fase === 'minando' ? 0xf5ab3d : 0x3cc878);
        }
      } else {
        grupoLocal.rotation.set(0, 0, 0);
      }
    },
    necesitaAnimar() {
      return fase === 'minando' || pulsoVerif > 0 || pulsoAcierto > 0 || pulsoRecord > 0;
    },
    cambiarIdioma() {
      pintarUI();
      if (!esWebglActivo()) sincronizarRespaldo();
      solicitarReencuadre();
    },
    sincronizarRespaldo,
    destroy() {
      destruida = true;
      cancelarTrabajoSilencioso();
      terminarWorker();
      if (soporte3D && grupoLocal) {
        soporte3D.grupoEscena.remove(grupoLocal);
        if (geomBit) geomBit.dispose();
        if (matBit) matBit.dispose();
        if (mesh3D) mesh3D.dispose();
        if (geomMarco) geomMarco.dispose();
        if (matMarco) matMarco.dispose();
        if (geomRecord) geomRecord.dispose();
        if (matRecord) matRecord.dispose();
        if (geomAnillo) geomAnillo.dispose();
        if (matAnillo) matAnillo.dispose();
      }
    },
  };
}
