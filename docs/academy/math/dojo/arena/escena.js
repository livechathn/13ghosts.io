/**
 * Escena Three.js principal del Dojo (primera persona, negro con rojo 13ghosts).
 * Carga three.js local desde ../../../../board/vendor/three.module.min.js (r180, sin CDN).
 * Incluye selección de 8 puertas en la escena (2 encendidas + 6 selladas), brasas que reaccionan
 * a la racha, recuperación de webglcontextlost y DPR acotado (1.75 escritorio / 1.5 móvil).
 */

import { crearFantasma } from './fantasmas.js';
import { crearCorte } from './corte.js';
import { crearCifras } from './cifras.js';

function esMovil() {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < 768 || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
}

function crearCartelPuerta(THREE, titulo, abierta) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 96);
  ctx.fillStyle = abierta ? 'rgba(26, 8, 16, 0.85)' : 'rgba(12, 10, 16, 0.72)';
  ctx.beginPath();
  ctx.roundRect(6, 10, 244, 76, 14);
  ctx.fill();
  ctx.strokeStyle = abierta ? '#ff2e4c' : '#3a2d40';
  ctx.lineWidth = abierta ? 3.5 : 2;
  ctx.stroke();

  ctx.font = '700 28px ui-monospace, SFMono-Regular, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = abierta ? '#fff8f6' : '#7a6d82';
  ctx.fillText(titulo, 128, 48);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export async function montarEscena(contenedor, { puertas = [], idioma = 'es', onElegirPuerta = null, onContextoPerdido = null } = {}) {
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
  scene.fog = new THREE.FogExp2('#07050a', 0.085);

  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 40);
  camera.position.set(0, 0.45, 3.1);
  camera.lookAt(0, 0.25, -3.4);

  // Luces del dojo (el rojo central se intensifica con la racha)
  const luzAmb = new THREE.AmbientLight('#2b1a28', 0.9);
  const luzRoja = new THREE.PointLight('#ff2e4c', 2.4, 18, 1.4);
  luzRoja.position.set(0, 2.2, -1.6);
  const luzSuelo = new THREE.PointLight('#ff6a2b', 0.9, 12, 1.8);
  luzSuelo.position.set(0, -1.3, -2.5);
  scene.add(luzAmb, luzRoja, luzSuelo);

  // Suelo con anillos emisivos del tatami
  const sueloGeo = new THREE.RingGeometry(1.5, 4.4, 48, 2);
  const sueloMat = new THREE.MeshBasicMaterial({
    color: '#341320',
    wireframe: true,
    transparent: true,
    opacity: 0.35,
  });
  const suelo = new THREE.Mesh(sueloGeo, sueloMat);
  suelo.rotation.x = -Math.PI / 2;
  suelo.position.set(0, -1.75, -3.2);
  scene.add(suelo);

  const aroGeo = new THREE.RingGeometry(1.38, 1.48, 48);
  const aroMat = new THREE.MeshBasicMaterial({
    color: '#ff2e4c',
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
  });
  const aro = new THREE.Mesh(aroGeo, aroMat);
  aro.rotation.x = -Math.PI / 2;
  aro.position.set(0, -1.73, -3.4);
  scene.add(aro);

  // Brasas / cenizas del dojo (un solo Points, se enciende con la racha)
  const emberCount = mobile ? 90 : 180;
  const emberPos = new Float32Array(emberCount * 3);
  const emberSpd = new Float32Array(emberCount);
  for (let i = 0; i < emberCount; i++) {
    emberPos[i * 3] = (Math.random() - 0.5) * 10;
    emberPos[i * 3 + 1] = -2.0 + Math.random() * 5.5;
    emberPos[i * 3 + 2] = -0.5 - Math.random() * 8.5;
    emberSpd[i] = 0.25 + Math.random() * 0.65;
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  const emberMat = new THREE.PointsMaterial({
    color: '#ff5244',
    size: mobile ? 0.055 : 0.065,
    transparent: true,
    opacity: 0.38,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const embers = new THREE.Points(emberGeo, emberMat);
  scene.add(embers);

  // Fantasma, hoja de corte y cifras explicativas
  const fantasma = crearFantasma(THREE, { mobile });
  const corte = crearCorte(THREE, { mobile });
  const cifras = crearCifras(THREE);
  scene.add(fantasma.mesh, corte.grupo, cifras.grupo);

  // Grupo de puertas 3D (2 encendidas en primer plano + 6 selladas en segundo plano)
  const grupoPuertas = new THREE.Group();
  grupoPuertas.visible = false;
  scene.add(grupoPuertas);

  const puertasMeshes = [];
  const puertasDisposables = [];

  function construirPuertas(lang) {
    while (grupoPuertas.children.length > 0) grupoPuertas.remove(grupoPuertas.children[0]);
    for (const d of puertasDisposables) d.dispose();
    puertasDisposables.length = 0;
    puertasMeshes.length = 0;

    const abiertas = puertas.filter((p) => p.estado === 'abierta');
    const selladas = puertas.filter((p) => p.estado === 'sellada');

    const marcoGeo = new THREE.BoxGeometry(1.55, 2.35, 0.14);
    const marcoSelladaGeo = new THREE.BoxGeometry(1.05, 1.65, 0.1);
    const cartelGeo = new THREE.PlaneGeometry(1.5, 0.56);
    const cartelSelladaGeo = new THREE.PlaneGeometry(1.05, 0.39);
    puertasDisposables.push(marcoGeo, marcoSelladaGeo, cartelGeo, cartelSelladaGeo);

    abiertas.forEach((p, i) => {
      const x = (i - (abiertas.length - 1) / 2) * 2.25;
      const g = new THREE.Group();
      g.position.set(x, 0.05, -2.5);

      const mat = new THREE.MeshStandardMaterial({
        color: '#1b0a12',
        emissive: '#ff2e4c',
        emissiveIntensity: 0.45,
        roughness: 0.5,
      });
      const portal = new THREE.Mesh(marcoGeo, mat);
      portal.userData = { puertaId: p.id, abierta: true };

      const nombre = (p.textos[lang] || p.textos.es).nombre;
      const tex = crearCartelPuerta(THREE, `${i + 1} · ${nombre}`, true);
      const labelMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
      const label = new THREE.Mesh(cartelGeo, labelMat);
      label.position.set(0, 0, 0.12);
      label.userData = { puertaId: p.id, abierta: true };

      puertasDisposables.push(mat, tex, labelMat);
      g.add(portal, label);
      grupoPuertas.add(g);
      puertasMeshes.push(portal, label);
    });

    selladas.forEach((p, i) => {
      const ang = ((i / Math.max(1, selladas.length - 1)) - 0.5) * 1.45;
      const rad = 6.2;
      const g = new THREE.Group();
      g.position.set(Math.sin(ang) * rad, 0.35, -Math.cos(ang) * rad - 0.4);
      g.rotation.y = -ang;

      const mat = new THREE.MeshStandardMaterial({
        color: '#120e18',
        emissive: '#221428',
        emissiveIntensity: 0.25,
        roughness: 0.85,
      });
      const portal = new THREE.Mesh(marcoSelladaGeo, mat);
      portal.userData = { puertaId: p.id, abierta: false };

      const nombre = (p.textos[lang] || p.textos.es).nombre;
      const tex = crearCartelPuerta(THREE, nombre, false);
      const labelMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.72 });
      const label = new THREE.Mesh(cartelSelladaGeo, labelMat);
      label.position.set(0, 0, 0.08);
      label.userData = { puertaId: p.id, abierta: false };

      puertasDisposables.push(mat, tex, labelMat);
      g.add(portal, label);
      grupoPuertas.add(g);
      puertasMeshes.push(portal, label);
    });
  }

  construirPuertas(idioma);

  // Raycast para seleccionar puertas con clic / toque dentro de la escena
  const raycaster = new THREE.Raycaster();
  const puntero = new THREE.Vector2();

  function onPointerDown(ev) {
    if (!grupoPuertas.visible || !onElegirPuerta) return;
    const rect = renderer.domElement.getBoundingClientRect();
    puntero.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    puntero.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(puntero, camera);
    const hits = raycaster.intersectObjects(puertasMeshes, false);
    if (hits.length > 0) {
      const { puertaId, abierta } = hits[0].object.userData;
      onElegirPuerta(puertaId, abierta);
    }
  }
  renderer.domElement.addEventListener('pointerdown', onPointerDown);

  // Encuadre adaptativo al FOV más estrecho (móvil vertical vs escritorio horizontal)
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

    // En celular vertical subimos fantasma y cifras para despejar la zona de frase + entrada + teclado
    cifras.grupo.position.y = vertical ? 1.12 : landscapeMovil ? 0.22 : 0.42;
    fantasma.setBaseY(vertical ? 0.92 : landscapeMovil ? 0.1 : 0.18);
    corte.grupo.position.y = vertical ? 1.05 : landscapeMovil ? 0.18 : 0.25;

    // Ancho visible real en el plano de las cifras con margen seguro
    const distCifras = camera.position.z - cifras.grupo.position.z;
    const visH = 2 * distCifras * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    const visW = visH * aspect;
    cifras.setAnchoMaximo(landscapeMovil ? visW * 0.5 : visW * 0.84);

    // En móvil vertical escalamos el grupo de puertas para que las 2 abiertas quepan completas
    grupoPuertas.scale.setScalar(vertical ? Math.min(1, (visW * 0.92) / 4.4) : 1);
    grupoPuertas.position.y = vertical ? 0.85 : 0.1;

    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    renderer.setPixelRatio(dpr);
    fantasma.setRatio(dpr);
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

    // La luz principal viene del fantasma y crece con la amenaza y la racha
    const zFantasma = fantasma.getZ();
    luzRoja.position.z = zFantasma + 0.8;
    luzRoja.intensity = 2.2 + heat * 2.8 + amenaza * 2.4 + golpeRojo * 3.8;
    luzSuelo.intensity = 0.8 + heat * 1.4 + amenaza * 1.2;
    aroMat.opacity = 0.3 + heat * 0.45 + amenaza * 0.25;
    emberMat.opacity = 0.25 + heat * 0.45 + amenaza * 0.25;

    // Brasas suben suavemente
    if (!reduced) {
      const arr = emberGeo.attributes.position.array;
      const mult = 1 + heat * 1.4 + amenaza * 1.2;
      for (let i = 0; i < emberCount; i++) {
        arr[i * 3 + 1] += emberSpd[i] * mult * dt;
        if (arr[i * 3 + 1] > 3.6) arr[i * 3 + 1] = -2.0;
      }
      emberGeo.attributes.position.needsUpdate = true;
    }

    fantasma.actualizar(dt, tSec, { heat, reduced });
    const shake = Math.max(corte.actualizar(dt), golpeRojo * 0.9);
    cifras.actualizar(dt, tSec, { reduced });

    // Retroceso breve de cámara en el corte o embestida (desactivado en reduced-motion)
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
    if (!reduced || corte.estaActivo()) {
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
      grupoPuertas.visible = visible;
      fantasma.setVisible(!visible);
      cifras.grupo.visible = !visible;
      if (visible) cifras.limpiar();
      activarLoop();
    },
    prepararCombate({ guardian = false, indice = 0 } = {}) {
      grupoPuertas.visible = false;
      fantasma.setVisible(true);
      cifras.grupo.visible = true;
      amenaza = 0;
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
    mostrarCuenta(texto) {
      cifras.limpiar();
      cifras.mostrarTextoDirecto(texto, { inmediato: reduced });
      activarLoop();
    },
    limpiarCifras() {
      cifras.limpiar();
      activarLoop();
    },
    ocultarCuenta(oculta) {
      cifras.grupo.visible = !oculta;
      fantasma.setVisible(!oculta && !grupoPuertas.visible);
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
      construirPuertas(lang);
      activarLoop();
    },
    dispose() {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      reducedQuery.removeEventListener('change', onReducedChange);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
      fantasma.dispose();
      corte.dispose();
      cifras.dispose();
      sueloGeo.dispose();
      sueloMat.dispose();
      aroGeo.dispose();
      aroMat.dispose();
      emberGeo.dispose();
      emberMat.dispose();
      for (const d of puertasDisposables) d.dispose();
      renderer.dispose();
    },
  };
}
