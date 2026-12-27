/**
 * Escena 4: «Es una lotería»
 * - Acuña 64 sellos Hashcash reales (en Worker o por tandas) a la dificultad elegida (6..12 bits).
 * - Dibuja en 3D las 64 barras de intentos reales frente al plano luminoso del promedio teórico 2^n.
 * - Subir 1 bit duplica el trabajo esperado; se ve la varianza real de la distribución geométrica.
 */

import { crearPrefijoSello, minarTanda } from '../nucleo/sello.js';
import { TEXTOS, plantilla, formatearNumero } from '../textos.js';

const CANTIDAD = 64;
const WORKER_URL = new URL('../trabajador.js', import.meta.url);

export function crearEscena4({ soporte3D, panelEl, respaldoEl, obtenerIdioma, esWebglActivo }) {
  let bits = 10;
  let corriendo = false;
  let intentosLista = [];
  let trabajoId = 0;
  let worker = null;
  let workerMsgHandler = null;
  let trabajoFallback = null;
  let timer = 0;
  let destruida = false;

  // --- Escena 3D: 64 columnas + línea de promedio 2^n ---
  let grupoLocal = null;
  let barrasMesh = null;
  let lineaProm = null;
  let lineaBase = null;
  let geometrias = [];
  let materiales = [];
  const anchoTotal = 16.4;
  const altoMax = 8.4;

  if (soporte3D) {
    const { THREE, grupoEscena } = soporte3D;
    grupoLocal = new THREE.Group();
    grupoEscena.add(grupoLocal);

    const bGeo = new THREE.BoxGeometry(0.18, 1, 0.24).translate(0, 0.5, 0);
    const bMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
    barrasMesh = new THREE.InstancedMesh(bGeo, bMat, CANTIDAD);
    grupoLocal.add(barrasMesh);

    const baseGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-anchoTotal * 0.52, -altoMax * 0.45, 0),
      new THREE.Vector3(anchoTotal * 0.52, -altoMax * 0.45, 0),
    ]);
    const baseMat = new THREE.LineBasicMaterial({ color: 0x627982, transparent: true, opacity: 0.78, fog: false });
    lineaBase = new THREE.Line(baseGeo, baseMat);
    grupoLocal.add(lineaBase);

    const promGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-anchoTotal * 0.52, 0, 0.2),
      new THREE.Vector3(anchoTotal * 0.52, 0, 0.2),
    ]);
    const promMat = new THREE.LineBasicMaterial({ color: 0x5be6f5, transparent: true, opacity: 0.96, fog: false });
    lineaProm = new THREE.Line(promGeo, promMat);
    grupoLocal.add(lineaProm);

    geometrias.push(bGeo, baseGeo, promGeo);
    materiales.push(bMat, baseMat, promMat);
  }

  function actualizarBarras3D() {
    if (!soporte3D || !barrasMesh) return;
    const { THREE } = soporte3D;
    const esperado = Math.pow(2, bits);
    const maxVal = Math.max(esperado * 3.2, ...intentosLista, 1);
    const yBase = -altoMax * 0.45;
    const dummy = new THREE.Object3D();
    const colVerde = new THREE.Color(0x3cc878);
    const colAmbar = new THREE.Color(0xf5ab3d);
    const colVacio = new THREE.Color(0x182428);

    const paso = anchoTotal / CANTIDAD;
    for (let i = 0; i < CANTIDAD; i++) {
      const x = -anchoTotal * 0.5 + paso * (i + 0.5);
      const val = i < intentosLista.length ? intentosLista[i] : 0;
      const h = val > 0 ? Math.max(0.14, (val / maxVal) * altoMax) : 0.08;
      dummy.position.set(x, yBase, 0);
      dummy.scale.set(1, h, 1);
      dummy.updateMatrix();
      barrasMesh.setMatrixAt(i, dummy.matrix);
      barrasMesh.setColorAt(i, val === 0 ? colVacio : val <= esperado ? colVerde : colAmbar);
    }
    barrasMesh.instanceMatrix.needsUpdate = true;
    if (barrasMesh.instanceColor) barrasMesh.instanceColor.needsUpdate = true;

    const yProm = yBase + (esperado / maxVal) * altoMax;
    lineaProm.position.y = yProm;
    soporte3D.pedirCuadro();
  }

  // --- Respaldo plano ---
  function sincronizarRespaldo() {
    respaldoEl.replaceChildren();
    const esperado = Math.pow(2, bits);
    const maxVal = Math.max(esperado * 3, ...intentosLista, 1);
    const wrap = document.createElement('div');
    wrap.className = 'respaldo-hist';
    for (let i = 0; i < CANTIDAD; i++) {
      const val = i < intentosLista.length ? intentosLista[i] : 0;
      const bar = document.createElement('span');
      bar.className = 'rbar' + (val === 0 ? '' : val <= esperado ? ' baja' : ' alta');
      bar.dataset.pct = String(Math.round((val / maxVal) * 100));
      wrap.appendChild(bar);
    }
    respaldoEl.appendChild(wrap);
  }

  // --- DOM ---
  panelEl.replaceChildren();

  const tele = document.createElement('div');
  tele.className = 'e3-telemetria';
  tele.dataset.zona = 'superior';
  tele.setAttribute('aria-live', 'polite');

  function crearMet() {
    const d = document.createElement('div');
    d.className = 'met-item';
    const l = document.createElement('span');
    l.className = 'met-lab';
    const v = document.createElement('strong');
    v.className = 'met-val';
    d.append(l, v);
    return { d, l, v };
  }
  const mTeo = crearMet();
  const mMed = crearMet();
  const mRango = crearMet();
  tele.append(mTeo.d, mMed.d, mRango.d);

  const panel = document.createElement('section');
  panel.className = 'e3-panel';
  panel.dataset.zona = 'inferior';
  panel.setAttribute('aria-labelledby', 'e4-titulo');

  const cab = document.createElement('div');
  cab.className = 'e3-cab';
  const kicker = document.createElement('span');
  kicker.className = 'kicker';
  const titulo = document.createElement('h1');
  titulo.id = 'e4-titulo';
  const frase = document.createElement('p');
  frase.className = 'e3-frase';
  cab.append(kicker, titulo, frase);

  const filaBits = document.createElement('div');
  filaBits.className = 'e3-bits-fila';
  const rango = document.createElement('input');
  rango.type = 'range';
  rango.min = '6';
  rango.max = '12';
  rango.step = '1';
  rango.value = String(bits);
  rango.setAttribute('aria-label', 'Bits');

  const presets = document.createElement('div');
  presets.className = 'e3-presets';
  const btnsBits = [];
  for (const b of [6, 8, 10, 11, 12]) {
    const bp = document.createElement('button');
    bp.type = 'button';
    bp.className = 'chip-preset';
    bp.dataset.bits = String(b);
    bp.textContent = String(b);
    bp.addEventListener('click', () => cambiarBits(b));
    presets.appendChild(bp);
    btnsBits.push(bp);
  }
  filaBits.append(rango, presets);

  const acciones = document.createElement('div');
  acciones.className = 'e3-acciones';
  const btnLanzar = document.createElement('button');
  btnLanzar.type = 'button';
  btnLanzar.className = 'btn primario';
  const btnMasUno = document.createElement('button');
  btnMasUno.type = 'button';
  btnMasUno.className = 'btn';
  const btnCancelar = document.createElement('button');
  btnCancelar.type = 'button';
  btnCancelar.className = 'btn peligro';
  btnCancelar.hidden = true;
  acciones.append(btnLanzar, btnMasUno, btnCancelar);

  const estado = document.createElement('p');
  estado.className = 'e3-estado';
  estado.setAttribute('role', 'status');

  panel.append(cab, filaBits, acciones, estado);
  panelEl.append(tele, panel);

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

  function cancelar() {
    trabajoId += 1;
    desconectarMensajesWorker();
    if (worker) {
      try { worker.postMessage({ tipo: 'cancelar' }); } catch { /* noop */ }
    }
    if (timer) {
      clearTimeout(timer);
      timer = 0;
    }
    corriendo = false;
    pintarUI();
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

  function correrLoteLocal(id, bitsLote) {
    const res = [];
    function paso() {
      if (destruida || id !== trabajoId) return;
      const t0 = performance.now();
      while (res.length < CANTIDAD && performance.now() - t0 < 20) {
        const prefijo = crearPrefijoSello({ bits: bitsLote, recurso: 'lote@ejemplo.test' });
        let desde = 0;
        while (true) {
          const r = minarTanda({ prefijo, bits: bitsLote, desde, limite: 4096 });
          desde = r.siguienteInicio;
          if (r.encontrado || desde > 250_000) {
            res.push(desde);
            break;
          }
        }
      }
      if (destruida || id !== trabajoId) return;
      intentosLista = res.slice();
      actualizarBarras3D();
      if (!esWebglActivo()) sincronizarRespaldo();
      if (res.length < CANTIDAD) {
        pintarUI();
        timer = setTimeout(paso, 0);
      } else {
        corriendo = false;
        pintarUI();
      }
    }
    paso();
  }

  function lanzarLote() {
    cancelar();
    const id = ++trabajoId;
    const bitsLote = bits;
    corriendo = true;
    intentosLista = [];
    actualizarBarras3D();
    pintarUI();

    const w = obtenerWorker();
    if (w) {
      desconectarMensajesWorker();
      let respaldoIniciado = false;
      trabajoFallback = () => {
        if (respaldoIniciado || destruida || id !== trabajoId || !corriendo) return;
        respaldoIniciado = true;
        correrLoteLocal(id, bitsLote);
      };
      workerMsgHandler = (ev) => {
        const d = ev.data || {};
        if (destruida || d.id !== id || id !== trabajoId) return;
        if (d.tipo === 'loteProgreso') {
          intentosLista = d.intentos;
          actualizarBarras3D();
          if (!esWebglActivo()) sincronizarRespaldo();
          pintarUI();
        } else if (d.tipo === 'loteHecho') {
          desconectarMensajesWorker();
          intentosLista = d.intentos;
          corriendo = false;
          actualizarBarras3D();
          if (!esWebglActivo()) sincronizarRespaldo();
          pintarUI();
        }
      };
      w.addEventListener('message', workerMsgHandler);
      w.postMessage({ tipo: 'lote', id, bits: bitsLote, cantidad: CANTIDAD, recurso: 'lote@ejemplo.test' });
    } else {
      correrLoteLocal(id, bitsLote);
    }
  }

  function cambiarBits(nuevo) {
    bits = Math.max(6, Math.min(12, Math.trunc(nuevo)));
    rango.value = String(bits);
    lanzarLote();
  }

  function pintarUI() {
    const idioma = obtenerIdioma();
    const t = TEXTOS[idioma].e4;
    const esperado = Math.pow(2, bits);

    kicker.textContent = t.kicker;
    titulo.textContent = t.titulo;
    frase.textContent = plantilla(t.frase, { bits, esperado: formatearNumero(esperado, idioma) });

    mTeo.l.textContent = `2^${bits}`;
    mTeo.v.textContent = formatearNumero(esperado, idioma);
    mMed.l.textContent = t.metricaMedia;
    mRango.l.textContent = t.metricaExtremos;

    if (intentosLista.length > 0) {
      const suma = intentosLista.reduce((a, b) => a + b, 0);
      const media = suma / intentosLista.length;
      const min = Math.min(...intentosLista);
      const max = Math.max(...intentosLista);
      mMed.v.textContent = formatearNumero(media, idioma);
      mRango.v.textContent = `${formatearNumero(min, idioma)}–${formatearNumero(max, idioma)}`;
    } else {
      mMed.v.textContent = '—';
      mRango.v.textContent = '—';
    }

    for (const bp of btnsBits) {
      bp.setAttribute('aria-pressed', Number(bp.dataset.bits) === bits ? 'true' : 'false');
    }

    btnLanzar.textContent = t.btnLanzar;
    btnLanzar.hidden = corriendo;
    btnMasUno.textContent = plantilla(t.btnMasUno, { sig: Math.min(12, bits + 1) });
    btnMasUno.hidden = corriendo || bits >= 12;
    btnCancelar.textContent = t.btnCancelar;
    btnCancelar.hidden = !corriendo;

    if (corriendo) {
      estado.className = 'e3-estado minando';
      estado.textContent = plantilla(t.estadoCorriendo, { hechos: intentosLista.length, total: CANTIDAD });
    } else if (intentosLista.length === CANTIDAD) {
      estado.className = 'e3-estado ok';
      estado.textContent = t.estadoHecho;
    } else {
      estado.className = 'e3-estado';
      estado.textContent = t.estadoListo;
    }
  }

  rango.addEventListener('input', () => cambiarBits(Number(rango.value)));
  btnLanzar.addEventListener('click', lanzarLote);
  btnMasUno.addEventListener('click', () => cambiarBits(bits + 1));
  btnCancelar.addEventListener('click', cancelar);

  lanzarLote();

  return {
    redimensionar(caja, camera, calcularEncuadreLibre) {
      if (!grupoLocal || !camera) return;
      const enc = calcularEncuadreLibre({
        anchoPx: caja.anchoPx,
        altoPx: caja.altoPx,
        topPx: caja.topPx,
        bottomPx: caja.bottomPx,
        anchoObj: anchoTotal + 1.2,
        altoObj: altoMax + 1.2,
        fovGrados: camera.fov,
      });
      camera.position.set(0, 0, enc.dist);
      camera.lookAt(0, 0, 0);
      grupoLocal.position.set(0, enc.yMundo, 0);
    },
    actualizar(_dt, tAcum, reducido) {
      if (!grupoLocal) return;
      grupoLocal.rotation.y = reducido ? 0 : Math.sin(tAcum * 0.3) * 0.06;
    },
    necesitaAnimar() {
      return corriendo;
    },
    cambiarIdioma() {
      pintarUI();
      if (!esWebglActivo()) sincronizarRespaldo();
    },
    sincronizarRespaldo,
    destroy() {
      destruida = true;
      cancelar();
      terminarWorker();
      if (soporte3D && grupoLocal) {
        soporte3D.grupoEscena.remove(grupoLocal);
        for (const g of geometrias) g.dispose();
        for (const m of materiales) m.dispose();
        if (barrasMesh) barrasMesh.dispose();
      }
    },
  };
}
