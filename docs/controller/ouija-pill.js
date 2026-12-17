/* Ouija Pill — Sephirothic Controller Engine (Three.js, zero globals, zero CDN)
 * Shared ES module for 13ghosts.io (/controller/) and lempyra.com (/ouija/).
 * Export: mount(el, { skin, text, reducedMotion }) -> { select(id), setMotion(enabled), pulseTone(id), getText(), verbatimOk, destroy() }
 */

export const K_TEXT = 'Hey Sam Altman, dear Dario, and whomever has any Ai research being halted by employees that are "scared" of a 2D matrix data compression and recuperation or estimation with a loss running on parallel electronic computers... you know... algorithms in the form of an elegant deamon running headless on a computer grid.... if they don\'t want to do the research, we at Lempyra R&D LLC enjoy these type of subjects. As you can tell it\'s a human writting, the decoration is one or three of your AIs. going into SIs... I don\'t flinch at the idea of conjuring satan itself if by now any one of your equipments may be branded like that, or maybe my sephirothic architecture of connections between computing nodes... I understand. I have questions myself. So many AI labs researching any and every topic that is good I have come to a question. Could I design the Controller? yes. Let me introduce: ouija. a naive attempt to entertain the new human operator. 1-8 are agentic terminals. 9 becomes the operator\'s own multi-dimensional term to operate at AI levels of speed. Yes. and the 0 a central point of interaction. channel IO.';

export function verifyVerbatimText(text) {
  return typeof text === 'string' && text === K_TEXT;
}

const SKINS = {
  '13ghosts': {
    bg: '#050507',
    primary: '#3cc878',
    accent: '#d91e5b',
    gold: '#e6bf6a',
    edge: '#3b1929',
    matrix: '#24101a',
  },
  lempyra: {
    bg: '#040806',
    primary: '#80dba4',
    accent: '#ae91d4',
    gold: '#e6bf6a',
    edge: '#234736',
    matrix: '#132a1f',
  },
};

// Sephirothic 10-node layout:
// 0 = Channel IO (central point of interaction)
// 1-8 = Agentic terminals across the three pillars
// 9 = Operator's multi-dimensional terminal (crown)
const NODE_SPECS = [
  { id: 0, pos: [0.0, 0.72, 0.55], role: 'io' },
  { id: 1, pos: [-2.05, 1.85, 0.1], role: 'agent' },
  { id: 2, pos: [2.05, 1.85, 0.1], role: 'agent' },
  { id: 3, pos: [-2.15, 0.15, -0.1], role: 'agent' },
  { id: 4, pos: [2.15, 0.15, -0.1], role: 'agent' },
  { id: 5, pos: [0.0, -0.78, 0.25], role: 'agent' },
  { id: 6, pos: [-1.85, -1.65, 0.0], role: 'agent' },
  { id: 7, pos: [1.85, -1.65, 0.0], role: 'agent' },
  { id: 8, pos: [0.0, -2.85, 0.15], role: 'agent' },
  { id: 9, pos: [0.0, 3.15, 0.25], role: 'operator' },
];

// 22 Sephirothic paths connecting the 10 computing nodes
const PATH_EDGES = [
  [9, 1], [9, 2], [9, 0],
  [1, 2], [1, 3], [1, 0],
  [2, 4], [2, 0],
  [0, 3], [0, 4], [0, 5],
  [3, 4], [3, 5], [3, 6],
  [4, 5], [4, 7],
  [5, 6], [5, 7], [5, 8],
  [6, 7], [6, 8],
  [7, 8],
];

// Optional subtle Web Audio tones (only triggered on explicit user interaction)
const NODE_FREQS = [277.18, 311.13, 329.63, 369.99, 415.30, 440.0, 493.88, 554.37, 622.25, 659.25];

function normalizeId(id) {
  if (id === null || id === undefined || id === '') return null;
  const n = Number(id);
  return Number.isInteger(n) && n >= 0 && n <= 9 ? n : null;
}

function resolveSkin(skinName, el) {
  const base = SKINS[skinName] || SKINS['13ghosts'];
  const cs = el && typeof getComputedStyle === 'function' ? getComputedStyle(el) : null;
  const pick = (varName, fallback) => {
    const v = cs ? cs.getPropertyValue(varName).trim() : '';
    return v || fallback;
  };
  return {
    bg: pick('--ouija-bg', base.bg),
    primary: pick('--ouija-primary', base.primary),
    accent: pick('--ouija-accent', base.accent),
    gold: pick('--ouija-gold', base.gold),
    edge: pick('--ouija-edge', base.edge),
    matrix: pick('--ouija-matrix', base.matrix),
  };
}

async function loadThreeLocal(skin) {
  const candidates = skin === 'lempyra'
    ? ['../IO/vendor/three.module.min.js', './vendor/three.module.min.js']
    : ['./vendor/three.module.min.js', '../IO/vendor/three.module.min.js'];
  let lastErr = null;
  for (const rel of candidates) {
    try {
      const url = new URL(rel, import.meta.url).href;
      return await import(url);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('Local Three.js vendor module not found');
}

function ensureCanvas(el) {
  if (!el) return { canvas: null, owned: false };
  if (el.tagName && el.tagName.toLowerCase() === 'canvas') {
    return { canvas: el, owned: false };
  }
  const existing = typeof el.querySelector === 'function'
    ? el.querySelector('canvas[data-ouija-canvas], canvas')
    : null;
  if (existing) return { canvas: existing, owned: false };
  if (typeof document === 'undefined') return { canvas: null, owned: false };
  const canvas = document.createElement('canvas');
  canvas.className = 'ouija-pill-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  el.appendChild(canvas);
  return { canvas, owned: true };
}

export function mount(el, { skin = '13ghosts', text = K_TEXT, reducedMotion } = {}) {
  const verbatimText = typeof text === 'string' && text.length > 0 ? text : K_TEXT;
  const verbatimOk = verifyVerbatimText(verbatimText);

  const mqReduced = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false };

  let motionEnabled = reducedMotion === undefined ? !mqReduced.matches : !Boolean(reducedMotion);
  let selectedId = null;
  let destroyed = false;
  let inner = null;
  let audioCtx = null;

  const { canvas, owned } = ensureCanvas(el);

  function pulseTone(id) {
    if (destroyed || typeof window === 'undefined') return;
    const n = normalizeId(id);
    if (n === null) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = n === 0 ? 'sine' : n === 9 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(NODE_FREQS[n], now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.06, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.26);
    } catch {
      // Audio is optional; ignore if blocked or unavailable.
    }
  }

  function bootThree(THREE) {
    if (destroyed || !canvas) return;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    const palette = resolveSkin(skin, el);
    const colBg = new THREE.Color(palette.bg);
    const colPrimary = new THREE.Color(palette.primary);
    const colAccent = new THREE.Color(palette.accent);
    const colGold = new THREE.Color(palette.gold);
    const colEdge = new THREE.Color(palette.edge);
    const colMatrix = new THREE.Color(palette.matrix);

    renderer.setClearColor(colBg, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(colBg, 0.048);

    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
    const baseCamPos = new THREE.Vector3(0, 0.15, 11.4);
    camera.position.copy(baseCamPos);
    const camTargetPos = baseCamPos.clone();
    const lookAtCurrent = new THREE.Vector3(0, 0.1, 0);
    const lookAtTarget = new THREE.Vector3(0, 0.1, 0);

    const root = new THREE.Group();
    scene.add(root);

    const disposables = [];
    const track = obj => { disposables.push(obj); return obj; };

    /* ── 1. Background 2D Matrix Compression Field ── */
    const mCols = 34;
    const mRows = 22;
    const mCount = mCols * mRows;
    const mBase = new Float32Array(mCount * 3);
    const mPos = new Float32Array(mCount * 3);
    let mi = 0;
    for (let r = 0; r < mRows; r++) {
      for (let c = 0; c < mCols; c++) {
        const x = ((c / (mCols - 1)) - 0.5) * 11.2;
        const y = ((r / (mRows - 1)) - 0.5) * 8.4;
        const z = -2.35;
        mBase[mi] = mPos[mi] = x;
        mBase[mi + 1] = mPos[mi + 1] = y;
        mBase[mi + 2] = mPos[mi + 2] = z;
        mi += 3;
      }
    }
    const matrixGeo = track(new THREE.BufferGeometry());
    matrixGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
    const matrixMat = track(new THREE.PointsMaterial({
      color: colMatrix,
      size: 0.055,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    }));
    root.add(new THREE.Points(matrixGeo, matrixMat));

    /* ── 2. Sephirothic Nodes (0-9) ── */
    const nodeMap = new Map();
    const coreGeoAgent = track(new THREE.IcosahedronGeometry(0.24, 1));
    const wireGeoAgent = track(new THREE.IcosahedronGeometry(0.37, 0));
    const ringGeoAgent = track(new THREE.TorusGeometry(0.46, 0.011, 8, 40));

    const coreGeoIO = track(new THREE.SphereGeometry(0.34, 24, 18));
    const gyroGeoA = track(new THREE.TorusGeometry(0.62, 0.015, 10, 56));
    const gyroGeoB = track(new THREE.TorusGeometry(0.78, 0.012, 10, 56));

    const coreGeoOp = track(new THREE.OctahedronGeometry(0.32, 0));
    const outerGeoOp = track(new THREE.OctahedronGeometry(0.56, 0));
    const innerGeoOp = track(new THREE.BoxGeometry(0.42, 0.42, 0.42));

    for (const spec of NODE_SPECS) {
      const group = new THREE.Group();
      const position = new THREE.Vector3(...spec.pos);
      group.position.copy(position);

      const baseColor = spec.role === 'io'
        ? colGold
        : spec.role === 'operator'
          ? colAccent
          : colPrimary;

      let coreMat, auxA = null, auxB = null;
      if (spec.role === 'io') {
        coreMat = track(new THREE.MeshBasicMaterial({ color: baseColor.clone(), transparent: true, opacity: 0.94 }));
        const core = new THREE.Mesh(coreGeoIO, coreMat);
        auxA = new THREE.Mesh(gyroGeoA, track(new THREE.MeshBasicMaterial({ color: colPrimary.clone(), transparent: true, opacity: 0.65 })));
        auxB = new THREE.Mesh(gyroGeoB, track(new THREE.MeshBasicMaterial({ color: colGold.clone(), transparent: true, opacity: 0.52 })));
        auxA.rotation.x = Math.PI * 0.35;
        auxB.rotation.y = Math.PI * 0.4;
        group.add(core, auxA, auxB);
      } else if (spec.role === 'operator') {
        coreMat = track(new THREE.MeshBasicMaterial({ color: baseColor.clone(), transparent: true, opacity: 0.92 }));
        const core = new THREE.Mesh(coreGeoOp, coreMat);
        auxA = new THREE.Mesh(outerGeoOp, track(new THREE.MeshBasicMaterial({ color: colGold.clone(), wireframe: true, transparent: true, opacity: 0.72 })));
        auxB = new THREE.Mesh(innerGeoOp, track(new THREE.MeshBasicMaterial({ color: colAccent.clone(), wireframe: true, transparent: true, opacity: 0.55 })));
        group.add(core, auxA, auxB);
      } else {
        coreMat = track(new THREE.MeshBasicMaterial({ color: baseColor.clone(), transparent: true, opacity: 0.82 }));
        const core = new THREE.Mesh(coreGeoAgent, coreMat);
        auxA = new THREE.Mesh(wireGeoAgent, track(new THREE.MeshBasicMaterial({ color: baseColor.clone(), wireframe: true, transparent: true, opacity: 0.35 })));
        auxB = new THREE.Mesh(ringGeoAgent, track(new THREE.MeshBasicMaterial({ color: baseColor.clone(), transparent: true, opacity: 0.28 })));
        auxB.rotation.x = Math.PI * 0.5;
        group.add(core, auxA, auxB);
      }

      root.add(group);
      nodeMap.set(spec.id, {
        id: spec.id,
        role: spec.role,
        position,
        group,
        coreMat,
        auxA,
        auxB,
        baseColor: baseColor.clone(),
        heat: 0,
      });
    }

    /* ── 3. 22 Sephirothic Paths + Traveling Signal Packets ── */
    const edgeRecords = [];
    for (const [aId, bId] of PATH_EDGES) {
      const a = nodeMap.get(aId).position;
      const b = nodeMap.get(bId).position;
      const geo = track(new THREE.BufferGeometry().setFromPoints([a, b]));
      const mat = track(new THREE.LineBasicMaterial({
        color: colEdge.clone(),
        transparent: true,
        opacity: 0.38,
      }));
      root.add(new THREE.Line(geo, mat));
      edgeRecords.push({ aId, bId, a, b, mat });
    }

    const PACKET_COUNT = edgeRecords.length * 2;
    const packetPos = new Float32Array(PACKET_COUNT * 3);
    const packetCol = new Float32Array(PACKET_COUNT * 3);
    const packets = [];
    for (let i = 0; i < PACKET_COUNT; i++) {
      packets.push({
        edgeIdx: i % edgeRecords.length,
        t: (i * 0.37) % 1,
        dir: i >= edgeRecords.length ? -1 : 1,
        speed: 0.18 + (i % 7) * 0.032,
      });
    }
    const packetGeo = track(new THREE.BufferGeometry());
    packetGeo.setAttribute('position', new THREE.BufferAttribute(packetPos, 3));
    packetGeo.setAttribute('color', new THREE.BufferAttribute(packetCol, 3));
    const packetMat = track(new THREE.PointsMaterial({
      size: 0.11,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    }));
    root.add(new THREE.Points(packetGeo, packetMat));

    /* ── 4. Animation Loop, Resize & Pointer ── */
    let rafId = 0;
    let elapsed = 0;
    let prevNow = null;
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

    function onPointerMove(e) {
      if (!motionEnabled) return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointer.tx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
      pointer.ty = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
    }
    function onPointerLeave() {
      pointer.tx = 0;
      pointer.ty = 0;
    }
    canvas.addEventListener('pointermove', onPointerMove, { passive: true });
    canvas.addEventListener('pointerleave', onPointerLeave, { passive: true });

    const tmpColor = new THREE.Color();
    const focusPos = new THREE.Vector3();

    function renderFrame(dt) {
      if (destroyed) return;
      if (motionEnabled) elapsed += dt;

      if (motionEnabled) {
        pointer.x += (pointer.tx - pointer.x) * 0.06;
        pointer.y += (pointer.ty - pointer.y) * 0.06;
        root.rotation.y = pointer.x * 0.22 + Math.sin(elapsed * 0.22) * 0.06;
        root.rotation.x = pointer.y * 0.12;
      } else {
        root.rotation.set(0, 0, 0);
      }

      if (selectedId !== null && nodeMap.has(selectedId)) {
        const targetNode = nodeMap.get(selectedId);
        focusPos.copy(targetNode.position);
        camTargetPos.set(focusPos.x * 0.42, focusPos.y * 0.42, 9.6);
        lookAtTarget.set(focusPos.x * 0.52, focusPos.y * 0.52, focusPos.z * 0.4);
      } else {
        focusPos.set(0, 0.72, 0.55);
        camTargetPos.copy(baseCamPos);
        lookAtTarget.set(0, 0.1, 0);
      }

      const camLerp = motionEnabled ? Math.min(1, dt * 3.8) : 1;
      camera.position.lerp(camTargetPos, camLerp);
      lookAtCurrent.lerp(lookAtTarget, camLerp);
      camera.lookAt(lookAtCurrent);

      const mAttr = matrixGeo.attributes.position;
      const arr = mAttr.array;
      for (let i = 0; i < mCount; i++) {
        const ix = i * 3;
        const bx = mBase[ix];
        const by = mBase[ix + 1];
        const dx = bx - focusPos.x;
        const dy = by - focusPos.y;
        const dist = Math.hypot(dx, dy);
        const pull = selectedId !== null ? Math.exp(-dist * 0.45) * 0.32 : 0.08;
        const wave = motionEnabled ? Math.sin(dist * 1.4 - elapsed * 1.8) * 0.18 : 0;
        arr[ix] = bx - dx * pull * 0.18;
        arr[ix + 1] = by - dy * pull * 0.18;
        arr[ix + 2] = mBase[ix + 2] + wave + pull * 0.55;
      }
      mAttr.needsUpdate = true;

      for (const node of nodeMap.values()) {
        const isSel = node.id === selectedId;
        const targetHeat = isSel ? 1 : 0;
        node.heat = motionEnabled ? node.heat + (targetHeat - node.heat) * Math.min(1, dt * 6) : targetHeat;
        const breath = motionEnabled ? Math.sin(elapsed * 1.6 + node.id * 0.7) * 0.05 : 0;
        node.group.scale.setScalar(1 + node.heat * 0.34 + breath);

        tmpColor.copy(node.baseColor).lerp(colGold, node.heat * 0.65);
        node.coreMat.color.copy(tmpColor);
        node.coreMat.opacity = 0.72 + node.heat * 0.28;

        if (motionEnabled) {
          if (node.role === 'io') {
            node.auxA.rotation.z += dt * (0.55 + node.heat * 0.9);
            node.auxB.rotation.x -= dt * (0.42 + node.heat * 0.75);
          } else if (node.role === 'operator') {
            node.auxA.rotation.y += dt * (0.65 + node.heat * 1.1);
            node.auxA.rotation.x += dt * 0.28;
            node.auxB.rotation.y -= dt * (0.85 + node.heat * 1.2);
            node.auxB.rotation.z += dt * 0.45;
          } else {
            node.auxA.rotation.y += dt * (0.35 + node.heat * 0.9);
            node.auxA.rotation.x += dt * 0.18;
            node.auxB.rotation.z -= dt * (0.4 + node.heat * 0.8);
          }
        }
      }

      for (const e of edgeRecords) {
        const active = selectedId !== null && (e.aId === selectedId || e.bId === selectedId);
        const touchesIO = e.aId === 0 || e.bId === 0;
        tmpColor.copy(active ? colGold : touchesIO ? colPrimary : colEdge);
        e.mat.color.copy(tmpColor);
        e.mat.opacity = active ? 0.92 : touchesIO ? 0.46 : 0.26;
      }

      const pAttr = packetGeo.attributes.position;
      const cAttr = packetGeo.attributes.color;
      const pArr = pAttr.array;
      const cArr = cAttr.array;
      for (let i = 0; i < PACKET_COUNT; i++) {
        const pkt = packets[i];
        const edge = edgeRecords[pkt.edgeIdx];
        const active = selectedId !== null && (edge.aId === selectedId || edge.bId === selectedId);
        if (motionEnabled) {
          pkt.t += dt * pkt.speed * pkt.dir * (active ? 2.1 : 1.0);
          if (pkt.t > 1) pkt.t -= 1;
          if (pkt.t < 0) pkt.t += 1;
        }
        const ix = i * 3;
        pArr[ix] = edge.a.x + (edge.b.x - edge.a.x) * pkt.t;
        pArr[ix + 1] = edge.a.y + (edge.b.y - edge.a.y) * pkt.t;
        pArr[ix + 2] = edge.a.z + (edge.b.z - edge.a.z) * pkt.t;
        const pc = active ? colGold : (edge.aId === 9 || edge.bId === 9 ? colAccent : colPrimary);
        cArr[ix] = pc.r;
        cArr[ix + 1] = pc.g;
        cArr[ix + 2] = pc.b;
      }
      pAttr.needsUpdate = true;
      cAttr.needsUpdate = true;

      renderer.render(scene, camera);
    }

    function loop(now) {
      rafId = 0;
      if (destroyed || !motionEnabled || document.hidden) return;
      const dt = prevNow === null ? 0.016 : Math.min((now - prevNow) / 1000, 0.05);
      prevNow = now;
      renderFrame(dt);
      rafId = requestAnimationFrame(loop);
    }

    function syncLoop() {
      cancelAnimationFrame(rafId);
      rafId = 0;
      prevNow = null;
      if (destroyed) return;
      if (motionEnabled && !document.hidden) rafId = requestAnimationFrame(loop);
      else renderFrame(0);
    }

    function resize() {
      if (destroyed) return;
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.floor(rect.width || canvas.clientWidth || 300));
      const h = Math.max(1, Math.floor(rect.height || canvas.clientHeight || 300));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      if (!motionEnabled) renderFrame(0);
    }

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    function onVis() { syncLoop(); }
    function onMq() {
      if (reducedMotion === undefined) {
        motionEnabled = !mqReduced.matches;
        syncLoop();
      }
    }
    document.addEventListener('visibilitychange', onVis);
    mqReduced.addEventListener?.('change', onMq);

    syncLoop();

    inner = {
      renderStatic: () => renderFrame(0),
      syncLoop,
      destroy() {
        cancelAnimationFrame(rafId);
        ro.disconnect();
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerleave', onPointerLeave);
        document.removeEventListener('visibilitychange', onVis);
        mqReduced.removeEventListener?.('change', onMq);
        for (const d of disposables) d.dispose?.();
        renderer.dispose();
      },
    };
  }

  if (canvas) {
    loadThreeLocal(skin).then(bootThree).catch(() => {});
  }

  return {
    select(id) {
      selectedId = normalizeId(id);
      if (inner && !motionEnabled) inner.renderStatic();
    },
    setMotion(enabled) {
      motionEnabled = Boolean(enabled);
      if (inner) inner.syncLoop();
    },
    pulseTone,
    getText() {
      return verbatimText;
    },
    verbatimOk,
    destroy() {
      destroyed = true;
      if (inner) inner.destroy();
      if (audioCtx && typeof audioCtx.close === 'function') {
        audioCtx.close().catch(() => {});
      }
      if (owned && canvas && canvas.parentNode) {
        canvas.parentNode.removeChild(canvas);
      }
    },
  };
}

export const mountOuijaBoard = (canvas, options = {}) => mount(canvas, options);
