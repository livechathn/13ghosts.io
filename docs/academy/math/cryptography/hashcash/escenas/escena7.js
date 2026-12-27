/**
 * Escena 7: «Tu mapa»
 * - Constelación 3D de 6 pasos en orden para seguir aprendiendo criptografía y Bitcoin.
 * - Enlaces directos a las fuentes primarias verificadas.
 * - Última frase: «Ahora vuelve a la sección 4.»
 */

import { TEXTOS } from '../textos.js';

const FUENTES = [
  { etiqueta: 'Bitcoin (Sec. 4)', url: 'https://bitcoin.org/bitcoin.pdf' },
  { etiqueta: 'Hashcash (Adam Back)', url: 'http://www.hashcash.org/' },
  { etiqueta: 'SPF · RFC 7208', url: 'https://www.rfc-editor.org/rfc/rfc7208' },
  { etiqueta: 'DKIM · RFC 6376', url: 'https://www.rfc-editor.org/rfc/rfc6376' },
  { etiqueta: 'DMARC · RFC 9989', url: 'https://www.rfc-editor.org/rfc/rfc9989' },
  { etiqueta: 'DMARC hist. · RFC 7489', url: 'https://www.rfc-editor.org/rfc/rfc7489' },
];

const COORDS = [
  [-6.4, -1.6, 0.5],
  [-3.8, 1.4, -0.6],
  [-1.2, -0.8, 0.9],
  [1.5, 1.8, -0.4],
  [4.1, -0.9, 0.7],
  [6.6, 1.3, 0.0],
];

export function crearEscena7({ soporte3D, panelEl, respaldoEl, obtenerIdioma, esWebglActivo }) {
  let pasoActivo = 0;

  let grupoLocal = null;
  const nodos = [];
  const geometrias = [];
  const materiales = [];

  if (soporte3D) {
    const { THREE, grupoEscena } = soporte3D;
    grupoLocal = new THREE.Group();
    grupoEscena.add(grupoLocal);

    const puntos = COORDS.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const rutaGeo = new THREE.BufferGeometry().setFromPoints(puntos);
    const rutaMat = new THREE.LineBasicMaterial({ color: 0x3cc878, transparent: true, opacity: 0.5 });
    grupoLocal.add(new THREE.Line(rutaGeo, rutaMat));
    geometrias.push(rutaGeo);
    materiales.push(rutaMat);

    COORDS.forEach(([x, y, z]) => {
      const geo = new THREE.OctahedronGeometry(0.68, 0);
      const mat = new THREE.MeshBasicMaterial({ color: 0x3cc878, wireframe: true });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);

      const coreGeo = new THREE.SphereGeometry(0.24, 12, 12);
      const coreMat = new THREE.MeshBasicMaterial({ color: 0x7ff0b1 });
      const core = new THREE.Mesh(coreGeo, coreMat);
      mesh.add(core);

      geometrias.push(geo, coreGeo);
      materiales.push(mat, coreMat);
      nodos.push({ mesh, mat, coreMat });
      grupoLocal.add(mesh);
    });
  }

  function actualizarNodos3D() {
    if (!soporte3D) return;
    nodos.forEach((n, i) => {
      const activo = i === pasoActivo;
      n.mesh.scale.setScalar(activo ? 1.45 : 0.92);
      n.mat.color.setHex(activo ? 0x5be6f5 : i < pasoActivo ? 0x3cc878 : 0x5d7278);
      n.coreMat.color.setHex(activo ? 0xffffff : 0x7ff0b1);
    });
    soporte3D.pedirCuadro();
  }

  function sincronizarRespaldo() {
    respaldoEl.replaceChildren();
    const t = TEXTOS[obtenerIdioma()].e7;
    const ol = document.createElement('ol');
    ol.className = 'respaldo-mapa';
    t.pasos.forEach((p, i) => {
      const li = document.createElement('li');
      li.className = i === pasoActivo ? 'activo' : '';
      li.textContent = p.titulo;
      ol.appendChild(li);
    });
    respaldoEl.appendChild(ol);
  }

  // --- DOM ---
  panelEl.replaceChildren();

  const tele = document.createElement('div');
  tele.className = 'e3-telemetria';
  tele.dataset.zona = 'superior';
  const cierreHero = document.createElement('strong');
  cierreHero.className = 'met-val hex-ceros';
  tele.appendChild(cierreHero);

  const panel = document.createElement('section');
  panel.className = 'e3-panel';
  panel.dataset.zona = 'inferior';
  panel.setAttribute('aria-labelledby', 'e7-titulo');

  const cab = document.createElement('div');
  cab.className = 'e3-cab';
  const kicker = document.createElement('span');
  kicker.className = 'kicker';
  const titulo = document.createElement('h1');
  titulo.id = 'e7-titulo';
  cab.append(kicker, titulo);

  const filaPasos = document.createElement('div');
  filaPasos.className = 'e7-pasos';
  const btnsPasos = [];
  for (let i = 0; i < 6; i++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip-preset';
    b.addEventListener('click', () => {
      pasoActivo = i;
      actualizarNodos3D();
      if (!esWebglActivo()) sincronizarRespaldo();
      pintarUI();
    });
    filaPasos.appendChild(b);
    btnsPasos.push(b);
  }

  const pasoTitulo = document.createElement('strong');
  pasoTitulo.className = 'e7-paso-titulo';
  const pasoDesc = document.createElement('p');
  pasoDesc.className = 'e3-frase';

  const fuentesRow = document.createElement('div');
  fuentesRow.className = 'e7-fuentes';
  for (const f of FUENTES) {
    const a = document.createElement('a');
    a.href = f.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.className = 'fuente-link';
    a.textContent = `${f.etiqueta} ↗`;
    fuentesRow.appendChild(a);
  }

  panel.append(cab, filaPasos, pasoTitulo, pasoDesc, fuentesRow);
  panelEl.append(tele, panel);

  function pintarUI() {
    const t = TEXTOS[obtenerIdioma()].e7;
    kicker.textContent = t.kicker;
    titulo.textContent = t.titulo;
    cierreHero.textContent = t.ultimaFrase;

    btnsPasos.forEach((b, i) => {
      b.textContent = `${i + 1}. ${t.pasos[i].corto}`;
      b.setAttribute('aria-pressed', i === pasoActivo ? 'true' : 'false');
    });

    const p = t.pasos[pasoActivo];
    pasoTitulo.textContent = `${pasoActivo + 1}. ${p.titulo}`;
    pasoDesc.textContent = p.desc;
  }

  actualizarNodos3D();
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
        anchoObj: 15.6,
        altoObj: 5.4,
        fovGrados: camera.fov,
      });
      camera.position.set(0, 0, enc.dist);
      camera.lookAt(0, 0, 0);
      grupoLocal.position.set(0, enc.yMundo, 0);
    },
    actualizar(dt, tAcum, reducido) {
      if (!grupoLocal || reducido) return;
      grupoLocal.rotation.y = Math.sin(tAcum * 0.28) * 0.14;
      nodos.forEach((n, i) => {
        n.mesh.rotation.y += dt * (i === pasoActivo ? 1.1 : 0.35);
      });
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
      }
    },
  };
}
