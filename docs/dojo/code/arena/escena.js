/**
 * Escena Three.js de Dojo Code («banana»):
 * - Palabra única flotando en el aire, con cámara autoajustada al ancho (hasta 9 letras + FIN a 360 px)
 * - Hilos de luz entre letra y letra (o disparados al vacío en la última letra)
 * - Bolsa luminosa que recibe fichas al caer (retos 4 y 6) y las expulsa al sortear (reto 5)
 * - Proyección exacta a pantalla para botones HTML accesibles encima de cada letra 3D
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
    ctx.lineWidth = tam * 0.036;
    ctx.beginPath();
    ctx.arc(tam / 2, tam / 2, tam * 0.42, 0, Math.PI * 2);
    ctx.stroke();
  }

  const esLargo = String(texto).length > 1;
  ctx.font = `700 ${esLargo ? Math.round(tam * 0.28) : Math.round(tam * 0.56)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = color;
  ctx.shadowBlur = tam * 0.12;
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
  scene.fog = new THREE.FogExp2('#07050a', 0.025);

  const FOV = 44;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 80);
  camera.position.set(0, 0, 8);
  camera.lookAt(0, 0, 0);

  // Luces esmeralda y cian
  const luzAmb = new THREE.AmbientLight('#1f3b32', 0.9);
  const luzKey = new THREE.PointLight('#3cc878', 3.4, 32);
  luzKey.position.set(0, 3.5, 4.5);
  const luzRim = new THREE.PointLight('#38bdf8', 2.0, 28);
  luzRim.position.set(-4, -1.5, 3);
  scene.add(luzAmb, luzKey, luzRim);

  // Bolsa luminosa de conteo (anillos concéntricos)
  const grupoBolsa = new THREE.Group();
  const bagGeo = new THREE.TorusGeometry(1.15, 0.032, 12, mobile ? 36 : 64);
  const bagMat = new THREE.MeshBasicMaterial({ color: '#3cc878', transparent: true, opacity: 0.55 });
  const bagRing = new THREE.Mesh(bagGeo, bagMat);
  bagRing.rotation.x = Math.PI * 0.42;
  const bagInnerGeo = new THREE.TorusGeometry(0.82, 0.016, 8, mobile ? 28 : 48);
  const bagInnerMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.3 });
  const bagInner = new THREE.Mesh(bagInnerGeo, bagInnerMat);
  bagInner.rotation.x = Math.PI * 0.42;
  grupoBolsa.add(bagRing, bagInner);
  grupoBolsa.visible = false;
  scene.add(grupoBolsa);

  // Partículas atmosféricas
  const nPart = mobile ? 40 : 85;
  const posArr = new Float32Array(nPart * 3);
  for (let i = 0; i < nPart; i++) {
    posArr[i * 3] = (Math.random() - 0.5) * 20;
    posArr[i * 3 + 1] = (Math.random() - 0.5) * 14;
    posArr[i * 3 + 2] = -2 - Math.random() * 10;
  }
  const partGeo = new THREE.BufferGeometry();
  partGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  const partMat = new THREE.PointsMaterial({ color: '#3cc878', size: 0.065, transparent: true, opacity: 0.32 });
  const fondoPuntos = new THREE.Points(partGeo, partMat);
  scene.add(fondoPuntos);

  // Grupos dinámicos
  const grupoPalabra = new THREE.Group();
  const grupoHilos = new THREE.Group();
  const grupoFichas = new THREE.Group();
  scene.add(grupoPalabra, grupoHilos, grupoFichas);

  let letrasMeshes = [];
  let fichasActivas = [];
  let cantidadTokens = 6;
  let onProyeccionCb = null;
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

  function calcularVisibles(z) {
    const vH = 2 * z * Math.tan((FOV * Math.PI) / 360);
    return { vH, vW: vH * camera.aspect };
  }

  function ajustarCamara() {
    const w = contenedor.clientWidth || window.innerWidth;
    const h = contenedor.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);

    const paso = 0.94;
    const anchoPalabra = Math.max(1, cantidadTokens - 1) * paso + 1.25;
    const tanHalf = Math.tan((FOV * Math.PI) / 360);
    const zMin = (anchoPalabra / (2 * tanHalf * Math.max(0.45, camera.aspect))) * 1.18;
    const z = Math.max(6.4, Math.min(26, zMin));
    camera.position.set(0, 0, z);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();

    const { vH } = calcularVisibles(z);
    // Palabra siempre en la zona superior libre (por encima del panel inferior)
    const esEscritorio = w > 760;
    grupoPalabra.position.set(0, vH * (esEscritorio ? 0.3 : 0.27), 0);
    grupoHilos.position.copy(grupoPalabra.position);
    // En escritorio la bolsa baja ligeramente para no cruzar la estela de texto (reto 5)
    grupoBolsa.position.set(0, vH * (esEscritorio ? -0.04 : 0.04), -0.2);

    const escalaBolsa = Math.max(0.75, Math.min(1.4, vH * 0.095));
    grupoBolsa.scale.setScalar(escalaBolsa);

    if (onProyeccionCb) onProyeccionCb(proyectarLetras());
  }

  function proyectarLetras() {
    const w = contenedor.clientWidth || window.innerWidth;
    const h = contenedor.clientHeight || window.innerHeight;
    camera.updateMatrixWorld();
    const out = [];
    for (const m of letrasMeshes) {
      const worldPos = new THREE.Vector3();
      m.getWorldPosition(worldPos);
      const pCentro = worldPos.clone().project(camera);
      const pBorde = worldPos.clone().add(new THREE.Vector3(0.45, 0.45, 0)).project(camera);
      const cx = (pCentro.x * 0.5 + 0.5) * w;
      const cy = (-pCentro.y * 0.5 + 0.5) * h;
      const halfW = Math.max(22, Math.abs((pBorde.x - pCentro.x) * 0.5 * w));
      const halfH = Math.max(24, Math.abs((pBorde.y - pCentro.y) * 0.5 * h));
      out.push({
        idx: m.userData.idx,
        ch: m.userData.ch,
        esFin: Boolean(m.userData.esFin),
        left: cx - halfW,
        top: cy - halfH,
        width: halfW * 2,
        height: halfH * 2,
      });
    }
    return out;
  }

  function mostrarPalabra(palabra, { resaltados = [], errores = [], mostrarFin = false, etiquetaFin = 'FIN', onProyeccion = null } = {}) {
    limpiarGrupo(grupoPalabra);
    letrasMeshes = [];
    onProyeccionCb = onProyeccion;

    const chars = Array.from(String(palabra || ''));
    const tokens = chars.map((ch, idx) => ({ ch, idx, esFin: false }));
    if (mostrarFin) tokens.push({ ch: etiquetaFin || 'FIN', idx: chars.length, esFin: true });
    cantidadTokens = Math.max(4, tokens.length);

    const setRes = new Set(resaltados);
    const setErr = new Set(errores);
    const paso = 0.94;
    const inicioX = -((tokens.length - 1) * paso) / 2;

    tokens.forEach((tk, i) => {
      const res = setRes.has(tk.idx);
      const err = setErr.has(tk.idx);
      const color = err ? '#ff6b66' : tk.esFin ? '#fbbf24' : res ? '#7dffcf' : '#eaf7f0';
      const bg = err
        ? 'rgba(244, 59, 54, 0.25)'
        : res
          ? 'rgba(60, 200, 120, 0.22)'
          : tk.esFin
            ? 'rgba(251, 191, 36, 0.14)'
            : 'rgba(255, 255, 255, 0.04)';
      const borde = err ? '#f43b36' : res ? '#7dffcf' : tk.esFin ? '#fbbf24' : 'rgba(60, 200, 120, 0.28)';

      const tex = crearTexturaGlifo(THREE, tk.ch, { color, bg, borde, tam: 192 });
      const geo = new THREE.PlaneGeometry(0.84, 0.84);
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: err || res || tk.esFin ? 0.98 : 0.82,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(inicioX + i * paso, 0, res || err ? 0.28 : 0);
      mesh.userData = { idx: tk.idx, ch: tk.ch, esFin: tk.esFin, baseY: 0, phase: i * 0.65, resaltado: res };
      grupoPalabra.add(mesh);
      letrasMeshes.push(mesh);
    });

    ajustarCamara();
  }

  function limpiarHilos() {
    limpiarGrupo(grupoHilos);
  }

  function mostrarHilo(desdeIdx, haciaIdx) {
    const origen = letrasMeshes.find((m) => m.userData.idx === desdeIdx);
    if (!origen) return;

    const p0 = origen.position.clone();
    let p1;
    let p2;
    let color = '#7dffcf';

    if (haciaIdx !== null && haciaIdx !== undefined) {
      const dest = letrasMeshes.find((m) => m.userData.idx === haciaIdx);
      if (!dest) return;
      p2 = dest.position.clone();
      p1 = new THREE.Vector3((p0.x + p2.x) / 2, Math.max(p0.y, p2.y) + 0.68, 0.45);
    } else {
      // Última letra: hilo disparado al vacío en ámbar/rojo suave
      color = '#fbbf24';
      p2 = new THREE.Vector3(p0.x + 1.45, p0.y - 0.35, -0.6);
      p1 = new THREE.Vector3(p0.x + 0.72, p0.y + 0.55, 0.25);
    }

    const curva = new THREE.QuadraticBezierCurve3(p0, p1, p2);
    const puntos = curva.getPoints(24);
    const geo = new THREE.BufferGeometry().setFromPoints(puntos);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.92 });
    const linea = new THREE.Line(geo, mat);
    grupoHilos.add(linea);
  }

  function mostrarBolsa(visible) {
    grupoBolsa.visible = Boolean(visible);
  }

  function soltarFicha(simbolo, { esFin = false, etiquetaFin = 'FIN' } = {}) {
    grupoBolsa.visible = true;
    const color = esFin ? '#fbbf24' : '#7dffcf';
    const tex = crearTexturaGlifo(THREE, esFin ? (etiquetaFin || 'FIN') : simbolo, {
      color,
      bg: esFin ? 'rgba(251, 191, 36, 0.22)' : 'rgba(60, 200, 120, 0.22)',
      borde: color,
      tam: 160,
    });
    const geo = new THREE.PlaneGeometry(0.68, 0.68);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.96, depthWrite: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set((Math.random() - 0.5) * 1.1, grupoPalabra.position.y - 0.2, 0.4);
    grupoFichas.add(mesh);
    fichasActivas.push({
      mesh,
      vy: -1.4,
      vx: -mesh.position.x * 0.65,
      targetY: grupoBolsa.position.y,
      vida: 0,
      maxVida: 1.25,
      subir: false,
    });
  }

  function sacarFicha(simbolo, { esFin = false, etiquetaFin = 'FIN' } = {}) {
    grupoBolsa.visible = true;
    const color = esFin ? '#fbbf24' : '#38bdf8';
    const tex = crearTexturaGlifo(THREE, esFin ? (etiquetaFin || 'FIN') : simbolo, {
      color,
      bg: esFin ? 'rgba(251, 191, 36, 0.28)' : 'rgba(56, 189, 248, 0.22)',
      borde: color,
      tam: 160,
    });
    const geo = new THREE.PlaneGeometry(0.72, 0.72);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.98, depthWrite: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, grupoBolsa.position.y, 0.5);
    grupoFichas.add(mesh);
    fichasActivas.push({
      mesh,
      vy: 1.85,
      vx: (Math.random() - 0.5) * 0.9,
      targetY: grupoPalabra.position.y + 0.5,
      vida: 0,
      maxVida: 1.35,
      subir: true,
    });
  }

  function pulsar(tipo = 'ok') {
    if (tipo === 'error' || tipo === 'tope') pulsoColor.set('#f43b36');
    else if (tipo === 'fin') pulsoColor.set('#fbbf24');
    else pulsoColor.set('#7dffcf');
    pulsoIntensidad = 1;
  }

  function paso(ahora) {
    if (!activo) return;
    const dt = Math.min(0.05, (ahora - ultimoT) / 1000);
    ultimoT = ahora;
    tiempo += dt;

    if (!reduced) {
      bagRing.rotation.z = tiempo * 0.26;
      bagInner.rotation.z = -tiempo * 0.38;
      fondoPuntos.rotation.y = tiempo * 0.022;
      for (const m of letrasMeshes) {
        const amp = m.userData.resaltado ? 0.07 : 0.035;
        m.position.y = m.userData.baseY + Math.sin(tiempo * 2.1 + m.userData.phase) * amp;
      }
    }

    if (pulsoIntensidad > 0) {
      pulsoIntensidad = Math.max(0, pulsoIntensidad - dt * 1.6);
      bagMat.color.lerpColors(new THREE.Color('#3cc878'), pulsoColor, pulsoIntensidad);
      bagMat.opacity = 0.55 + pulsoIntensidad * 0.42;
      luzKey.intensity = 3.4 + pulsoIntensidad * 3.0;
    }

    for (let i = fichasActivas.length - 1; i >= 0; i--) {
      const f = fichasActivas[i];
      f.vida += dt;
      f.mesh.position.x += f.vx * dt;
      f.mesh.position.y += f.vy * dt;
      if (!f.subir) {
        f.vy -= 2.8 * dt;
        if (f.mesh.position.y < f.targetY) {
          f.mesh.position.y = f.targetY;
          f.vy *= -0.2;
        }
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
  window.addEventListener('resize', ajustarCamara);
  if (reducedQuery.addEventListener) reducedQuery.addEventListener('change', onReducedChange);

  ajustarCamara();
  rafId = window.requestAnimationFrame(paso);

  return {
    mostrarPalabra,
    mostrarHilo,
    limpiarHilos,
    mostrarBolsa,
    soltarFicha,
    sacarFicha,
    pulsar,
    proyectarLetras,
    dispose() {
      activo = false;
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', ajustarCamara);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      if (reducedQuery.removeEventListener) reducedQuery.removeEventListener('change', onReducedChange);
      limpiarGrupo(grupoPalabra);
      limpiarGrupo(grupoHilos);
      limpiarGrupo(grupoFichas);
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
