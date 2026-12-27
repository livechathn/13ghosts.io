/**
 * Escena 1: «La huella»
 * - Esfera 3D de 160 bits reales (SHA-1) en distribución Fibonacci con glifos 0 y 1.
 * - Al cambiar una letra, calcula la distancia de Hamming real (bitsDiferentes) y
 *   resalta los bits que cambiaron (efecto avalancha).
 * - Frase central: «No se puede volver atrás.»
 */

import { sha1Bytes, bytesAHex, bytesABits, bitsDiferentes } from '../nucleo/sha1.js';
import { TEXTOS, plantilla } from '../textos.js';

const TOTAL_BITS = 160;
const RADIO = 5.4;

export function crearEscena1({ soporte3D, panelEl, respaldoEl, obtenerIdioma, esWebglActivo }) {
  let textoActual = obtenerIdioma() === 'en' ? 'hello' : 'hola';
  let textoPrevio = null;
  let digestActual = sha1Bytes(textoActual);
  let bitsActuales = bytesABits(digestActual);
  let mascaraCambio = new Uint8Array(TOTAL_BITS);
  let cambiados = 0;
  let pulsoAvalancha = 0;

  // --- Escena 3D: esfera Fibonacci de 160 glifos ---
  let grupoLocal = null;
  let meshBits = null;
  let aro = null;
  let geomBit = null;
  let matBit = null;
  let geomAro = null;
  let matAro = null;
  let attrBit = null;
  let attrCambio = null;
  const direcciones = new Float32Array(TOTAL_BITS * 3);

  const phi = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < TOTAL_BITS; i++) {
    const y = 1 - (i / (TOTAL_BITS - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const th = phi * i;
    direcciones[i * 3] = Math.cos(th) * r;
    direcciones[i * 3 + 1] = y;
    direcciones[i * 3 + 2] = Math.sin(th) * r;
  }

  if (soporte3D) {
    const { THREE, grupoEscena, atlas } = soporte3D;
    grupoLocal = new THREE.Group();
    grupoEscena.add(grupoLocal);

    geomBit = new THREE.PlaneGeometry(0.76, 0.92);
    attrBit = new THREE.InstancedBufferAttribute(new Float32Array(TOTAL_BITS), 1);
    attrCambio = new THREE.InstancedBufferAttribute(new Float32Array(TOTAL_BITS), 1);
    geomBit.setAttribute('aBit', attrBit);
    geomBit.setAttribute('aCambio', attrCambio);

    matBit = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uAtlas: { value: atlas },
        uPulso: { value: 0 },
      },
      vertexShader: `
        attribute float aBit;
        attribute float aCambio;
        uniform float uPulso;
        varying vec2 vUv;
        varying float vCambio;
        varying float vFrente;
        void main() {
          vUv = vec2(uv.x * 0.5 + aBit * 0.5, uv.y);
          vCambio = aCambio;
          vec3 p = position;
          float esc = 1.0 + aCambio * uPulso * 0.35;
          vec4 mv = modelViewMatrix * instanceMatrix * vec4(p * esc, 1.0);
          vFrente = clamp((mv.z + 24.0) / 14.0, 0.28, 1.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform sampler2D uAtlas;
        uniform float uPulso;
        varying vec2 vUv;
        varying float vCambio;
        varying float vFrente;
        void main() {
          float a = texture2D(uAtlas, vUv).a;
          if (a < 0.08) discard;
          vec3 colBase = vec3(0.24, 0.84, 0.52);
          vec3 colCambio = vec3(0.98, 0.68, 0.25);
          vec3 col = mix(colBase, colCambio, vCambio * (0.65 + uPulso * 0.35));
          gl_FragColor = vec4(col, a * mix(0.45, 0.98, vFrente));
        }
      `,
    });

    meshBits = new THREE.InstancedMesh(geomBit, matBit, TOTAL_BITS);
    grupoLocal.add(meshBits);

    geomAro = new THREE.RingGeometry(RADIO * 1.18, RADIO * 1.205, 72);
    matAro = new THREE.MeshBasicMaterial({
      color: 0x3cc878,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
    });
    aro = new THREE.Mesh(geomAro, matAro);
    grupoLocal.add(aro);
  }

  function actualizarGeometriaEsfera() {
    if (!soporte3D || !meshBits) return;
    const dummy = new soporte3D.THREE.Object3D();
    for (let i = 0; i < TOTAL_BITS; i++) {
      const dx = direcciones[i * 3];
      const dy = direcciones[i * 3 + 1];
      const dz = direcciones[i * 3 + 2];
      const empuje = mascaraCambio[i] ? pulsoAvalancha * 0.85 : 0;
      const r = RADIO + empuje;
      dummy.position.set(dx * r, dy * r, dz * r);
      dummy.lookAt(dx * (r + 5), dy * (r + 5), dz * (r + 5));
      dummy.updateMatrix();
      meshBits.setMatrixAt(i, dummy.matrix);
      attrBit.array[i] = bitsActuales[i];
      attrCambio.array[i] = mascaraCambio[i];
    }
    meshBits.instanceMatrix.needsUpdate = true;
    attrBit.needsUpdate = true;
    attrCambio.needsUpdate = true;
  }

  // --- Respaldo plano ---
  let celdasRespaldo = [];
  let notaRespaldo = null;

  function construirRespaldo() {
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
      grid.appendChild(sp);
      celdasRespaldo.push(sp);
    }
    wrap.append(notaRespaldo, grid);
    respaldoEl.appendChild(wrap);
  }

  function sincronizarRespaldo() {
    if (!celdasRespaldo.length) construirRespaldo();
    const t = TEXTOS[obtenerIdioma()].e1;
    if (notaRespaldo) notaRespaldo.textContent = t.respaldoNota;
    for (let i = 0; i < TOTAL_BITS; i++) {
      const sp = celdasRespaldo[i];
      sp.textContent = bitsActuales[i] ? '1' : '0';
      sp.className = mascaraCambio[i] ? 'rbit obj' : 'rbit cero';
    }
  }

  // --- DOM ---
  panelEl.replaceChildren();

  const tele = document.createElement('div');
  tele.className = 'e3-telemetria';
  tele.dataset.zona = 'superior';
  tele.setAttribute('aria-live', 'polite');

  const mDiff = document.createElement('div');
  mDiff.className = 'met-item';
  const mDiffLab = document.createElement('span');
  mDiffLab.className = 'met-lab';
  const mDiffVal = document.createElement('strong');
  mDiffVal.className = 'met-val';
  mDiff.append(mDiffLab, mDiffVal);

  const hexCode = document.createElement('code');
  hexCode.className = 'met-hex solo-escritorio';
  tele.append(mDiff, hexCode);

  const panel = document.createElement('section');
  panel.className = 'e3-panel';
  panel.dataset.zona = 'inferior';
  panel.setAttribute('aria-labelledby', 'e1-titulo');

  const cab = document.createElement('div');
  cab.className = 'e3-cab';
  const kicker = document.createElement('span');
  kicker.className = 'kicker';
  const titulo = document.createElement('h1');
  titulo.id = 'e1-titulo';
  const frase = document.createElement('p');
  frase.className = 'e3-frase';
  cab.append(kicker, titulo, frase);

  const fila = document.createElement('div');
  fila.className = 'e1-fila';
  const inpLabel = document.createElement('label');
  inpLabel.htmlFor = 'e1-input';
  inpLabel.className = 'sr-only';
  const input = document.createElement('input');
  input.id = 'e1-input';
  input.type = 'text';
  input.className = 'e1-input';
  input.value = textoActual;
  input.maxLength = 64;
  input.spellcheck = false;
  input.autocomplete = 'off';

  const btnMutar = document.createElement('button');
  btnMutar.type = 'button';
  btnMutar.className = 'btn primario';
  fila.append(inpLabel, input, btnMutar);

  const cierre = document.createElement('p');
  cierre.className = 'e3-estado ok';

  panel.append(cab, fila, cierre);
  panelEl.append(tele, panel);

  function recalcular(nuevoTexto) {
    const prevDigest = digestActual;
    const prevBits = bitsActuales;
    textoPrevio = textoActual;
    textoActual = nuevoTexto;
    digestActual = sha1Bytes(textoActual);
    bitsActuales = bytesABits(digestActual);

    if (textoPrevio !== null && textoPrevio !== textoActual) {
      cambiados = bitsDiferentes(prevDigest, digestActual);
      for (let i = 0; i < TOTAL_BITS; i++) {
        mascaraCambio[i] = bitsActuales[i] !== prevBits[i] ? 1 : 0;
      }
      pulsoAvalancha = 1;
    } else {
      cambiados = 0;
      mascaraCambio.fill(0);
    }

    actualizarGeometriaEsfera();
    if (soporte3D) soporte3D.pedirCuadro();
    if (!esWebglActivo()) sincronizarRespaldo();
    pintarUI();
  }

  function mutarUnaLetra() {
    if (!textoActual.length) {
      input.value = 'a';
      recalcular('a');
      return;
    }
    const ultimo = textoActual.charCodeAt(textoActual.length - 1);
    const sig = ultimo >= 97 && ultimo < 122 ? ultimo + 1 : ultimo === 122 ? 97 : 97;
    const nuevo = textoActual.slice(0, -1) + String.fromCharCode(sig);
    input.value = nuevo;
    recalcular(nuevo);
  }

  function pintarUI() {
    const t = TEXTOS[obtenerIdioma()].e1;
    kicker.textContent = t.kicker;
    titulo.textContent = t.titulo;
    frase.textContent = t.frase;
    inpLabel.textContent = t.inputLabel;
    input.placeholder = t.placeholder;
    btnMutar.textContent = t.btnMutar;
    hexCode.textContent = bytesAHex(digestActual);
    mDiffLab.textContent = t.metricaCambio;
    if (cambiados > 0) {
      const pct = Math.round((cambiados / TOTAL_BITS) * 100);
      mDiffVal.textContent = `${cambiados}/160 (${pct}%)`;
      cierre.textContent = plantilla(t.cierreAvalancha, { cambiados, pct });
    } else {
      mDiffVal.textContent = '160 bits';
      cierre.textContent = t.cierreBase;
    }
  }

  input.addEventListener('input', () => recalcular(input.value));
  btnMutar.addEventListener('click', mutarUnaLetra);

  construirRespaldo();
  actualizarGeometriaEsfera();
  if (!esWebglActivo()) sincronizarRespaldo();
  pintarUI();

  return {
    redimensionar(caja, camera, calcularEncuadreLibre) {
      if (!grupoLocal || !camera) return;
      const enc = calcularEncuadreLibre({
        anchoPx: caja.anchoPx,
        altoPx: caja.altoPx,
        topPx: caja.topPx,
        bottomPx: caja.bottomPx,
        anchoObj: RADIO * 2.55,
        altoObj: RADIO * 2.55,
        fovGrados: camera.fov,
        rellenoX: 0.86,
        rellenoY: 0.86,
      });
      camera.position.set(0, 0, enc.dist);
      camera.lookAt(0, 0, 0);
      grupoLocal.position.set(0, enc.yMundo, 0);
    },
    actualizar(dt, tAcum, reducido) {
      if (!grupoLocal) return;
      if (pulsoAvalancha > 0) {
        pulsoAvalancha = Math.max(0, pulsoAvalancha - dt * 1.3);
        actualizarGeometriaEsfera();
      }
      if (matBit) matBit.uniforms.uPulso.value = pulsoAvalancha;
      if (!reducido) {
        grupoLocal.rotation.y = tAcum * 0.22;
        grupoLocal.rotation.x = Math.sin(tAcum * 0.18) * 0.16;
        if (aro) aro.rotation.z = -tAcum * 0.15;
      } else {
        grupoLocal.rotation.set(0.12, 0.3, 0);
      }
    },
    necesitaAnimar() {
      return true;
    },
    cambiarIdioma() {
      pintarUI();
      if (!esWebglActivo()) sincronizarRespaldo();
    },
    sincronizarRespaldo,
    destroy() {
      if (soporte3D && grupoLocal) {
        soporte3D.grupoEscena.remove(grupoLocal);
        if (geomBit) geomBit.dispose();
        if (matBit) matBit.dispose();
        if (meshBits) meshBits.dispose();
        if (geomAro) geomAro.dispose();
        if (matAro) matAro.dispose();
      }
    },
  };
}
