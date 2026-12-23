/**
 * Escena Three.js principal del Dojo (primera persona, negro con rojo 13ghosts).
 * Carga three.js local desde ../../../../board/vendor/three.module.min.js (r180, sin CDN).
 * Comparte un único atlas de glifos entre el santuario, los portales y los espectros.
 * Recuperación de webglcontextlost y DPR acotado (1.75 escritorio / 1.5 móvil).
 */

import { buildGlyphAtlas, crearFantasma } from './fantasmas.js';
import { crearCorte } from './corte.js';
import { crearCifras } from './cifras.js';
import { crearLugar } from './lugar.js';
import { crearPortales } from './portales.js';

function esMovil() {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < 768 || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
}

export async function montarEscena(contenedor, { puertas = [], idioma = 'es', onElegirPuerta = null, onResaltarPuerta = null, onContextoPerdido = null } = {}) {
  const threeUrl = new URL('../../../../board/vendor/three.module.min.js', import.meta.url).href;
  const THREE = await import(threeUrl);

  const mobile = esMovil();
  const maxDpr = mobile ? 1.5 : 1.75;
  const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = reducedQuery.matches;

  const renderer = new THREE.WebGLRenderer({
    antialias: !mobile,
    alpha: false,
    powerPreference: mobile ? 'low-power' : 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  renderer.setClearColor('#07050a', 1);
  renderer.domElement.className = 'dojo-canvas';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  contenedor.innerHTML = '';
  contenedor.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#07050a', 0.048);

  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 60);
  camera.position.set(0, 0.45, 3.1);
  camera.lookAt(0, 0.25, -3.4);

  // Un solo atlas de glifos compartido entre santuario, portales y espectros
  const atlas = buildGlyphAtlas(THREE);
  const lugar = crearLugar(THREE, { atlas, mobile });
  const portales = crearPortales(THREE, { atlas, mobile, puertas, idioma });
  const fantasma = crearFantasma(THREE, { atlas, mobile });
  const corte = crearCorte(THREE, { mobile });
  const cifras = crearCifras(THREE, { idioma });

  portales.grupo.visible = false;
  scene.add(lugar.grupo, portales.grupo, fantasma.mesh, corte.grupo, cifras.grupo);

  // Referencia al eclipse (4º hijo de lugar.grupo) para encuadrarlo siempre por encima del espectro y cifras
  const eclipseMesh = lugar.grupo.children[3] || null;

  // Raycast sobre los hitboxes invisibles de portales.tocables
  const raycaster = new THREE.Raycaster();
  const puntero = new THREE.Vector2();

  function pickPortal(ev) {
    const rect = renderer.domElement.getBoundingClientRect();
    puntero.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    puntero.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(puntero, camera);
    const hits = raycaster.intersectObjects(portales.tocables, false);
    return hits.length > 0 ? hits[0].object.userData : null;
  }

  function onPointerDown(ev) {
    if (!portales.grupo.visible || !onElegirPuerta) return;
    const hit = pickPortal(ev);
    if (hit) onElegirPuerta(hit.puertaId, hit.abierta);
  }

  let ultimoResaltado = null;
  function onPointerMove(ev) {
    if (!portales.grupo.visible) return;
    const hit = pickPortal(ev);
    const id = hit && hit.abierta ? hit.puertaId : null;
    portales.resaltar(id);
    renderer.domElement.style.cursor = id ? 'pointer' : '';
    if (id !== ultimoResaltado) {
      ultimoResaltado = id;
      if (onResaltarPuerta) onResaltarPuerta(id);
    }
  }

  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointermove', onPointerMove);

  // Encuadre adaptativo al FOV más estrecho (móvil vertical, móvil horizontal, escritorio)
  function ajustarTamano() {
    const w = contenedor.clientWidth || window.innerWidth;
    const h = contenedor.clientHeight || window.innerHeight;
    if (!w || !h) return;
    const aspect = w / h;
    const vertical = aspect < 0.85;
    const landscapeMovil = h <= 500 && aspect > 1.3;
    camera.aspect = aspect;
    camera.fov = vertical ? 60 : landscapeMovil ? 54 : aspect < 1.1 ? 52 : 46;
    camera.position.z = vertical ? 4.35 : landscapeMovil ? 3.55 : 3.1;
    camera.updateProjectionMatrix();

    // En móvil horizontal desplazamos fantasma y cifras a la mitad izquierda (teclado va a la derecha)
    const offsetX = landscapeMovil ? -1.15 : 0;
    cifras.grupo.position.x = offsetX;
    fantasma.mesh.position.x = offsetX;
    corte.grupo.position.x = offsetX;

    // En celular vertical subimos fantasma y cifras para despejar frase + respuesta + teclado
    cifras.grupo.position.y = vertical ? 1.05 : landscapeMovil ? 0.22 : 0.42;
    fantasma.setBaseY(vertical ? 0.82 : landscapeMovil ? 0.1 : 0.18);
    corte.grupo.position.y = vertical ? 0.98 : landscapeMovil ? 0.18 : 0.25;

    // Eclipse siempre coronando el cielo por encima de la cabeza del espectro y las cifras
    if (eclipseMesh) {
      eclipseMesh.position.y = vertical ? 12.6 : landscapeMovil ? 8.2 : 7.4;
    }

    // Ancho visible real en el plano de las cifras con margen seguro
    const distCifras = camera.position.z - cifras.grupo.position.z;
    const visH = 2 * distCifras * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    const visW = visH * aspect;
    cifras.setAnchoMaximo(landscapeMovil ? visW * 0.5 : visW * 0.84);

    // Portales adaptados al aspecto real
    portales.ajustar(aspect);
    portales.grupo.position.y = vertical ? 0.45 : 0;

    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    renderer.setPixelRatio(dpr);
    fantasma.setRatio(dpr);
    lugar.setRatio(dpr);
    renderer.setSize(w, h, false);
    dibujar(performance.now());
  }

  let heat = 0;
  let targetHeat = 0;
  let amenaza = 0;
  let golpeRojo = 0;
  let perdido = false;
  let rafId = 0;
  let ultimoT = performance.now();

  function dibujar(now) {
    if (perdido) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - ultimoT) / 1000));
    ultimoT = now;
    const tSec = now / 1000;

    heat += (targetHeat - heat) * Math.min(1, dt * 3.5);
    if (golpeRojo > 0) golpeRojo = Math.max(0, golpeRojo - dt * 2.6);

    lugar.actualizar(dt, tSec, { calor: heat, amenaza, reducido: reduced });
    if (portales.grupo.visible) {
      portales.actualizar(dt, tSec, { reducido: reduced });
    }
    fantasma.actualizar(dt, tSec, { heat, reduced });
    const shake = Math.max(corte.actualizar(dt), golpeRojo * 0.9);
    cifras.actualizar(dt, tSec, { reduced });

    if (!reduced && shake > 0.001) {
      camera.position.x = (Math.random() - 0.5) * 0.16 * shake;
      camera.position.y = 0.45 + (Math.random() - 0.5) * 0.12 * shake;
    } else {
      camera.position.x = 0;
      camera.position.y = 0.45;
    }
    camera.lookAt(0, 0.25, -3.4);

    renderer.render(scene, camera);
  }

  function loop(now) {
    rafId = 0;
    if (document.hidden || perdido) return;
    dibujar(now);
    if (!reduced || corte.estaActivo() || golpeRojo > 0.01) {
      rafId = requestAnimationFrame(loop);
    }
  }

  function activarLoop() {
    if (rafId) cancelAnimationFrame(rafId);
    ultimoT = performance.now();
    dibujar(ultimoT);
    if (!document.hidden && !perdido) {
      rafId = requestAnimationFrame(loop);
    }
  }

  const ro = new ResizeObserver(ajustarTamano);
  ro.observe(contenedor);

  function onVisibility() {
    if (!document.hidden && !perdido) activarLoop();
  }
  document.addEventListener('visibilitychange', onVisibility);

  function onReducedChange() {
    reduced = reducedQuery.matches;
    activarLoop();
  }
  reducedQuery.addEventListener('change', onReducedChange);

  function onLost(ev) {
    ev.preventDefault();
    perdido = true;
    if (rafId) cancelAnimationFrame(rafId);
    if (onContextoPerdido) onContextoPerdido();
  }
  function onRestored() {
    perdido = false;
    activarLoop();
  }
  renderer.domElement.addEventListener('webglcontextlost', onLost);
  renderer.domElement.addEventListener('webglcontextrestored', onRestored);

  ajustarTamano();
  activarLoop();

  return {
    mostrarPuertas(visible) {
      portales.grupo.visible = visible;
      fantasma.setVisible(!visible);
      cifras.grupo.visible = !visible;
      if (visible) {
        amenaza = 0;
        cifras.limpiar();
        // Apagamos torii en selección de puertas para que los nombres sellados se lean nítidos
        lugar.setVisibilidad({ torii: 0, eclipse: 0.55 });
      } else {
        portales.resaltar(null);
        renderer.domElement.style.cursor = '';
        lugar.setVisibilidad({ torii: 0.40, eclipse: 1.0 });
      }
      activarLoop();
    },
    prepararCombate({ guardian = false, indice = 0 } = {}) {
      portales.grupo.visible = false;
      portales.resaltar(null);
      renderer.domElement.style.cursor = '';
      fantasma.setVisible(true);
      cifras.grupo.visible = true;
      amenaza = 0;
      // En combate: torii tenues (40%) para que el espectro mande; con Guardián, eclipse apagado
      lugar.setVisibilidad({ torii: 0.38, eclipse: guardian ? 0.15 : 0.9 });
      fantasma.reiniciar({ guardian, indice });
      activarLoop();
    },
    setAmenaza(v) {
      amenaza = Math.max(0, Math.min(1, Number(v) || 0));
      fantasma.setProgresoTiempo(amenaza);
    },
    embestir() {
      golpeRojo = 1.0;
      fantasma.embestir();
      activarLoop();
    },
    mostrarCuenta(texto, { textoEn = null } = {}) {
      cifras.limpiar();
      cifras.mostrarTextoDirecto(texto, { inmediato: reduced, textoEn });
      activarLoop();
    },
    limpiarCifras() {
      cifras.limpiar();
      activarLoop();
    },
    ocultarCuenta(oculta) {
      cifras.grupo.visible = !oculta;
      fantasma.setVisible(!oculta && !portales.grupo.visible);
      activarLoop();
    },
    mostrarPaso(paso, opciones = {}) {
      cifras.aplicarPaso(paso, { ...opciones, inmediato: reduced || opciones.inmediato });
      activarLoop();
    },
    cortar(trazo = 'derecha') {
      fantasma.cortar(trazo);
      corte.disparar(trazo, { reduced });
      activarLoop();
    },
    fijarRacha(racha) {
      targetHeat = Math.min(1, racha / 6);
    },
    cambiarIdioma(lang) {
      portales.setIdioma(lang);
      cifras.setIdioma(lang);
      activarLoop();
    },
    dispose() {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      reducedQuery.removeEventListener('change', onReducedChange);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
      fantasma.dispose();
      corte.dispose();
      cifras.dispose();
      lugar.dispose();
      portales.dispose();
      atlas.texture.dispose();
      renderer.dispose();
    },
  };
}
