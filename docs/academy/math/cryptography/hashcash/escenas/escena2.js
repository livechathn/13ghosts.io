/**
 * Escena 2: «Tres herramientas» (Hash · Cifrar · Firmar)
 * - Tres puertas 3D rotuladas (Hash / Cifrar / Firmar) cuyos glifos 0/1 son los BITS REALES
 *   de cada operación (SHA-1, WebCrypto AES-GCM y WebCrypto ECDSA P-256).
 * - Salida abreviada visible también en celular (sin dejar «CIFRAR:» vacío).
 */

import { sha1Bytes, bytesAHex, bytesABits } from '../nucleo/sha1.js';
import { sha256Bytes } from '../nucleo/sha256.js';
import { TEXTOS, plantilla } from '../textos.js';

const PUERTAS = [
  { id: 'hash', color: 0x3cc878, colorCss: '#7ff0b1', x: -5.8 },
  { id: 'cifrar', color: 0x5be6f5, colorCss: '#8ef0ff', x: 0 },
  { id: 'firmar', color: 0xf5ab3d, colorCss: '#ffd080', x: 5.8 },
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
  let firmaFallida = false;
  let destruida = false;

  const hashBytes = sha1Bytes(mensaje);
  const bitsPorPuerta = {
    hash: bytesABits(hashBytes),
    cifrar: bytesABits(sha256Bytes('pendiente-aes:' + mensaje)),
    firmar: bytesABits(sha256Bytes('pendiente-ecdsa:' + mensaje)),
  };

  const salidas = {
    hash: bytesAHex(hashBytes).slice(0, 16) + '…',
    cifrar: '…',
    descifrado: mensaje,
    firmar: '…',
  };

  // --- Escena 3D: 3 puertas rotuladas + bits reales de cada resultado ---
  let grupoLocal = null;
  const marcos = {};
  const rotulos = {};
  const geometrias = [];
  const materiales = [];
  let particulasMesh = null;
  let attrPartBit = null;
  let particulasSeeds = null;
  const nPorPuerta = 36;
  const nPart = nPorPuerta * 3;

  function sincronizarBitsParticulas() {
    if (!attrPartBit) return;
    for (let pIdx = 0; pIdx < 3; pIdx++) {
      const id = PUERTAS[pIdx].id;
      const arr = bitsPorPuerta[id];
      for (let k = 0; k < nPorPuerta; k++) {
        attrPartBit.array[pIdx * nPorPuerta + k] = arr[k % arr.length] ? 1 : 0;
      }
    }
    attrPartBit.needsUpdate = true;
    if (soporte3D) soporte3D.pedirCuadro();
  }

  function actualizarRotulosIdioma() {
    if (!soporte3D) return;
    const t = TEXTOS[obtenerIdioma()].e2;
    for (const p of PUERTAS) {
      if (rotulos[p.id]) {
        rotulos[p.id].ponerTexto(t.puertas[p.id].toUpperCase(), '', p.colorCss);
      }
    }
  }

  if (soporte3D) {
    const { THREE, grupoEscena, atlas } = soporte3D;
    grupoLocal = new THREE.Group();
    grupoEscena.add(grupoLocal);

    for (const p of PUERTAS) {
      const g = new THREE.Group();
      g.position.set(p.x, 0, 0);

      const marcoGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(4.0, 5.4, 0.6));
      const marcoMat = new THREE.LineBasicMaterial({ color: p.color, transparent: true, opacity: 0.88, fog: false });
      g.add(new THREE.LineSegments(marcoGeo, marcoMat));

      const panelGeo = new THREE.PlaneGeometry(3.75, 5.15);
      const panelMat = new THREE.MeshBasicMaterial({
        color: p.color,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        fog: false,
      });
      g.add(new THREE.Mesh(panelGeo, panelMat));

      const rot = soporte3D.crearRotulo({
        anchoPx: 320,
        altoPx: 88,
        anchoMundo: 3.6,
        altoMundo: 0.98,
        tamPx: 54,
        color: p.colorCss,
      });
      rot.mesh.position.set(0, 3.4, 0.2);
      g.add(rot.mesh);
      rotulos[p.id] = rot;

      geometrias.push(marcoGeo, panelGeo);
      materiales.push(marcoMat, panelMat);
      marcos[p.id] = { g, marcoMat, panelMat, baseX: p.x };
      grupoLocal.add(g);
    }

    const pGeo = new THREE.PlaneGeometry(0.46, 0.56);
    attrPartBit = new THREE.InstancedBufferAttribute(new Float32Array(nPart), 1);
    particulasSeeds = new Float32Array(nPart * 3);
    for (let pIdx = 0; pIdx < 3; pIdx++) {
      for (let k = 0; k < nPorPuerta; k++) {
        const i = pIdx * nPorPuerta + k;
        const col = k % 6;
        const fila = Math.floor(k / 6);
        particulasSeeds[i * 3] = pIdx;
        particulasSeeds[i * 3 + 1] = fila / 6;
        particulasSeeds[i * 3 + 2] = (col - 2.5) * 0.56;
      }
    }
    pGeo.setAttribute('aBit', attrPartBit);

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
          gl_FragColor = vec4(0.84, 0.96, 0.92, a * 0.88);
        }
      `,
    });
    particulasMesh = new THREE.InstancedMesh(pGeo, pMat, nPart);
    geometrias.push(pGeo);
    materiales.push(pMat);
    grupoLocal.add(particulasMesh);

    actualizarRotulosIdioma();
    sincronizarBitsParticulas();
  }

  async function prepararWebCrypto() {
    const subtle = globalThis.crypto && globalThis.crypto.subtle;
    if (!subtle) {
      if (destruida) return;
      salidas.cifrar = 'AES-GCM (HTTPS)';
      salidas.firmar = 'ECDSA (HTTPS)';
      pintarUI();
      if (!esWebglActivo()) sincronizarRespaldo();
      return;
    }
    try {
      const enc = new TextEncoder().encode(mensaje);
      const claveAes = await subtle.generateKey({ name: 'AES-GCM', length: 128 }, false, ['encrypt', 'decrypt']);
      if (destruida) return;
      const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
      const cifBuf = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv }, claveAes, enc));
      if (destruida) return;
      const decBuf = await subtle.decrypt({ name: 'AES-GCM', iv }, claveAes, cifBuf);
      if (destruida) return;
      bitsPorPuerta.cifrar = bytesABits(cifBuf);
      salidas.cifrar = bytesAHex(cifBuf).slice(0, 16) + '…';
      salidas.descifrado = new TextDecoder().decode(decBuf);

      const par = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']);
      if (destruida) return;
      const sigBuf = new Uint8Array(await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, par.privateKey, enc));
      if (destruida) return;
      const firmaOk = await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, par.publicKey, sigBuf, enc);
      if (destruida) return;

      if (firmaOk) {
        bitsPorPuerta.firmar = bytesABits(sigBuf);
        salidas.firmar = bytesAHex(sigBuf).slice(0, 16) + '…';
        webcryptoReal = true;
        firmaFallida = false;
      } else {
        salidas.firmar = 'ECDSA (inválida)';
        webcryptoReal = false;
        firmaFallida = true;
      }
      sincronizarBitsParticulas();
      pintarUI();
      if (!esWebglActivo()) sincronizarRespaldo();
    } catch {
      if (destruida) return;
      salidas.cifrar = 'AES-GCM (local)';
      salidas.firmar = 'ECDSA (local)';
      webcryptoReal = false;
      pintarUI();
      if (!esWebglActivo()) sincronizarRespaldo();
    }
  }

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
  mSalida.className = 'met-dato';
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
    if (puertaActiva === 'hash') mSalida.textContent = `SHA-1 ${salidas.hash}`;
    else if (puertaActiva === 'cifrar') mSalida.textContent = `AES ${salidas.cifrar}`;
    else mSalida.textContent = `ECDSA ${salidas.firmar}`;

    for (const p of PUERTAS) {
      const b = botones[p.id];
      b.textContent = t.puertas[p.id];
      b.className = 'btn' + (elegida === p.id ? (p.id === q.correcta ? ' primario' : ' peligro') : '');
    }

    feedback.className = 'e3-estado';
    if (!elegida) {
      if (firmaFallida) {
        feedback.classList.add('mal');
        feedback.textContent = t.avisoFirmaFallida;
      } else {
        feedback.textContent = webcryptoReal ? t.avisoWebCrypto : t.avisoInicial;
      }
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
          m.g.position.set((i - 1) * 4.2, 0, 0);
          m.g.scale.setScalar(0.88);
        } else {
          m.g.position.set(p.x, 0, 0);
          m.g.scale.setScalar(1);
        }
      });
      const anchoObj = vertical ? 13.0 : 16.4;
      const altoObj = vertical ? 7.6 : 8.0;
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
        m.marcoMat.opacity = activa ? 1.0 : 0.58;
        m.panelMat.opacity = activa ? 0.22 + pulsoPuerta * 0.2 : 0.08;
        if (!reducido) {
          m.g.rotation.y = Math.sin(tAcum * 0.55 + p.x) * 0.08;
        }
      }
      if (particulasMesh && soporte3D) {
        const dummy = new soporte3D.THREE.Object3D();
        for (let i = 0; i < nPart; i++) {
          const pIdx = particulasSeeds[i * 3];
          const p = PUERTAS[pIdx];
          const gP = marcos[p.id].g;
          const esc = gP.scale.x;
          const fase = (particulasSeeds[i * 3 + 1] + (reducido ? 0 : tAcum * 0.14)) % 1;
          const offX = particulasSeeds[i * 3 + 2] * esc;
          const y = (0.5 - fase) * 4.6 * esc;
          dummy.position.set(gP.position.x + offX, y, 0.36);
          dummy.scale.setScalar((p.id === puertaActiva ? 0.95 : 0.72) * esc);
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
      actualizarRotulosIdioma();
      pintarUI();
      if (!esWebglActivo()) sincronizarRespaldo();
    },
    sincronizarRespaldo,
    destroy() {
      destruida = true;
      if (soporte3D && grupoLocal) {
        soporte3D.grupoEscena.remove(grupoLocal);
        for (const g of geometrias) g.dispose();
        for (const m of materiales) m.dispose();
        for (const r of Object.values(rotulos)) r.dispose();
        if (particulasMesh) particulasMesh.dispose();
      }
    },
  };
}
