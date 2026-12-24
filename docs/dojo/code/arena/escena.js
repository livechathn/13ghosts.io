/**
 * Escena Three.js para Dojo Code («banana»):
 * - Letras de glifos suspendidas en el aire (palabra activa)
 * - Fichas luminosas que caen en una bolsa/anillo de conteo
 * - Estela de texto generado que brota del centro (corte rojo a 24 pasos o sello esmeralda con FIN)
 * Carga three.js local desde ../../../board/vendor/three.module.min.js (sin CDN).
 */

function esMovil() {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < 768 || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
}

function crearTexturaGlifo(THREE, texto, { color = '#7dffcf', bg = 'rgba(7, 5, 10, 0)', borde = null, tam = 256 } = {}) {
  const c = document.createElement('canvas');
  c.width = tam;
  c.height = tam;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, tam, tam);

  if (bg !== 'rgba(7, 5, 10, 0)') {
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(tam / 2, tam / 2, tam * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }
  if (borde) {
    ctx.strokeStyle = borde;
    ctx.lineWidth = tam * 0.035;
    ctx.beginPath();
    ctx.arc(tam / 2, tam / 2, tam * 0.42, 0, Math.PI * 2);
    ctx.stroke();
  }

  const esLargo = String(texto).length > 1;
  ctx.font = `700 ${esLargo ? Math.round(tam * 0.28) : Math.round(tam * 0.56)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = color;
  ctx.shadowBlur = tam * 0.1;
  ctx.fillStyle = color;
  ctx.fillText(String(texto), tam / 2, tam / 2 + 2);

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export async function montarEscenaCode(contenedor, { onContextoPerdido = null } = {}) {
  const threeUrl = new URL('../../../board/vendor/three.module.min.js', import.meta.url).href;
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
  renderer.domElement.className = 'code-canvas';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  contenedor.innerHTML = '';
  contenedor.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#07050a', 0.055);

  const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 60);
  camera.position.set(0, 0.35, 6.2);
  camera.lookAt(0, 0.1, 0);

  // Luz ambiental y de acento esmeralda/cian
  const luzAmb = new THREE.AmbientLight('#1f3b32', 0.9);
  const luzKey = new THREE.PointLight('#3cc878', 3.4, 18);
  luzKey.position.set(0, 2.8, 3.2);
  const luzRim = new THREE.PointLight('#38bdf8', 2.0, 16);
  luzRim.position.set(-3.4, -1.2, 2.4);
  scene.add(luzAmb, luzKey, luzRim);

  // Anillo/bolsa de conteo luminosa en la base
  const bagGeo = new THREE.TorusGeometry(1.45, 0.032, 12, mobile ? 36 : 64);
  const bagMat = new THREE.MeshBasicMaterial({ color: '#3cc878', transparent: true, opacity: 0.45 });
  const bagRing = new THREE.Mesh(bagGeo, bagMat);
  bagRing.rotation.x = Math.PI * 0.42;
  bagRing.position.set(0, -1.55, -0.4);
  scene.add(bagRing);

  const bagInnerGeo = new THREE.TorusGeometry(1.05, 0.016, 8, mobile ? 28 : 48);
  const bagInnerMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.24 });
  const bagInner = new THREE.Mesh(bagInnerGeo, bagInnerMat);
  bagInner.rotation.x = Math.PI * 0.42;
  bagInner.position.set(0, -1.58, -0.4);
  scene.add(bagInner);

  // Campo sutil de partículas de fondo
  const nPart = mobile ? 45 : 90;
  const posArr = new Float32Array(nPart * 3);
  for (let i = 0; i < nPart; i++) {
    posArr[i * 3] = (Math.random() - 0.5) * 14;
    posArr[i * 3 + 1] = (Math.random() - 0.5) * 9;
    posArr[i * 3 + 2] = -1.5 - Math.random() * 8;
  }
  const partGeo = new THREE.BufferGeometry();
  partGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  const partMat = new THREE.PointsMaterial({
    color: '#3cc878',
    size: 0.055,
    transparent: true,
    opacity: 0.35,
  });
  const fondoPuntos = new THREE.Points(partGeo, partMat);
  scene.add(fondoPuntos);

  // Grupo de letras suspendidas
  const grupoPalabra = new THREE.Group();
  grupoPalabra.position.set(0, 1.05, 0);
  scene.add(grupoPalabra);

  // Fichas cayendo a la bolsa
  const fichasActivas = [];
  const grupoFichas = new THREE.Group();
  scene.add(grupoFichas);

  // Estela de letras generadas
  const estelaActiva = [];
  const grupoEstela = new THREE.Group();
  scene.add(grupoEstela);

  let letrasMeshes = [];
  let pulsoColor = new THREE.Color('#3cc878');
  let pulsoIntensidad = 0;
  let activo = true;
  let rafId = 0;
  let tiempo = 0;
  let ultimoT = performance.now();

  function limpiarGrupo(grupo) {
    while (grupo.children.length > 0) {
      const m = grupo.children[0];
      grupo.remove(m);
      if (m.geometry) m.geometry.dispose();
      if (m.material) {
        if (m.material.map) m.material.map.dispose();
        m.material.dispose();
      }
    }
  }

  function mostrarPalabra(palabra, { resaltados = [] } = {}) {
    limpiarGrupo(grupoPalabra);
    letrasMeshes = [];
    const chars = Array.from(String(palabra || ''));
    if (!chars.length) return;
    const setRes = new Set(resaltados);
    const paso = Math.min(0.92, 5.2 / Math.max(chars.length, 4));
    const inicioX = -((chars.length - 1) * paso) / 2;

    chars.forEach((ch, i) => {
      const res = setRes.has(i);
      const tex = crearTexturaGlifo(THREE, ch, {
        color: res ? '#7dffcf' : '#e6f5ee',
        tam: 192,
      });
      const geo = new THREE.PlaneGeometry(0.82, 0.82);
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: res ? 0.96 : 0.42,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(inicioX + i * paso, 0, res ? 0.35 : 0);
      mesh.userData = { baseY: 0, phase: i * 0.7, resaltado: res };
      grupoPalabra.add(mesh);
      letrasMeshes.push(mesh);
    });
  }

  function soltarFicha(simbolo, { esFin = false } = {}) {
    const color = esFin ? '#fbbf24' : '#7dffcf';
    const tex = crearTexturaGlifo(THREE, esFin ? 'FIN' : simbolo, {
      color,
      bg: esFin ? 'rgba(251, 191, 36, 0.16)' : 'rgba(60, 200, 120, 0.16)',
      borde: color,
      tam: 160,
    });
    const geo = new THREE.PlaneGeometry(0.62, 0.62);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set((Math.random() - 0.5) * 1.3, 1.3, 0.4);
    grupoFichas.add(mesh);
    fichasActivas.push({
      mesh,
      vy: -0.9 - Math.random() * 0.4,
      vx: (Math.random() - 0.5) * 0.35,
      vida: 0,
      maxVida: 1.55,
    });
  }

  function emitirLetraGenerada(simbolo, { esFin = false, tope = false } = {}) {
    const color = tope ? '#f43b36' : esFin ? '#fbbf24' : '#38bdf8';
    const tex = crearTexturaGlifo(THREE, esFin ? 'FIN' : simbolo, {
      color,
      tam: 144,
    });
    const geo = new THREE.PlaneGeometry(0.56, 0.56);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set((Math.random() - 0.5) * 1.1, -1.2, 0.25);
    grupoEstela.add(mesh);
    estelaActiva.push({
      mesh,
      vy: 0.85 + Math.random() * 0.35,
      vx: (Math.random() - 0.5) * 0.55,
      vida: 0,
      maxVida: 1.7,
    });
  }

  function pulsar(tipo = 'ok') {
    if (tipo === 'error' || tipo === 'tope') {
      pulsoColor.set('#f43b36');
    } else if (tipo === 'fin') {
      pulsoColor.set('#fbbf24');
    } else {
      pulsoColor.set('#7dffcf');
    }
    pulsoIntensidad = 1;
  }

  function redimensionar() {
    const w = contenedor.clientWidth || window.innerWidth;
    const h = contenedor.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.position.z = camera.aspect < 0.75 ? 7.6 : 6.2;
    camera.updateProjectionMatrix();
  }

  function paso(ahora) {
    if (!activo) return;
    const dt = Math.min(0.05, (ahora - ultimoT) / 1000);
    ultimoT = ahora;
    tiempo += dt;

    if (!reduced) {
      bagRing.rotation.z = tiempo * 0.22;
      bagInner.rotation.z = -tiempo * 0.34;
      fondoPuntos.rotation.y = tiempo * 0.025;

      for (const m of letrasMeshes) {
        const amp = m.userData.resaltado ? 0.08 : 0.04;
        m.position.y = m.userData.baseY + Math.sin(tiempo * 2.1 + m.userData.phase) * amp;
      }
    }

    if (pulsoIntensidad > 0) {
      pulsoIntensidad = Math.max(0, pulsoIntensidad - dt * 1.8);
      bagMat.color.lerpColors(new THREE.Color('#3cc878'), pulsoColor, pulsoIntensidad);
      bagMat.opacity = 0.45 + pulsoIntensidad * 0.45;
      luzKey.intensity = 3.4 + pulsoIntensidad * 2.6;
    }

    for (let i = fichasActivas.length - 1; i >= 0; i--) {
      const f = fichasActivas[i];
      f.vida += dt;
      f.vy -= 2.4 * dt;
      f.mesh.position.x += f.vx * dt;
      f.mesh.position.y += f.vy * dt;
      if (f.mesh.position.y < -1.55) {
        f.mesh.position.y = -1.55;
        f.vy *= -0.25;
      }
      f.mesh.material.opacity = Math.max(0, 1 - f.vida / f.maxVida);
      if (f.vida >= f.maxVida) {
        grupoFichas.remove(f.mesh);
        f.mesh.geometry.dispose();
        if (f.mesh.material.map) f.mesh.material.map.dispose();
        f.mesh.material.dispose();
        fichasActivas.splice(i, 1);
      }
    }

    for (let i = estelaActiva.length - 1; i >= 0; i--) {
      const e = estelaActiva[i];
      e.vida += dt;
      e.mesh.position.x += e.vx * dt;
      e.mesh.position.y += e.vy * dt;
      e.mesh.material.opacity = Math.max(0, 1 - e.vida / e.maxVida);
      if (e.vida >= e.maxVida) {
        grupoEstela.remove(e.mesh);
        e.mesh.geometry.dispose();
        if (e.mesh.material.map) e.mesh.material.map.dispose();
        e.mesh.material.dispose();
        estelaActiva.splice(i, 1);
      }
    }

    renderer.render(scene, camera);
    rafId = window.requestAnimationFrame(paso);
  }

  function onContextLost(e) {
    e.preventDefault();
    activo = false;
    if (rafId) window.cancelAnimationFrame(rafId);
    if (onContextoPerdido) onContextoPerdido();
  }

  function onReducedChange(e) {
    reduced = e.matches;
  }

  renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);
  window.addEventListener('resize', redimensionar);
  if (reducedQuery.addEventListener) reducedQuery.addEventListener('change', onReducedChange);

  redimensionar();
  rafId = window.requestAnimationFrame(paso);

  return {
    mostrarPalabra,
    soltarFicha,
    emitirLetraGenerada,
    pulsar,
    dispose() {
      activo = false;
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', redimensionar);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      if (reducedQuery.removeEventListener) reducedQuery.removeEventListener('change', onReducedChange);
      limpiarGrupo(grupoPalabra);
      limpiarGrupo(grupoFichas);
      limpiarGrupo(grupoEstela);
      bagGeo.dispose();
      bagMat.dispose();
      bagInnerGeo.dispose();
      bagInnerMat.dispose();
      partGeo.dispose();
      partMat.dispose();
      renderer.dispose();
      contenedor.innerHTML = '';
    },
  };
}
