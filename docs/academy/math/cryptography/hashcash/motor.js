/**
 * Motor compartido de la lección Hashcash (13ghosts.io/academy/math/cryptography/hashcash/).
 * - Reutiliza Three.js local publicado en docs/board/vendor/three.module.min.js.
 * - Planificador de cuadros con garantía estricta de a lo sumo 1 RAF pendiente (nunca se duplica).
 * - Sin niebla global que apague objetos al alejar la cámara en móvil.
 * - Encuadre medido real en el espacio libre entre HUD/telemetría y panel inferior.
 * - Helper de rótulos 3D nítidos (CanvasTexture con mipmaps y anisotropía).
 */

import { ESCENAS_META, TEXTOS, plantilla } from './textos.js';
import { crearEscena1 } from './escenas/escena1.js';
import { crearEscena2 } from './escenas/escena2.js';
import { crearEscena3 } from './escenas/escena3.js';
import { crearEscena4 } from './escenas/escena4.js';
import { crearEscena5 } from './escenas/escena5.js';
import { crearEscena6 } from './escenas/escena6.js';
import { crearEscena7 } from './escenas/escena7.js';

const THREE_URL = new URL('../../../../board/vendor/three.module.min.js', import.meta.url).href;

/**
 * Planificador puro de cuadros que garantiza como máximo 1 RAF pendiente a la vez,
 * incluso si `alDibujar` invoca `pedir()` durante la ejecución del propio cuadro.
 */
export function crearPlanificadorCuadros({
  requestFrame = (fn) => requestAnimationFrame(fn),
  cancelFrame = (id) => cancelAnimationFrame(id),
  ahora = () => performance.now(),
  alDibujar,
  debeSeguir,
  estaPausado = () => false,
}) {
  let rafId = 0;
  let enCiclo = false;
  let repedir = false;
  let ultimoT = ahora();

  function agendar() {
    if (rafId || estaPausado()) return;
    ultimoT = ahora();
    rafId = requestFrame(ciclo);
  }

  function ciclo(ts) {
    rafId = 0;
    if (estaPausado()) return;
    const tNow = typeof ts === 'number' ? ts : ahora();
    const dt = Math.min(0.05, Math.max(0, (tNow - ultimoT) / 1000));
    ultimoT = tNow;

    enCiclo = true;
    repedir = false;
    try {
      alDibujar(dt);
    } finally {
      enCiclo = false;
    }

    if (!estaPausado() && !rafId && (repedir || debeSeguir())) {
      repedir = false;
      rafId = requestFrame(ciclo);
    }
  }

  return {
    pedir() {
      if (estaPausado()) return;
      if (enCiclo) {
        repedir = true;
        return;
      }
      agendar();
    },
    cancelar() {
      repedir = false;
      if (rafId) {
        cancelFrame(rafId);
        rafId = 0;
      }
    },
    tienePendiente: () => rafId !== 0,
  };
}

/**
 * Calcula distancia de cámara y desplazamiento Y en el plano z=0 para encuadrar
 * un objeto `(anchoObj, altoObj)` dentro de la franja libre `[topPx, bottomPx]`.
 */
export function calcularEncuadreLibre({
  anchoPx,
  altoPx,
  topPx,
  bottomPx,
  anchoObj,
  altoObj,
  fovGrados = 42,
  rellenoX = 0.88,
  rellenoY = 0.84,
}) {
  const w = Math.max(1, anchoPx);
  const h = Math.max(1, altoPx);
  const top = Math.max(0, Math.min(h - 40, topPx));
  const bottom = Math.max(top + 40, Math.min(h, bottomPx));
  const altoLibre = bottom - top;
  const centroY = (top + bottom) * 0.5;

  const fovRad = (fovGrados * Math.PI) / 180;
  const tanHalfV = Math.tan(fovRad / 2);
  const aspecto = w / h;
  const tanHalfH = tanHalfV * aspecto;

  const fracY = Math.max(0.12, altoLibre / h);
  const distY = (altoObj / rellenoY) / (2 * tanHalfV * fracY);
  const distX = (anchoObj / rellenoX) / (2 * tanHalfH);
  const dist = Math.max(distX, distY, 8);

  const ndcCentroY = 1 - (2 * centroY) / h;
  const yMundo = ndcCentroY * dist * tanHalfV;

  return { dist, yMundo, altoLibre, centroY, top, bottom };
}

function soportaWebGL() {
  try {
    const c = document.createElement('canvas');
    const opts = { antialias: true, alpha: false, powerPreference: 'high-performance' };
    const ctx = c.getContext('webgl2', opts) || c.getContext('webgl', opts);
    if (!ctx) return false;
    const ext = ctx.getExtension('WEBGL_lose_context');
    if (ext) ext.loseContext();
    return true;
  } catch {
    return false;
  }
}

function leerParametros() {
  const params = new URLSearchParams(window.location.search);
  const langParam = params.get('lang');
  const idioma = langParam === 'en' || langParam === 'es' ? langParam : 'es';
  const eParam = Number(params.get('e') || params.get('escena'));
  const escenaInicial = Number.isInteger(eParam) && eParam >= 1 && eParam <= 7 ? eParam : 1;
  return { idioma, escenaInicial };
}

export function crearAtlasBits(THREE, renderer) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  g.fillStyle = '#ffffff';
  g.font = '700 184px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('0', 128, 134);
  g.fillText('1', 384, 134);

  const tex = new THREE.CanvasTexture(c);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  if (renderer && renderer.capabilities) {
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Crea un rótulo 3D nítido (plano con CanvasTexture) sin niebla, actualizable con `ponerTexto`.
 */
export function crearRotulo3D(THREE, renderer, {
  anchoPx = 384,
  altoPx = 112,
  anchoMundo = 3.6,
  altoMundo = 1.05,
  color = '#eef4f1',
  subColor = '#9fb0a8',
  tamPx = 56,
  subTamPx = 30,
  fondo = null,
} = {}) {
  const c = document.createElement('canvas');
  c.width = anchoPx;
  c.height = altoPx;
  const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  if (renderer && renderer.capabilities) {
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);
  }

  const geo = new THREE.PlaneGeometry(anchoMundo, altoMundo);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(geo, mat);

  function ponerTexto(linea1, linea2 = '', colTexto = color) {
    g.clearRect(0, 0, c.width, c.height);
    if (fondo) {
      g.fillStyle = fondo;
      g.fillRect(0, 0, c.width, c.height);
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (linea2) {
      g.fillStyle = colTexto;
      g.font = `700 ${tamPx}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
      g.fillText(String(linea1), c.width * 0.5, c.height * 0.34);
      g.fillStyle = subColor;
      g.font = `600 ${subTamPx}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
      g.fillText(String(linea2), c.width * 0.5, c.height * 0.72);
    } else {
      g.fillStyle = colTexto;
      g.font = `700 ${tamPx}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
      g.fillText(String(linea1), c.width * 0.5, c.height * 0.52);
    }
    tex.needsUpdate = true;
  }

  return {
    mesh,
    ponerTexto,
    dispose() {
      geo.dispose();
      mat.dispose();
      tex.dispose();
    },
  };
}

function medirEspacioLibreDom() {
  const anchoPx = Math.max(1, window.innerWidth);
  const altoPx = Math.max(1, window.innerHeight);

  let topPx = 0;
  const hud = document.querySelector('.hud');
  if (hud) topPx = Math.max(topPx, hud.getBoundingClientRect().bottom);
  const chipSup = document.querySelector('[data-zona="superior"]:not([hidden])');
  if (chipSup) {
    const r = chipSup.getBoundingClientRect();
    if (r.height > 0) topPx = Math.max(topPx, r.bottom);
  }
  topPx += 10;

  let bottomPx = altoPx;
  const pie = document.querySelector('.pie-nav');
  if (pie) bottomPx = Math.min(bottomPx, pie.getBoundingClientRect().top);
  const panelInf = document.querySelector('[data-zona="inferior"]:not([hidden])');
  if (panelInf) {
    const r = panelInf.getBoundingClientRect();
    if (r.height > 0) bottomPx = Math.min(bottomPx, r.top);
  }
  bottomPx -= 10;

  if (bottomPx < topPx + 60) {
    bottomPx = Math.min(altoPx - 48, topPx + 120);
  }

  return { anchoPx, altoPx, topPx, bottomPx };
}

async function crearSoporte3D(canvas, alPerder, alRestaurar) {
  if (!soportaWebGL()) return null;
  let THREE;
  try {
    THREE = await import(THREE_URL);
  } catch {
    return null;
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
  } catch {
    return null;
  }

  const esMovil = () => window.innerWidth < 768;
  const dprMax = () => (esMovil() ? 1.5 : 2);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprMax()));
  renderer.setClearColor(0x040608, 1);

  const scene = new THREE.Scene();
  // Sin scene.fog global: el polvo de fondo atenúa su propia profundidad en su shader,
  // y los objetos protagonistas se ven igual de luminosos en móvil al alejar la cámara.

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 180);
  camera.position.set(0, 0, 22);

  const atlas = crearAtlasBits(THREE, renderer);

  // Fondo vivo: lluvia suave de bits 0/1 en profundidad
  const nPolvo = esMovil() ? 68 : 132;
  const polvoGeo = new THREE.PlaneGeometry(0.42, 0.56);
  const polvoBits = new Float32Array(nPolvo);
  const polvoSeeds = new Float32Array(nPolvo * 4);
  for (let i = 0; i < nPolvo; i++) {
    polvoBits[i] = i % 2;
    polvoSeeds[i * 4] = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    polvoSeeds[i * 4 + 1] = (Math.sin(i * 78.233) * 43758.5453) % 1;
    polvoSeeds[i * 4 + 2] = (Math.sin(i * 39.425) * 43758.5453) % 1;
    polvoSeeds[i * 4 + 3] = 0.35 + Math.abs(Math.sin(i * 5.17)) * 0.65;
  }
  polvoGeo.setAttribute('aBit', new THREE.InstancedBufferAttribute(polvoBits, 1));

  const polvoMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uAtlas: { value: atlas } },
    vertexShader: `
      attribute float aBit;
      varying vec2 vUv;
      varying float vDepth;
      void main() {
        vUv = vec2(uv.x * 0.5 + aBit * 0.5, uv.y);
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        vDepth = clamp((-mv.z - 8.0) / 56.0, 0.0, 1.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform sampler2D uAtlas;
      varying vec2 vUv;
      varying float vDepth;
      void main() {
        float a = texture2D(uAtlas, vUv).a;
        if (a < 0.08) discard;
        vec3 col = mix(vec3(0.24, 0.78, 0.47), vec3(0.18, 0.42, 0.38), vDepth);
        gl_FragColor = vec4(col, a * (0.18 * (1.0 - vDepth * 0.6)));
      }
    `,
  });

  const polvoMesh = new THREE.InstancedMesh(polvoGeo, polvoMat, nPolvo);
  polvoMesh.frustumCulled = false;
  scene.add(polvoMesh);

  const dummy = new THREE.Object3D();
  function actualizarPolvo(t) {
    for (let i = 0; i < nPolvo; i++) {
      const sx = polvoSeeds[i * 4];
      const sy = polvoSeeds[i * 4 + 1];
      const sz = polvoSeeds[i * 4 + 2];
      const vel = polvoSeeds[i * 4 + 3];
      const x = sx * 34;
      const yBase = sy * 24;
      const y = (((yBase - t * 0.42 * vel + 12) % 24) + 24) % 24 - 12;
      const z = -6 - Math.abs(sz) * 26;
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(0.85 + vel * 0.5);
      dummy.updateMatrix();
      polvoMesh.setMatrixAt(i, dummy.matrix);
    }
    polvoMesh.instanceMatrix.needsUpdate = true;
  }
  actualizarPolvo(0);

  const grupoEscena = new THREE.Group();
  scene.add(grupoEscena);

  let contextoPerdido = false;
  let destruido = false;
  let escenaActual = null;
  let reducido = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let tAcum = 0;

  function dibujarUnCuadro(dt) {
    if (destruido || contextoPerdido) return false;
    if (!reducido) {
      tAcum += dt;
      actualizarPolvo(tAcum);
    }
    if (escenaActual && typeof escenaActual.actualizar === 'function') {
      escenaActual.actualizar(dt, tAcum, reducido);
    }
    renderer.render(scene, camera);
    return true;
  }

  const planificador = crearPlanificadorCuadros({
    alDibujar: dibujarUnCuadro,
    debeSeguir: () => (
      !reducido &&
      escenaActual &&
      typeof escenaActual.necesitaAnimar === 'function' &&
      escenaActual.necesitaAnimar()
    ),
    estaPausado: () => destruido || contextoPerdido || document.hidden,
  });

  function reencuadrar() {
    if (destruido || contextoPerdido) return;
    const caja = medirEspacioLibreDom();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprMax()));
    renderer.setSize(caja.anchoPx, caja.altoPx, false);
    camera.aspect = caja.anchoPx / caja.altoPx;
    camera.updateProjectionMatrix();
    if (escenaActual && typeof escenaActual.redimensionar === 'function') {
      escenaActual.redimensionar(caja, camera, calcularEncuadreLibre);
    }
    dibujarUnCuadro(0);
  }

  function onLost(ev) {
    ev.preventDefault();
    contextoPerdido = true;
    planificador.cancelar();
    if (alPerder) alPerder();
  }

  function onRestored() {
    contextoPerdido = false;
    reencuadrar();
    const ok = dibujarUnCuadro(0);
    if (ok && alRestaurar) alRestaurar();
    planificador.pedir();
  }

  function onVisibility() {
    if (document.hidden) planificador.cancelar();
    else planificador.pedir();
  }

  const mql = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function onMotionChange(e) {
    reducido = e.matches;
    if (reducido) planificador.cancelar();
    dibujarUnCuadro(0);
  }

  canvas.addEventListener('webglcontextlost', onLost, false);
  canvas.addEventListener('webglcontextrestored', onRestored, false);
  window.addEventListener('resize', reencuadrar);
  document.addEventListener('visibilitychange', onVisibility);
  if (mql && mql.addEventListener) mql.addEventListener('change', onMotionChange);

  let ro = null;
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(() => reencuadrar());
    const hud = document.querySelector('.hud');
    const panel = document.getElementById('panel-escena');
    if (hud) ro.observe(hud);
    if (panel) ro.observe(panel);
  }

  reencuadrar();

  return {
    THREE,
    renderer,
    scene,
    camera,
    grupoEscena,
    atlas,
    crearRotulo: (opts) => crearRotulo3D(THREE, renderer, opts),
    pedirCuadro: () => planificador.pedir(),
    reencuadrar,
    medirEspacioLibre: medirEspacioLibreDom,
    esReducido: () => reducido,
    establecerEscena(escena) {
      escenaActual = escena;
      reencuadrar();
      planificador.pedir();
    },
    destroy() {
      destruido = true;
      planificador.cancelar();
      if (ro) ro.disconnect();
      canvas.removeEventListener('webglcontextlost', onLost, false);
      canvas.removeEventListener('webglcontextrestored', onRestored, false);
      window.removeEventListener('resize', reencuadrar);
      document.removeEventListener('visibilitychange', onVisibility);
      if (mql && mql.removeEventListener) mql.removeEventListener('change', onMotionChange);
      polvoGeo.dispose();
      polvoMat.dispose();
      polvoMesh.dispose();
      atlas.dispose();
      renderer.dispose();
    },
  };
}

async function iniciarLeccion() {
  const { idioma: idiomaIni, escenaInicial } = leerParametros();
  let idioma = idiomaIni;
  let escenaId = escenaInicial;
  let escenaInstancia = null;

  const canvas = document.getElementById('escena-canvas');
  const respaldoEl = document.getElementById('respaldo-plano');
  const panelEl = document.getElementById('panel-escena');
  const navPuntosEl = document.getElementById('nav-puntos');
  const btnVolver = document.getElementById('volver-academy');
  const btnIdioma = document.getElementById('btn-idioma');
  const btnAnt = document.getElementById('btn-ant');
  const btnSig = document.getElementById('btn-sig');
  const indicadorEl = document.getElementById('indicador-escena');
  const privacidadEl = document.getElementById('nota-privacidad');

  let webglActivo = false;
  const soporte3D = await crearSoporte3D(
    canvas,
    () => {
      webglActivo = false;
      respaldoEl.hidden = false;
      canvas.hidden = true;
      if (escenaInstancia && escenaInstancia.sincronizarRespaldo) {
        escenaInstancia.sincronizarRespaldo();
      }
    },
    () => {
      webglActivo = true;
      canvas.hidden = false;
      respaldoEl.hidden = true;
    },
  );

  if (soporte3D) {
    webglActivo = true;
    canvas.hidden = false;
    respaldoEl.hidden = true;
  } else {
    webglActivo = false;
    canvas.hidden = true;
    respaldoEl.hidden = false;
  }

  function actualizarCromo() {
    const t = TEXTOS[idioma];
    document.documentElement.lang = idioma;
    document.title = t.tituloPagina;
    btnVolver.textContent = t.volverAcademy;
    navPuntosEl.setAttribute('aria-label', t.navEscenasAria);
    btnIdioma.textContent = t.idiomaEtiqueta;
    btnIdioma.setAttribute('aria-label', t.idiomaAria);
    btnAnt.textContent = t.anterior;
    btnSig.textContent = t.siguiente;
    btnAnt.disabled = escenaId <= 1;
    btnSig.disabled = escenaId >= 7;
    indicadorEl.textContent = plantilla(t.escenaDe, { n: escenaId });
    privacidadEl.textContent = t.privacidad;

    navPuntosEl.replaceChildren();
    for (const meta of ESCENAS_META) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'punto-escena lista';
      b.textContent = String(meta.id);
      b.title = `${meta.id}. ${t.escenasTitulos[meta.id]}`;
      b.setAttribute('aria-label', `${meta.id}. ${t.escenasTitulos[meta.id]}`);
      if (meta.id === escenaId) b.setAttribute('aria-current', 'step');
      b.addEventListener('click', () => irAEscena(meta.id));
      navPuntosEl.appendChild(b);
    }
  }

  const FABRICAS = {
    1: crearEscena1,
    2: crearEscena2,
    3: crearEscena3,
    4: crearEscena4,
    5: crearEscena5,
    6: crearEscena6,
    7: crearEscena7,
  };

  function irAEscena(id) {
    const destino = Math.max(1, Math.min(7, id));
    if (escenaInstancia) {
      escenaInstancia.destroy();
      escenaInstancia = null;
    }
    escenaId = destino;
    actualizarCromo();

    const fabrica = FABRICAS[escenaId] || crearEscena1;
    escenaInstancia = fabrica({
      soporte3D,
      panelEl,
      respaldoEl,
      obtenerIdioma: () => idioma,
      esWebglActivo: () => webglActivo,
    });
    if (soporte3D) soporte3D.establecerEscena(escenaInstancia);

    if (window.history && window.history.replaceState) {
      const url = new URL(window.location.href);
      url.searchParams.set('e', String(escenaId));
      window.history.replaceState(null, '', url.pathname + url.search);
    }
    if (soporte3D) requestAnimationFrame(() => soporte3D.reencuadrar());
  }

  btnIdioma.addEventListener('click', () => {
    idioma = idioma === 'es' ? 'en' : 'es';
    actualizarCromo();
    if (escenaInstancia && escenaInstancia.cambiarIdioma) {
      escenaInstancia.cambiarIdioma(idioma);
    }
    if (soporte3D) requestAnimationFrame(() => soporte3D.reencuadrar());
  });

  btnAnt.addEventListener('click', () => irAEscena(escenaId - 1));
  btnSig.addEventListener('click', () => irAEscena(escenaId + 1));

  document.addEventListener('keydown', (ev) => {
    const tag = ev.target && ev.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (ev.key === 'ArrowLeft' && escenaId > 1) irAEscena(escenaId - 1);
    else if (ev.key === 'ArrowRight' && escenaId < 7) irAEscena(escenaId + 1);
  });

  window.addEventListener('pagehide', (ev) => {
    if (!ev.persisted) {
      if (escenaInstancia) escenaInstancia.destroy();
      if (soporte3D) soporte3D.destroy();
    }
  });

  irAEscena(escenaId);
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciarLeccion);
  } else {
    iniciarLeccion();
  }
}
