/**
 * Escena 2: «Tres herramientas» (Hash · Cifrar · Firmar)
 * - Tres puertas 3D con flujos de bits reales (SHA-1, WebCrypto AES-GCM y WebCrypto ECDSA P-256).
 * - La persona responde tres preguntas cortas (una a la vez): cuál se revierte,
 *   cuál esconde el texto y cuál dice quién lo envió sin ocultarlo.
 */

import { sha1Hex, bytesAHex } from '../nucleo/sha1.js';
import { TEXTOS, plantilla } from '../textos.js';

const PUERTAS = [
  { id: 'hash', color: 0x3cc878, x: -6.2 },
  { id: 'cifrar', color: 0x5be6f5, x: 0 },
  { id: 'firmar', color: 0xf5ab3d, x: 6.2 },
];

const PREGUNTAS = [
  { id: 'revertir', correcta: 'cifrar' },
  { id: 'esconder', correcta: 'cifrar' },
  { id: 'quien', correcta: 'firmar' },
];

export function crearEscena2({ soporte3D, panelEl, respaldoEl, obtenerIdioma, esWebglActivo }) {
  const mensaje = obtenerIdioma() === 'en' ? 'Pay 10 to Ana' : 'Pago 10 a Ana';
  let preguntaIdx = 0;
  let elegida = null;
  let acertadas = 0;
  let puertaActiva = 'hash';
  let pulsoPuerta = 0;
  let webcryptoReal = false;

  const salidas = {
    hash: sha1Hex(mensaje).slice(0, 28) + '…',
    cifrar: '…',
    descifrado: mensaje,
    firmar: '…',
    firmaValida: true,
  };

  // Cálculo real con WebCrypto (AES-GCM 128 + ECDSA P-256) cuando crypto.subtle existe
  async function prepararWebCrypto() {
    const subtle = globalThis.crypto && globalThis.crypto.subtle;
    if (!subtle) {
      salidas.cifrar = '(WebCrypto requiere HTTPS/localhost)';
      salidas.firmar = '(WebCrypto requiere HTTPS/localhost)';
      pintarUI();
      return;
    }
    try {
      const enc = new TextEncoder().encode(mensaje);
      const claveAes = await subtle.generateKey({ name: 'AES-GCM', length: 128 }, false, ['encrypt', 'decrypt']);
      const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
      const cifBuf = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv }, claveAes, enc));
      const decBuf = await subtle.decrypt({ name: 'AES-GCM', iv }, claveAes, cifBuf);
      salidas.cifrar = bytesAHex(cifBuf).slice(0, 28) + '…';
      salidas.descifrado = new TextDecoder().decode(decBuf);

      const par = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']);
      const sigBuf = new Uint8Array(await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, par.privateKey, enc));
      salidas.firmaValida = await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, par.publicKey, sigBuf, enc);
      salidas.firmar = bytesAHex(sigBuf).slice(0, 28) + '…';
      webcryptoReal = true;
      pintarUI();
      if (!esWebglActivo()) sincronizarRespaldo();
    } catch {
      salidas.cifrar = '(WebCrypto no disponible en este contexto)';
      salidas.firmar = '(WebCrypto no disponible en este contexto)';
      pintarUI();
    }
  }

  // --- Escena 3D: 3 puertas luminosas con lluvia de bits atravesándolas ---
  let grupoLocal = null;
  const marcos = {};
  const geometrias = [];
  const materiales = [];
  let particulasMesh = null;
  let particulasSeeds = null;
  const nPart = 96;

  if (soporte3D) {
    const { THREE, grupoEscena, atlas } = soporte3D;
    grupoLocal = new THREE.Group();
    grupoEscena.add(grupoLocal);

    for (const p of PUERTAS) {
      const g = new THREE.Group();
      g.position.set(p.x, 0, 0);

      const marcoGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(4.2, 6.2, 0.7));
      const marcoMat = new THREE.LineBasicMaterial({ color: p.color, transparent: true, opacity: 0.7 });
      const marco = new THREE.LineSegments(marcoGeo, marcoMat);
      g.add(marco);

      const panelGeo = new THREE.PlaneGeometry(3.9, 5.9);
      const panelMat = new THREE.MeshBasicMaterial({
        color: p.color,
        transparent: true,
        opacity: 0.08,
        side: THREE.DoubleSide,
      });
      const hoja = new THREE.Mesh(panelGeo, panelMat);
      g.add(hoja);

      geometrias.push(marcoGeo, panelGeo);
      materiales.push(marcoMat, panelMat);
      marcos[p.id] = { g, marcoMat, panelMat, baseX: p.x };
      grupoLocal.add(g);
    }

    const pGeo = new THREE.PlaneGeometry(0.46, 0.58);
    const pBits = new Float32Array(nPart);
    particulasSeeds = new Float32Array(nPart * 3);
    for (let i = 0; i < nPart; i++) {
      pBits[i] = i % 2;
      particulasSeeds[i * 3] = i % 3; // puerta 0, 1 o 2
      particulasSeeds[i * 3 + 1] = ((i * 37) % 100) / 100; // fase
      particulasSeeds[i * 3 + 2] = (((i * 19) % 100) / 100 - 0.5) * 3.0; // offset X local
    }
    pGeo.setAttribute('aBit', new THREE.InstancedBufferAttribute(pBits, 1));
    const pMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uAtlas: { value: atlas } },
      vertexShader: `
        attribute float aBit;
        varying vec2 vUv;
        void main() {
          vUv = vec2(uv.x * 0.5 + aBit * 0.5, uv.y);
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uAtlas;
        varying vec2 vUv;
        void main() {
          float a = texture2D(uAtlas, vUv).a;
          if (a < 0.08) discard;
          gl_FragColor = vec4(0.75, 0.94, 0.88, a * 0.72);
        }
      `,
    });
    particulasMesh = new THREE.InstancedMesh(pGeo, pMat, nPart);
    geometrias.push(pGeo);
    materiales.push(pMat);
    grupoLocal.add(particulasMesh);
  }

  // --- Respaldo plano ---
  function sincronizarRespaldo() {
    respaldoEl.replaceChildren();
    const t = TEXTOS[obtenerIdioma()].e2;
    const wrap = document.createElement('div');
    wrap.className = 'respaldo-puertas';
    for (const p of PUERTAS) {
      const item = document.createElement('div');
      item.className = 'rpuerta' + (p.id === puertaActiva ? ' activa' : '');
      const h = document.createElement('strong');
      h.textContent = t.puertas[p.id];
      const c = document.createElement('code');
      c.textContent = salidas[p.id];
      item.append(h, c);
      wrap.appendChild(item);
    }
    respaldoEl.appendChild(wrap);
  }

  // --- DOM ---
  panelEl.replaceChildren();

  const tele = document.createElement('div');
  tele.className = 'e3-telemetria';
  tele.dataset.zona = 'superior';
  const mMsg = document.createElement('span');
  mMsg.className = 'met-lab';
  const mSalida = document.createElement('code');
  mSalida.className = 'met-hex';
  tele.append(mMsg, mSalida);

  const panel = document.createElement('section');
  panel.className = 'e3-panel';
  panel.dataset.zona = 'inferior';
  panel.setAttribute('aria-labelledby', 'e2-titulo');

  const cab = document.createElement('div');
  cab.className = 'e3-cab';
  const kicker = document.createElement('span');
  kicker.className = 'kicker';
  const titulo = document.createElement('h1');
  titulo.id = 'e2-titulo';
  const preguntaEl = document.createElement('p');
  preguntaEl.className = 'e3-frase';
  cab.append(kicker, titulo, preguntaEl);

  const botonesWrap = document.createElement('div');
  botonesWrap.className = 'e2-opciones';
  const botones = {};
  for (const p of PUERTAS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn';
    b.addEventListener('click', () => responder(p.id));
    botones[p.id] = b;
    botonesWrap.appendChild(b);
  }

  const feedback = document.createElement('p');
  feedback.className = 'e3-estado';
  feedback.setAttribute('role', 'status');

  const acciones = document.createElement('div');
  acciones.className = 'e3-acciones';
  const btnSig = document.createElement('button');
  btnSig.type = 'button';
  btnSig.className = 'btn primario';
  btnSig.hidden = true;
  btnSig.addEventListener('click', () => {
    if (preguntaIdx < PREGUNTAS.length - 1) {
      preguntaIdx += 1;
      elegida = null;
      pintarUI();
      if (soporte3D) requestAnimationFrame(() => soporte3D.reencuadrar());
    } else {
      preguntaIdx = 0;
      elegida = null;
      acertadas = 0;
      pintarUI();
    }
  });
  acciones.appendChild(btnSig);

  panel.append(cab, botonesWrap, feedback, acciones);
  panelEl.append(tele, panel);

  function responder(idPuerta) {
    puertaActiva = idPuerta;
    pulsoPuerta = 1;
    const q = PREGUNTAS[preguntaIdx];
    const eraNueva = elegida === null;
    elegida = idPuerta;
    if (eraNueva && idPuerta === q.correcta) acertadas += 1;
    pintarUI();
    if (!esWebglActivo()) sincronizarRespaldo();
    if (soporte3D) {
      soporte3D.pedirCuadro();
      requestAnimationFrame(() => soporte3D.reencuadrar());
    }
  }

  function pintarUI() {
    const t = TEXTOS[obtenerIdioma()].e2;
    const q = PREGUNTAS[preguntaIdx];
    kicker.textContent = `${t.kicker} · ${preguntaIdx + 1}/${PREGUNTAS.length}`;
    titulo.textContent = t.titulo;
    preguntaEl.textContent = t.preguntas[q.id];

    mMsg.textContent = `${t.puertas[puertaActiva]}:`;
    if (puertaActiva === 'hash') mSalida.textContent = `SHA-1 → ${salidas.hash}`;
    else if (puertaActiva === 'cifrar') mSalida.textContent = `AES-GCM → ${salidas.cifrar}`;
    else mSalida.textContent = `ECDSA → ${salidas.firmar}`;

    for (const p of PUERTAS) {
      const b = botones[p.id];
      b.textContent = t.puertas[p.id];
      b.className = 'btn' + (elegida === p.id ? (p.id === q.correcta ? ' primario' : ' peligro') : '');
    }

    feedback.className = 'e3-estado';
    if (!elegida) {
      feedback.textContent = webcryptoReal ? t.avisoWebCrypto : t.avisoInicial;
      btnSig.hidden = true;
    } else {
      const bien = elegida === q.correcta;
      feedback.classList.add(bien ? 'ok' : 'mal');
      feedback.textContent = `${bien ? t.bien : t.mal} ${t.explicaciones[q.id]}`;
      btnSig.hidden = false;
      btnSig.textContent = preguntaIdx < PREGUNTAS.length - 1 ? t.siguientePregunta : plantilla(t.reiniciar, { ok: acertadas });
    }
  }

  prepararWebCrypto();
  pintarUI();
  if (!esWebglActivo()) sincronizarRespaldo();

  return {
    redimensionar(caja, camera, calcularEncuadreLibre) {
      if (!grupoLocal || !camera) return;
      const vertical = caja.anchoPx < 640;
      PUERTAS.forEach((p, i) => {
        const m = marcos[p.id];
        if (!m) return;
        if (vertical) {
          m.g.position.set((i - 1) * 4.5, 0, 0);
          m.g.scale.setScalar(0.84);
        } else {
          m.g.position.set(p.x, 0, 0);
          m.g.scale.setScalar(1);
        }
      });
      const anchoObj = vertical ? 13.8 : 17.6;
      const altoObj = vertical ? 6.4 : 7.2;
      const enc = calcularEncuadreLibre({
        anchoPx: caja.anchoPx,
        altoPx: caja.altoPx,
        topPx: caja.topPx,
        bottomPx: caja.bottomPx,
        anchoObj,
        altoObj,
        fovGrados: camera.fov,
      });
      camera.position.set(0, 0, enc.dist);
      camera.lookAt(0, 0, 0);
      grupoLocal.position.set(0, enc.yMundo, 0);
    },
    actualizar(dt, tAcum, reducido) {
      if (!grupoLocal) return;
      if (pulsoPuerta > 0) pulsoPuerta = Math.max(0, pulsoPuerta - dt * 2.2);
      for (const p of PUERTAS) {
        const m = marcos[p.id];
        const activa = p.id === puertaActiva;
        m.marcoMat.opacity = activa ? 1.0 : 0.42;
        m.panelMat.opacity = activa ? 0.16 + pulsoPuerta * 0.2 : 0.04;
        if (!reducido) {
          m.g.rotation.y = Math.sin(tAcum * 0.6 + p.x) * 0.1;
        }
      }
      if (particulasMesh && soporte3D) {
        const dummy = new soporte3D.THREE.Object3D();
        for (let i = 0; i < nPart; i++) {
          const pIdx = particulasSeeds[i * 3];
          const p = PUERTAS[pIdx];
          const base = marcos[p.id].g.position.x;
          const fase = (particulasSeeds[i * 3 + 1] + (reducido ? 0 : tAcum * 0.25)) % 1;
          const offX = particulasSeeds[i * 3 + 2] * 0.9;
          const y = (0.5 - fase) * 5.6;
          const z = Math.sin(fase * Math.PI) * 1.4;
          dummy.position.set(base + offX, y, z);
          dummy.scale.setScalar(p.id === puertaActiva ? 1.05 : 0.68);
          dummy.updateMatrix();
          particulasMesh.setMatrixAt(i, dummy.matrix);
        }
        particulasMesh.instanceMatrix.needsUpdate = true;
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
        for (const g of geometrias) g.dispose();
        for (const m of materiales) m.dispose();
        if (particulasMesh) particulasMesh.dispose();
      }
    },
  };
}
