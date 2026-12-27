/**
 * Escena 7: «Tu mapa»
 * - Constelación 3D luminosa (sin niebla) con los 6 pasos rotulados en 3D.
 * - Panel compacto donde los 6 pasos y los 6 enlaces a fuentes primarias siempre caben
 *   completos dentro del viewport, tanto en escritorio como en celular.
 * - Última frase: «Ahora vuelve a la sección 4.»
 */

import { TEXTOS } from '../textos.js';

const FUENTES = [
  { etiqueta: 'Bitcoin (Sec. 4)', url: 'https://bitcoin.org/bitcoin.pdf' },
  { etiqueta: 'Hashcash', url: 'http://www.hashcash.org/' },
  { etiqueta: 'SPF · RFC 7208', url: 'https://www.rfc-editor.org/rfc/rfc7208' },
  { etiqueta: 'DKIM · RFC 6376', url: 'https://www.rfc-editor.org/rfc/rfc6376' },
  { etiqueta: 'DMARC · RFC 9989', url: 'https://www.rfc-editor.org/rfc/rfc9989' },
  { etiqueta: 'RFC 7489', url: 'https://www.rfc-editor.org/rfc/rfc7489' },
];

const COORDS_H = [
  [-6.2, -1.3, 0.5],
  [-3.7, 1.3, -0.5],
  [-1.2, -0.7, 0.8],
  [1.4, 1.5, -0.4],
  [3.9, -0.8, 0.6],
  [6.3, 1.2, 0.0],
];

const COORDS_V = [
  [-3.0, 2.7, 0.3],
  [2.8, 1.8, -0.3],
  [-2.6, 0.6, 0.5],
  [2.9, -0.5, -0.3],
  [-2.5, -1.7, 0.4],
  [2.8, -2.7, 0.0],
];

export function crearEscena7({ soporte3D, panelEl, respaldoEl, obtenerIdioma, esWebglActivo }) {
  let pasoActivo = 0;

  let grupoLocal = null;
  let lineaRuta = null;
  const nodos = [];
  const rotulos = [];
  const geometrias = [];
  const materiales = [];

  function aplicarCoords(coords) {
    if (!soporte3D || !lineaRuta) return;
    const pts = coords.map(([x, y, z]) => new soporte3D.THREE.Vector3(x, y, z));
    lineaRuta.geometry.dispose();
    lineaRuta.geometry = new soporte3D.THREE.BufferGeometry().setFromPoints(pts);
    nodos.forEach((n, i) => {
      n.mesh.position.set(coords[i][0], coords[i][1], coords[i][2]);
      if (rotulos[i]) {
        rotulos[i].mesh.position.set(coords[i][0], coords[i][1] + 1.05, coords[i][2] + 0.2);
      }
    });
  }

  function actualizarRotulosIdioma() {
    if (!soporte3D) return;
    const t = TEXTOS[obtenerIdioma()].e7;
    rotulos.forEach((r, i) => {
      r.ponerTexto(`${i + 1} · ${t.pasos[i].corto}`, '', i === pasoActivo ? '#8ef0ff' : '#eef4f1');
    });
  }

  if (soporte3D) {
    const { THREE, grupoEscena } = soporte3D;
    grupoLocal = new THREE.Group();
    grupoEscena.add(grupoLocal);

    const rutaGeo = new THREE.BufferGeometry();
    const rutaMat = new THREE.LineBasicMaterial({ color: 0x3cc878, transparent: true, opacity: 0.72, fog: false });
    lineaRuta = new THREE.Line(rutaGeo, rutaMat);
    grupoLocal.add(lineaRuta);
    materiales.push(rutaMat);

    COORDS_H.forEach(() => {
      const geo = new THREE.OctahedronGeometry(0.68, 0);
      const mat = new THREE.MeshBasicMaterial({ color: 0x3cc878, wireframe: true, fog: false });
      const mesh = new THREE.Mesh(geo, mat);

      const coreGeo = new THREE.SphereGeometry(0.28, 12, 12);
      const coreMat = new THREE.MeshBasicMaterial({ color: 0x7ff0b1, fog: false });
      mesh.add(new THREE.Mesh(coreGeo, coreMat));

      const rot = soporte3D.crearRotulo({
        anchoPx: 280,
        altoPx: 72,
        anchoMundo: 2.8,
        altoMundo: 0.72,
        tamPx: 38,
        color: '#eef4f1',
      });
      rotulos.push(rot);
      grupoLocal.add(rot.mesh);

      geometrias.push(geo, coreGeo);
      materiales.push(mat, coreMat);
      nodos.push({ mesh, mat, coreMat });
      grupoLocal.add(mesh);
    });

    aplicarCoords(COORDS_H);
    actualizarRotulosIdioma();
  }

  function actualizarNodos3D() {
    if (!soporte3D) return;
    nodos.forEach((n, i) => {
      const activo = i === pasoActivo;
      n.mesh.scale.setScalar(activo ? 1.45 : 0.96);
      n.mat.color.setHex(activo ? 0x5be6f5 : i < pasoActivo ? 0x3cc878 : 0x7a969e);
      n.coreMat.color.setHex(activo ? 0xffffff : 0x7ff0b1);
    });
    actualizarRotulosIdioma();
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

  // --- DOM compacto: los 6 pasos + los 6 enlaces a fuentes siempre visibles ---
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
      if (soporte3D) requestAnimationFrame(() => soporte3D.reencuadrar());
    });
    filaPasos.appendChild(b);
    btnsPasos.push(b);
  }

  const pasoTitulo = document.createElement('strong');
  pasoTitulo.className = 'e7-paso-titulo';
  const pasoDesc = document.createElement('p');
  pasoDesc.className = 'e3-frase';

  const fuentesRow = document.createElement('nav');
  fuentesRow.className = 'e7-fuentes';
  fuentesRow.setAttribute('aria-label', 'Fuentes primarias');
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
      const vertical = caja.anchoPx < 640;
      aplicarCoords(vertical ? COORDS_V : COORDS_H);
      const enc = calcularEncuadreLibre({
        anchoPx: caja.anchoPx,
        altoPx: caja.altoPx,
        topPx: caja.topPx,
        bottomPx: caja.bottomPx,
        anchoObj: vertical ? 9.0 : 15.6,
        altoObj: vertical ? 7.6 : 5.4,
        fovGrados: camera.fov,
      });
      camera.position.set(0, 0, enc.dist);
      camera.lookAt(0, 0, 0);
      grupoLocal.position.set(0, enc.yMundo, 0);
    },
    actualizar(dt, tAcum, reducido) {
      if (!grupoLocal || reducido) return;
      grupoLocal.rotation.y = Math.sin(tAcum * 0.25) * 0.1;
      nodos.forEach((n, i) => {
        n.mesh.rotation.y += dt * (i === pasoActivo ? 1.1 : 0.35);
      });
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
      if (soporte3D && grupoLocal) {
        soporte3D.grupoEscena.remove(grupoLocal);
        if (lineaRuta) lineaRuta.geometry.dispose();
        for (const g of geometrias) g.dispose();
        for (const m of materiales) m.dispose();
        for (const r of rotulos) r.dispose();
      }
    },
  };
}
