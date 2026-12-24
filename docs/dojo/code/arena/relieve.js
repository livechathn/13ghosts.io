/**
 * Relieve three.js de la matriz de atención: una barra por par (i, j).
 * Se dibuja solo cuando cambian los datos, el tamaño o el giro; no hay lazo permanente.
 */
export async function crearRelieve(caja, { alElegir, alPerder }) {
  const THREE = await import(new URL('../../../board/vendor/three.module.min.js', import.meta.url).href);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.5 : 2));
  renderer.domElement.setAttribute('aria-hidden', 'true');
  caja.replaceChildren(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight('#ffffff', '#1a1720', 1.5));
  const sol = new THREE.DirectionalLight('#ffffff', 2.2);
  sol.position.set(-5, 10, 4);
  scene.add(sol);
  const grupo = new THREE.Group();
  scene.add(grupo);

  const geo = new THREE.BoxGeometry(0.86, 1, 0.86).translate(0, 0.5, 0);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.65 });
  const letraGeo = new THREE.PlaneGeometry(0.9, 0.9).rotateX(-Math.PI / 2);
  let barras = null;
  let letras = [];
  let n = 0;
  let clave = '';
  let giro = 0.5;
  let pedido = 0;
  let vivo = true;

  const pedir = () => { if (vivo && !pedido) pedido = requestAnimationFrame(() => { pedido = 0; dibujar(); }); };

  function dibujar() {
    const w = caja.clientWidth;
    const h = caja.clientHeight;
    if (!w || !h || !n) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const medio = Math.tan(THREE.MathUtils.degToRad(16)) * Math.min(1, camera.aspect);
    const dist = ((n + 2) * 0.54) / medio;
    camera.position.set(Math.sin(giro) * dist * 0.62, dist * 0.78, Math.cos(giro) * dist * 0.62);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }

  function quitarLetras() {
    for (const l of letras) { l.material.map.dispose(); l.material.dispose(); grupo.remove(l); }
    letras = [];
  }

  function letra(texto, x, z) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const k = c.getContext('2d');
    k.fillStyle = '#b3adba';
    k.font = '44px ui-monospace, Menlo, monospace';
    k.textAlign = 'center';
    k.textBaseline = 'middle';
    k.fillText(texto, 32, 34);
    const m = new THREE.Mesh(letraGeo, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true }));
    m.position.set(x, 0, z);
    grupo.add(m);
    letras.push(m);
  }

  const mtx = new THREE.Matrix4();
  const color = new THREE.Color();
  const bajo = new THREE.Color('#173324');
  const alto = new THREE.Color('#7fe0a8');

  function poner(simbolos, A, oculta, sel) {
    const k = simbolos.join('');
    if (k !== clave) {
      clave = k;
      n = simbolos.length;
      if (barras) { grupo.remove(barras); barras.dispose(); }
      barras = new THREE.InstancedMesh(geo, mat, n * n);
      grupo.add(barras);
      quitarLetras();
      const o = (n - 1) / 2;
      simbolos.forEach((s, i) => { letra(s, -o - 1.1, i - o); letra(s, i - o, -o - 1.1); });
    }
    const o = (n - 1) / 2;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const v = Number.isFinite(A[i * n + j]) ? A[i * n + j] : 0;
      const no = oculta(i, j);
      const alt = no ? 0.02 : 0.06 + v * n * 0.42;
      mtx.makeScale(1, alt, 1).setPosition(j - o, 0, i - o);
      barras.setMatrixAt(i * n + j, mtx);
      if (no) color.set('#1a1720');
      else color.copy(bajo).lerp(alto, Math.sqrt(v));
      if (i === sel && !no) color.lerp(new THREE.Color('#ffffff'), 0.35);
      barras.setColorAt(i * n + j, color);
    }
    barras.instanceMatrix.needsUpdate = true;
    barras.instanceColor.needsUpdate = true;
    barras.computeBoundingSphere();
    pedir();
  }

  // Arrastrar gira; tocar elige la fila.
  const rayo = new THREE.Raycaster();
  let toque = null;
  const lienzo = renderer.domElement;
  lienzo.addEventListener('pointerdown', (e) => { toque = { x: e.clientX, g: giro, movio: false }; lienzo.setPointerCapture(e.pointerId); });
  lienzo.addEventListener('pointermove', (e) => {
    if (!toque) return;
    const dx = e.clientX - toque.x;
    if (Math.abs(dx) > 5) toque.movio = true;
    if (toque.movio) { giro = Math.max(-0.9, Math.min(0.9, toque.g - dx * 0.006)); pedir(); }
  });
  lienzo.addEventListener('pointercancel', () => { toque = null; });
  lienzo.addEventListener('pointerup', (e) => {
    if (toque && !toque.movio && barras) {
      const r = lienzo.getBoundingClientRect();
      rayo.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
      const hit = rayo.intersectObject(barras)[0];
      if (hit) alElegir(Math.floor(hit.instanceId / n));
    }
    toque = null;
  });
  lienzo.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (vivo) alPerder(); });
  const ojo = new ResizeObserver(pedir);
  ojo.observe(caja);

  return {
    poner,
    cerrar() {
      vivo = false;
      cancelAnimationFrame(pedido);
      ojo.disconnect();
      quitarLetras();
      barras?.dispose();
      geo.dispose();
      mat.dispose();
      letraGeo.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      caja.replaceChildren();
    },
  };
}
