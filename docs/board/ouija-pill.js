/* Ouija Pill v3 — Scroll-Driven Arcane Box & Living Sephirothic Controller (Three.js + GLSL)
 * Shared ES module for 13ghosts.io (/controller/) and lempyra.com (/ouija/).
 * Zero globals · zero CDN · native scroll only (no wheel hijacking) · 1 draw call glyph field
 * Mobile-adaptive particle budget + DPR <= 1.5 on mobile · IO/visibility/context-lost safe
 * Export: mount(el, { skin, text, reducedMotion }) -> { setProgress(t), select(id), ignite(stage), setMotion(enabled), pulseTone(id), getText(), getStage(), getState(), verbatimOk, destroy() }
 */

export const K_TEXT = 'Hey Sam Altman, dear Dario, and whomever has any Ai research being halted by employees that are "scared" of a 2D matrix data compression and recuperation or estimation with a loss running on parallel electronic computers... you know... algorithms in the form of an elegant deamon running headless on a computer grid.... if they don\'t want to do the research, we at Lempyra R&D LLC enjoy these type of subjects. As you can tell it\'s a human writting, the decoration is one or three of your AIs. going into SIs... I don\'t flinch at the idea of conjuring satan itself if by now any one of your equipments may be branded like that, or maybe my sephirothic architecture of connections between computing nodes... I understand. I have questions myself. So many AI labs researching any and every topic that is good I have come to a question. Could I design the Controller? yes. Let me introduce: ouija. a naive attempt to entertain the new human operator. 1-8 are agentic terminals. 9 becomes the operator\'s own multi-dimensional term to operate at AI levels of speed. Yes. and the 0 a central point of interaction. channel IO.';

export function verifyVerbatimText(text) {
  return typeof text === 'string' && text === K_TEXT;
}

const SKINS = {
  '13ghosts': {
    bg: '#050407',
    primary: '#3cc878',
    accent: '#e01b5e',
    fire: '#ff6a1a',
    gold: '#ffd27a',
    edge: '#5a1834',
    box: '#0e0a12',
  },
  lempyra: {
    bg: '#040806',
    primary: '#7ee0a8',
    accent: '#b494df',
    fire: '#ff8a2b',
    gold: '#ffe08a',
    edge: '#23523d',
    box: '#08110c',
  },
};

// Canonical Ouija number order (K's rule: 1-9 first, 0 Channel IO at the end as climax)
export const NODE_ORDER = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0];

// 3-plane Z depth Sephirothic layout ordered strictly 1-8 -> 9 -> 0 (climax last):
// 1-8 = Agentic terminals staggered across 3 pillars
// 9 = Operator's multi-dimensional terminal (forward crown)
// 0 = Channel IO (central hearth, awakens last at climax)
const NODE_SPECS = [
  { id: 1, pos: [-2.25, 1.95, 0.35], role: 'agent', order: 0.06 },
  { id: 2, pos: [2.25, 1.95, -0.35], role: 'agent', order: 0.15 },
  { id: 3, pos: [-2.45, 0.12, -0.65], role: 'agent', order: 0.24 },
  { id: 4, pos: [2.45, 0.12, 0.45], role: 'agent', order: 0.33 },
  { id: 5, pos: [0.0, -0.92, 0.65], role: 'agent', order: 0.42 },
  { id: 6, pos: [-1.95, -1.85, 0.2], role: 'agent', order: 0.51 },
  { id: 7, pos: [1.95, -1.85, -0.55], role: 'agent', order: 0.60 },
  { id: 8, pos: [0.0, -3.05, -0.15], role: 'agent', order: 0.69 },
  { id: 9, pos: [0.0, 3.25, 1.05], role: 'operator', order: 0.80 },
  { id: 0, pos: [0.0, 0.58, 1.25], role: 'io', order: 0.94 },
];

// 22 Sephirothic paths ordered strictly 1-8 -> 9 -> converging into 0 (Channel IO) at the end
const PATH_EDGES = [
  [1, 2], [1, 3], [2, 4],
  [3, 4], [3, 5], [4, 5],
  [3, 6], [4, 7], [5, 6], [5, 7],
  [6, 7], [5, 8], [6, 8], [7, 8],
  [1, 9], [2, 9],
  [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [9, 0],
];

const NODE_FREQS = [277.18, 311.13, 329.63, 369.99, 415.30, 440.0, 493.88, 554.37, 622.25, 659.25];

const STAGE_LEVELS = {
  embers: 0.12,
  ouija: 0.84,
  full: 1.0,
};

function clamp01(v) {
  const n = Number(v);
  if (Number.isNaN(n)) return 0;
  if (n <= 0) return 0;
  if (n >= 1) return 1;
  return n;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function phaseForProgress(t) {
  if (t < 0.22) return 'box';
  if (t < 0.55) return 'unfold';
  if (t < 0.82) return 'ignite';
  return 'io';
}

function normalizeStage(stage) {
  if (stage === 0 || stage === '0' || stage === 'embers' || stage === 'idle') return 'embers';
  if (stage === 1 || stage === '1' || stage === 'ouija' || stage === 'paths' || stage === 'intro') return 'ouija';
  if (stage === 2 || stage === '2' || stage === 'full' || stage === 'complete' || stage === 'done') return 'full';
  return null;
}

function normalizeId(id) {
  if (id === null || id === undefined || id === '') return null;
  const n = Number(id);
  return Number.isInteger(n) && n >= 0 && n <= 9 ? n : null;
}

function isMobileBudget() {
  if (typeof window === 'undefined') return false;
  const narrow = window.innerWidth > 0 && window.innerWidth < 768;
  const lowCores = typeof navigator !== 'undefined' && navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4;
  return Boolean(narrow || lowCores);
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
    fire: pick('--ouija-fire', base.fire),
    gold: pick('--ouija-gold', base.gold),
    edge: pick('--ouija-edge', base.edge),
    box: pick('--ouija-box', base.box),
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

function buildGlyphAtlas(THREE) {
  const glyphs = [...'0123456789λ∑◈◉†‡§ΩΔ∇∞⊗⊕<>{}[]*:+~^•|/\\='];
  const cols = 8;
  const rows = Math.ceil(glyphs.length / cols);
  const tile = 96;
  const canvas = document.createElement('canvas');
  canvas.width = cols * tile;
  canvas.height = rows * tile;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  glyphs.forEach((ch, i) => {
    const cx = (i % cols + 0.5) * tile;
    const cy = (Math.floor(i / cols) + 0.52) * tile;
    ctx.fillStyle = '#ffffff';
    ctx.font = i < 10
      ? '700 66px Georgia, "Times New Roman", serif'
      : '600 54px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillText(ch, cx, cy);
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  texture.needsUpdate = true;
  return { texture, cols, rows, count: glyphs.length };
}

export function mount(el, { skin = '13ghosts', text = K_TEXT, reducedMotion } = {}) {
  const verbatimText = typeof text === 'string' && text.length > 0 ? text : K_TEXT;
  const verbatimOk = verifyVerbatimText(verbatimText);

  const mqReduced = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false };

  let motionEnabled = reducedMotion === undefined ? !mqReduced.matches : !Boolean(reducedMotion);
  let selectedId = null;
  let stageName = motionEnabled ? 'embers' : 'full';
  let scrollDriven = false;
  let progressTarget = motionEnabled ? 0 : 1;
  let maxTextProgress = motionEnabled ? 0 : 1;
  let manualIgniteCalled = false;
  let destroyed = false;
  let inner = null;
  let audioCtx = null;

  const { canvas, owned } = ensureCanvas(el);

  function computeStateSnapshot(t) {
    if (!motionEnabled) {
      return {
        progress: 1,
        phase: 'io',
        textProgress: 1,
        interactive: true,
        textDim: 0,
      };
    }
    const clamped = clamp01(t);
    const rawText = clamp01((clamped - 0.18) / (0.76 - 0.18));
    if (rawText > maxTextProgress) maxTextProgress = rawText;
    // Soft readability dim behind K's text in [0.16, 0.78], restores full brilliance for IO climax
    const textBand = smoothstep(0.16, 0.28, clamped) * (1 - smoothstep(0.68, 0.80, clamped));
    return {
      progress: clamped,
      phase: phaseForProgress(clamped),
      textProgress: maxTextProgress,
      interactive: clamped >= 0.78,
      textDim: Number((textBand * 0.52).toFixed(3)),
    };
  }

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
      gain.gain.linearRampToValueAtTime(0.065, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    } catch {
      // Optional audio; ignore if blocked.
    }
  }

  function bootThree(THREE) {
    if (destroyed || !canvas) return;
    const mobile = isMobileBudget();
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: !mobile,
        alpha: true,
        powerPreference: mobile ? 'low-power' : 'high-performance',
      });
    } catch {
      return;
    }

    const dprCap = mobile ? 1.5 : 1.75;
    const palette = resolveSkin(skin, el);
    const colBg = new THREE.Color(palette.bg);
    const colPrimary = new THREE.Color(palette.primary);
    const colAccent = new THREE.Color(palette.accent);
    const colFire = new THREE.Color(palette.fire);
    const colGold = new THREE.Color(palette.gold);
    const colEdge = new THREE.Color(palette.edge);
    const colBox = new THREE.Color(palette.box);

    renderer.setClearColor(colBg, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(colBg, 0.052);

    const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 80);
    const camTargetPos = new THREE.Vector3(0, 0.25, 11.2);
    camera.position.copy(camTargetPos);
    const lookAtCurrent = new THREE.Vector3(0, 0.15, 0.25);
    const lookAtTarget = new THREE.Vector3(0, 0.15, 0.25);

    const root = new THREE.Group();
    scene.add(root);

    const disposables = [];
    const track = obj => { disposables.push(obj); return obj; };

    const atlas = buildGlyphAtlas(THREE);
    track(atlas.texture);

    const nodePositions = new Map(NODE_SPECS.map(s => [s.id, new THREE.Vector3(...s.pos)]));
    const focusVec = new THREE.Vector3(0, 0.15, 0.2);

    /* ── 0. ARCANE CASE DOORS (open cleanly during t = 0..0.22, dissolve by 0.42) ── */
    const boxGroup = new THREE.Group();
    boxGroup.position.set(0, 0.15, 2.75);
    root.add(boxGroup);

    const doorUniforms = {
      uTime: { value: 0 },
      uOpen: { value: motionEnabled ? 0 : 1 },
      uOpacity: { value: motionEnabled ? 1 : 0 },
      uBoxCol: { value: colBox.clone() },
      uGold: { value: colGold.clone() },
      uFire: { value: colFire.clone() },
      uPrimary: { value: colPrimary.clone() },
    };

    const makeDoorMat = sideSign => track(new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        ...doorUniforms,
        uSide: { value: sideSign },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime, uOpen, uOpacity, uSide;
        uniform vec3 uBoxCol, uGold, uFire, uPrimary;
        varying vec2 vUv;
        void main() {
          if (uOpacity < 0.01) discard;
          // Seam lies at u = 1.0 for left leaf (uSide < 0), u = 0.0 for right leaf (uSide > 0)
          float seamDist = uSide < 0.0 ? (1.0 - vUv.x) : vUv.x;
          float border = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
          float frameLine = smoothstep(0.032, 0.012, abs(border - 0.055));
          float innerGrid = smoothstep(0.014, 0.002, abs(fract(vUv.y * 7.0) - 0.5)) * smoothstep(0.08, 0.25, seamDist) * 0.18;
          float sigilArc = smoothstep(0.016, 0.003, abs(length(vec2(seamDist, (vUv.y - 0.5) * 1.6)) - 0.38));

          float seamGlow = exp(-seamDist * 14.0) * (0.45 + 0.55 * sin(uTime * 2.8) * 0.25 + uOpen * 1.4);
          vec3 col = uBoxCol + uPrimary * innerGrid + uGold * (frameLine * 0.48 + sigilArc * 0.65) + mix(uFire, uGold, 0.45) * seamGlow;
          float alpha = clamp((0.92 + frameLine * 0.08) * uOpacity, 0.0, 1.0);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    }));

    const leafW = 3.5;
    const leafH = 7.4;
    const leftGeo = track(new THREE.PlaneGeometry(leafW, leafH));
    leftGeo.translate(leafW * 0.5, 0, 0);
    const rightGeo = track(new THREE.PlaneGeometry(leafW, leafH));
    rightGeo.translate(-leafW * 0.5, 0, 0);

    const leftHinge = new THREE.Group();
    leftHinge.position.set(-leafW, 0, 0);
    leftHinge.add(new THREE.Mesh(leftGeo, makeDoorMat(-1)));

    const rightHinge = new THREE.Group();
    rightHinge.position.set(leafW, 0, 0);
    rightHinge.add(new THREE.Mesh(rightGeo, makeDoorMat(1)));

    boxGroup.add(leftHinge, rightHinge);

    /* ── 1. SINGLE DRAW CALL GLYPH FIELD (mobile-adaptive budget: 560 mobile / 1200 desktop) ── */
    const MATRIX_N = mobile ? 200 : 460;
    const PATH_N = mobile ? 180 : 400;
    const CORONA_N = mobile ? 100 : 220;
    const DUST_N = mobile ? 80 : 120;
    const TOTAL_GLYPHS = MATRIX_N + PATH_N + CORONA_N + DUST_N;

    const gPos = new Float32Array(TOTAL_GLYPHS * 3);
    const gGlyph = new Float32Array(TOTAL_GLYPHS);
    const gSeed = new Float32Array(TOTAL_GLYPHS);
    const gOrder = new Float32Array(TOTAL_GLYPHS);
    const gKind = new Float32Array(TOTAL_GLYPHS); // 0=matrix, 1=path, 2=corona, 3=box dust/embers

    let ptrIdx = 0;
    let rng = 13379;
    const rand = () => {
      rng = (rng * 16807) % 2147483647;
      return (rng - 1) / 2147483646;
    };

    const mCols = mobile ? 20 : 23;
    const mRows = Math.ceil(MATRIX_N / mCols);
    for (let i = 0; i < MATRIX_N; i++) {
      const col = i % mCols;
      const row = Math.floor(i / mCols);
      gPos[ptrIdx * 3] = ((col / Math.max(1, mCols - 1)) - 0.5) * 13.5 + (rand() - 0.5) * 0.3;
      gPos[ptrIdx * 3 + 1] = ((row / Math.max(1, mRows - 1)) - 0.5) * 9.8 + (rand() - 0.5) * 0.3;
      gPos[ptrIdx * 3 + 2] = -4.2 + rand() * 2.1;
      gGlyph[ptrIdx] = 10 + Math.floor(rand() * (atlas.count - 10));
      gSeed[ptrIdx] = rand();
      gOrder[ptrIdx] = 0.05 + rand() * 0.85;
      gKind[ptrIdx] = 0;
      ptrIdx++;
    }

    for (let i = 0; i < PATH_N; i++) {
      const edgeIdx = i % PATH_EDGES.length;
      const [aId, bId] = PATH_EDGES[edgeIdx];
      const a = nodePositions.get(aId);
      const b = nodePositions.get(bId);
      const t = rand();
      gPos[ptrIdx * 3] = a.x + (b.x - a.x) * t + (rand() - 0.5) * 0.14;
      gPos[ptrIdx * 3 + 1] = a.y + (b.y - a.y) * t + (rand() - 0.5) * 0.14;
      gPos[ptrIdx * 3 + 2] = a.z + (b.z - a.z) * t + (rand() - 0.5) * 0.14;
      gGlyph[ptrIdx] = 10 + Math.floor(rand() * (atlas.count - 10));
      gSeed[ptrIdx] = rand();
      gOrder[ptrIdx] = (edgeIdx / PATH_EDGES.length) * 0.86 + t * 0.14;
      gKind[ptrIdx] = 1;
      ptrIdx++;
    }

    for (let i = 0; i < CORONA_N; i++) {
      const spec = NODE_SPECS[i % NODE_SPECS.length];
      const ang = rand() * Math.PI * 2;
      const elev = (rand() - 0.5) * Math.PI;
      const r = (spec.role === 'io' ? 0.92 : spec.role === 'operator' ? 1.05 : 0.68) * (0.65 + rand() * 0.55);
      gPos[ptrIdx * 3] = spec.pos[0] + Math.cos(ang) * Math.cos(elev) * r;
      gPos[ptrIdx * 3 + 1] = spec.pos[1] + Math.sin(elev) * r;
      gPos[ptrIdx * 3 + 2] = spec.pos[2] + Math.sin(ang) * Math.cos(elev) * r;
      gGlyph[ptrIdx] = i % 3 === 0 ? spec.id : 10 + Math.floor(rand() * (atlas.count - 10));
      gSeed[ptrIdx] = rand();
      gOrder[ptrIdx] = spec.order;
      gKind[ptrIdx] = 2;
      ptrIdx++;
    }

    // Arcane box opening dust/embers bursting from the seam
    for (let i = 0; i < DUST_N; i++) {
      gPos[ptrIdx * 3] = (rand() - 0.5) * 0.55;
      gPos[ptrIdx * 3 + 1] = (rand() - 0.5) * 6.4;
      gPos[ptrIdx * 3 + 2] = 2.1 + rand() * 0.8;
      gGlyph[ptrIdx] = 10 + Math.floor(rand() * (atlas.count - 10));
      gSeed[ptrIdx] = rand();
      gOrder[ptrIdx] = rand() * 0.25;
      gKind[ptrIdx] = 3;
      ptrIdx++;
    }

    const glyphGeo = track(new THREE.BufferGeometry());
    glyphGeo.setAttribute('position', new THREE.BufferAttribute(gPos, 3));
    glyphGeo.setAttribute('aGlyph', new THREE.BufferAttribute(gGlyph, 1));
    glyphGeo.setAttribute('aSeed', new THREE.BufferAttribute(gSeed, 1));
    glyphGeo.setAttribute('aOrder', new THREE.BufferAttribute(gOrder, 1));
    glyphGeo.setAttribute('aKind', new THREE.BufferAttribute(gKind, 1));

    const glyphUniforms = {
      uAtlas: { value: atlas.texture },
      uCols: { value: atlas.cols },
      uRows: { value: atlas.rows },
      uTime: { value: 0 },
      uIgnite: { value: motionEnabled ? 0.12 : 1.0 },
      uUnfold: { value: motionEnabled ? 0.0 : 1.0 },
      uBoxBurst: { value: 0 },
      uDim: { value: 0 },
      uImpact: { value: 0 },
      uRatio: { value: renderer.getPixelRatio() },
      uFocus: { value: focusVec.clone() },
      uHasFocus: { value: 0 },
      uPrimary: { value: colPrimary.clone() },
      uAccent: { value: colAccent.clone() },
      uFire: { value: colFire.clone() },
      uGold: { value: colGold.clone() },
    };

    const glyphMat = track(new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: glyphUniforms,
      vertexShader: `
        attribute float aGlyph, aSeed, aOrder, aKind;
        uniform float uTime, uIgnite, uUnfold, uBoxBurst, uImpact, uRatio, uHasFocus;
        uniform vec3 uFocus;
        varying float vGlyph, vSeed, vDepth, vFireFront, vLit, vKind, vBurst;
        void main() {
          vec3 p = position;
          float lit = smoothstep(aOrder - 0.12, aOrder + 0.05, uIgnite * 1.12);
          float front = exp(-pow((uIgnite * 1.06 - aOrder) * 11.0, 2.0)) * step(0.02, uIgnite) * step(uIgnite, 0.995);

          if (aKind > 2.5) {
            // Arcane box seam dust & embers bursting outward on open
            float spread = uBoxBurst * (1.2 + aSeed * 3.8);
            p.x += (aSeed - 0.5) * spread * 2.2;
            p.y += uBoxBurst * (0.4 + aSeed * 1.6) + sin(uTime * 1.6 + aSeed * 9.0) * 0.15;
            p.z += uBoxBurst * (0.8 + aSeed * 2.4);
          } else if (aKind < 0.5) {
            float d = length(p.xy - uFocus.xy);
            p.z += sin(d * 1.35 - uTime * 1.7 + aSeed * 6.283) * 0.28 + uImpact * 0.45 * exp(-d * 0.35);
            p.xy -= (p.xy - uFocus.xy) * (0.04 + 0.07 * uHasFocus) * exp(-d * 0.4);
          } else if (aKind < 1.5) {
            p *= mix(0.45, 1.0, uUnfold);
            p.z -= (1.0 - uUnfold) * 1.8;
            float drift = sin(uTime * (1.8 + aSeed * 1.5) + aSeed * 12.56) * 0.08;
            p.y += drift + front * 0.14;
            p.z += cos(uTime * 1.4 + aSeed * 9.0) * 0.09;
          } else {
            p *= mix(0.42, 1.0, uUnfold);
            p.z -= (1.0 - uUnfold) * 1.8;
            float spin = uTime * (0.55 + aSeed * 0.65);
            vec2 off = vec2(cos(spin), sin(spin)) * (0.08 + 0.06 * uImpact);
            p.x += off.x;
            p.z += off.y;
            p.y += sin(uTime * 1.5 + aSeed * 6.283) * 0.07;
          }

          p *= 1.0 + uImpact * 0.045 * (0.4 + aSeed);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;

          float baseSz = aKind > 2.5 ? (95.0 + aSeed * 80.0)
            : aKind < 0.5 ? (76.0 + aSeed * 54.0)
            : aKind < 1.5 ? (86.0 + aSeed * 62.0)
            : (102.0 + aSeed * 70.0);
          float flare = 1.0 + front * 0.95 + uImpact * 0.35;
          gl_PointSize = clamp(uRatio * baseSz * flare / max(1.5, -mv.z), 5.0, 38.0);

          vGlyph = aGlyph;
          vSeed = aSeed;
          vDepth = clamp((p.z + 4.5) / 6.8, 0.0, 1.0);
          vFireFront = front;
          vLit = lit;
          vKind = aKind;
          vBurst = uBoxBurst;
        }
      `,
      fragmentShader: `
        uniform sampler2D uAtlas;
        uniform float uCols, uRows, uTime, uImpact, uDim;
        uniform vec3 uPrimary, uAccent, uFire, uGold;
        varying float vGlyph, vSeed, vDepth, vFireFront, vLit, vKind, vBurst;
        void main() {
          vec2 cell = vec2(mod(vGlyph, uCols), floor(vGlyph / uCols));
          vec2 uv = (cell + gl_PointCoord) / vec2(uCols, uRows);
          float mask = texture2D(uAtlas, uv).a;
          float radial = smoothstep(0.5, 0.08, length(gl_PointCoord - 0.5));
          float shape = max(mask, radial * (0.14 + 0.42 * vFireFront + 0.35 * step(2.5, vKind)));
          if (shape < 0.03) discard;

          vec3 baseCol = vKind > 2.5 ? mix(uFire, uGold, 0.35 + 0.65 * vSeed)
            : vKind < 0.5 ? mix(uPrimary * 0.65, uAccent, vSeed * 0.55)
            : vKind < 1.5 ? mix(uAccent, uFire, 0.45 + 0.45 * vLit)
            : mix(uPrimary, uGold, 0.4 + 0.5 * vSeed);

          vec3 col = mix(baseCol, uFire, vFireFront * 0.85);
          col = mix(col, vec3(1.0, 0.95, 0.82), vFireFront * 0.55 + uImpact * 0.25);

          float flicker = 0.76 + 0.24 * sin(uTime * (2.5 + vSeed * 4.0) + vSeed * 25.0);
          float alpha = shape * (0.14 + 0.72 * vLit) * (0.32 + 0.68 * vDepth) * flicker;
          if (vKind > 2.5) {
            float dustEnv = sin(clamp(vBurst, 0.0, 1.0) * 3.14159);
            alpha = shape * dustEnv * 0.85 * flicker;
          } else if (vKind < 0.5) {
            alpha *= 0.52;
          }
          // Readability attenuation behind K's text during the typing band
          alpha *= (1.0 - uDim);
          gl_FragColor = vec4(col, min(1.0, alpha));
        }
      `,
    }));
    root.add(new THREE.Points(glyphGeo, glyphMat));

    /* ── 2. SINGLE DRAW CALL SEPHIROTHIC FIRE PATHS ── */
    const SEG_STEPS = 12;
    const totalSegVerts = PATH_EDGES.length * SEG_STEPS * 2;
    const pPos = new Float32Array(totalSegVerts * 3);
    const pOrder = new Float32Array(totalSegVerts);
    const pPair = new Float32Array(totalSegVerts * 2);

    let vi = 0;
    PATH_EDGES.forEach(([aId, bId], eIdx) => {
      const a = nodePositions.get(aId);
      const b = nodePositions.get(bId);
      const baseOrd = (eIdx / PATH_EDGES.length) * 0.84;
      for (let s = 0; s < SEG_STEPS; s++) {
        const t0 = s / SEG_STEPS;
        const t1 = (s + 1) / SEG_STEPS;
        for (const t of [t0, t1]) {
          pPos[vi * 3] = a.x + (b.x - a.x) * t;
          pPos[vi * 3 + 1] = a.y + (b.y - a.y) * t;
          pPos[vi * 3 + 2] = a.z + (b.z - a.z) * t;
          pOrder[vi] = baseOrd + t * 0.16;
          pPair[vi * 2] = aId;
          pPair[vi * 2 + 1] = bId;
          vi++;
        }
      }
    });

    const pathsGeo = track(new THREE.BufferGeometry());
    pathsGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    pathsGeo.setAttribute('aOrder', new THREE.BufferAttribute(pOrder, 1));
    pathsGeo.setAttribute('aPair', new THREE.BufferAttribute(pPair, 2));

    const pathUniforms = {
      uTime: { value: 0 },
      uIgnite: { value: motionEnabled ? 0.12 : 1.0 },
      uUnfold: { value: motionEnabled ? 0.0 : 1.0 },
      uDim: { value: 0 },
      uSelected: { value: -1 },
      uEdge: { value: colEdge.clone() },
      uPrimary: { value: colPrimary.clone() },
      uFire: { value: colFire.clone() },
      uGold: { value: colGold.clone() },
    };

    const pathsMat = track(new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: pathUniforms,
      vertexShader: `
        attribute float aOrder;
        attribute vec2 aPair;
        uniform float uSelected, uUnfold;
        varying float vOrder, vActive;
        void main() {
          vOrder = aOrder;
          float hitA = 1.0 - step(0.5, abs(aPair.x - uSelected));
          float hitB = 1.0 - step(0.5, abs(aPair.y - uSelected));
          vActive = step(0.0, uSelected) * max(hitA, hitB);
          vec3 p = position * mix(0.45, 1.0, uUnfold);
          p.z -= (1.0 - uUnfold) * 1.8;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime, uIgnite, uUnfold, uDim;
        uniform vec3 uEdge, uPrimary, uFire, uGold;
        varying float vOrder, vActive;
        void main() {
          float lit = smoothstep(vOrder - 0.08, vOrder + 0.02, uIgnite * 1.08);
          float front = exp(-pow((uIgnite * 1.04 - vOrder) * 18.0, 2.0)) * step(0.02, uIgnite) * step(uIgnite, 0.995);
          float pulse = 0.5 + 0.5 * sin(vOrder * 26.0 - uTime * 4.5);

          vec3 col = mix(uEdge, uPrimary, lit * 0.72);
          col = mix(col, uFire, front * 0.9 + lit * pulse * 0.25);
          col = mix(col, uGold, vActive * 0.85 + front * 0.55);

          float alpha = (mix(0.07, 0.58, lit) + front * 0.65 + vActive * 0.45) * smoothstep(0.05, 0.45, uUnfold);
          alpha *= (1.0 - uDim * 0.85);
          gl_FragColor = vec4(col, min(1.0, alpha));
        }
      `,
    }));
    root.add(new THREE.LineSegments(pathsGeo, pathsMat));

    /* ── 3. LIVING DIGIT SIGILS 0-9 ── */
    const nodeRecords = new Map();
    const sigilPlane = track(new THREE.PlaneGeometry(1.18, 1.18));
    const ioGyroA = track(new THREE.TorusGeometry(0.76, 0.016, 10, 56));
    const ioGyroB = track(new THREE.TorusGeometry(0.96, 0.012, 10, 56));
    const opOuter = track(new THREE.OctahedronGeometry(0.78, 0));
    const opInner = track(new THREE.BoxGeometry(0.56, 0.56, 0.56));

    for (const spec of NODE_SPECS) {
      const group = new THREE.Group();
      const pos = new THREE.Vector3(...spec.pos);
      group.position.copy(pos);

      const baseCol = spec.role === 'io'
        ? colGold
        : spec.role === 'operator'
          ? colAccent
          : colPrimary;

      const uniforms = {
        uAtlas: { value: atlas.texture },
        uCols: { value: atlas.cols },
        uRows: { value: atlas.rows },
        uDigit: { value: spec.id },
        uTime: { value: 0 },
        uHeat: { value: 0 },
        uLit: { value: motionEnabled ? 0.2 : 1.0 },
        uDim: { value: 0 },
        uBaseCol: { value: baseCol.clone() },
        uFire: { value: colFire.clone() },
        uGold: { value: colGold.clone() },
      };

      const sigilMat = track(new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms,
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform sampler2D uAtlas;
          uniform float uCols, uRows, uDigit, uTime, uHeat, uLit, uDim;
          uniform vec3 uBaseCol, uFire, uGold;
          varying vec2 vUv;
          void main() {
            vec2 centered = vUv - 0.5;
            float dist = length(centered);
            if (dist > 0.5) discard;

            float wave = sin(vUv.y * 18.0 - uTime * 5.2 + uDigit) * (0.008 + 0.012 * uHeat);
            vec2 glyphUv = vec2(vUv.x + wave, 1.0 - vUv.y);
            vec2 cell = vec2(mod(uDigit, uCols), floor(uDigit / uCols));
            vec2 atlasUv = (cell + clamp(glyphUv, 0.02, 0.98)) / vec2(uCols, uRows);
            float glyphMask = texture2D(uAtlas, atlasUv).a;

            float ring = smoothstep(0.026, 0.0, abs(dist - (0.39 + 0.03 * uHeat)));
            float aura = exp(-dist * (5.2 - 1.6 * uHeat)) * (0.35 + 0.55 * uLit + 0.45 * uHeat);

            vec3 glyphCol = mix(uBaseCol, uFire, 0.35 + 0.35 * sin(uTime * 3.0 + uDigit));
            glyphCol = mix(glyphCol, vec3(1.0, 0.96, 0.85), glyphMask * (0.45 + 0.5 * uHeat));
            vec3 ringCol = mix(uBaseCol, uGold, 0.5 + 0.5 * uHeat);

            vec3 col = glyphCol * glyphMask + ringCol * ring * (0.55 + 0.45 * uHeat) + mix(uFire, uBaseCol, 0.5) * aura;
            float alpha = clamp(glyphMask * (0.45 + 0.55 * uLit) + ring * (0.28 + 0.52 * uLit) + aura * 0.65, 0.0, 1.0);
            alpha *= (1.0 - uDim * 0.72);
            if (alpha < 0.015) discard;
            gl_FragColor = vec4(col, alpha);
          }
        `,
      }));

      const sigilMesh = new THREE.Mesh(sigilPlane, sigilMat);
      if (spec.role === 'io') sigilMesh.scale.setScalar(1.28);
      else if (spec.role === 'operator') sigilMesh.scale.setScalar(1.22);
      group.add(sigilMesh);

      let auxA = null;
      let auxB = null;
      if (spec.role === 'io') {
        auxA = new THREE.Mesh(ioGyroA, track(new THREE.MeshBasicMaterial({
          color: colPrimary.clone(), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false,
        })));
        auxB = new THREE.Mesh(ioGyroB, track(new THREE.MeshBasicMaterial({
          color: colGold.clone(), transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false,
        })));
        auxA.rotation.x = Math.PI * 0.36;
        auxB.rotation.y = Math.PI * 0.42;
        group.add(auxA, auxB);
      } else if (spec.role === 'operator') {
        auxA = new THREE.Mesh(opOuter, track(new THREE.MeshBasicMaterial({
          color: colGold.clone(), wireframe: true, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false,
        })));
        auxB = new THREE.Mesh(opInner, track(new THREE.MeshBasicMaterial({
          color: colAccent.clone(), wireframe: true, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false,
        })));
        group.add(auxA, auxB);
      }

      root.add(group);
      nodeRecords.set(spec.id, {
        id: spec.id,
        role: spec.role,
        order: spec.order,
        position: pos,
        group,
        sigilMesh,
        uniforms,
        auxA,
        auxB,
        heat: 0,
      });
    }

    /* ── 4. Choreography Loop, IO/Visibility/ContextLost Lifecycle ── */
    let rafId = 0;
    let elapsed = 0;
    let prevNow = null;
    let visible = true;
    let contextLost = false;

    let progressCurrent = motionEnabled ? progressTarget : 1.0;
    let igniteCurrent = motionEnabled ? 0.14 : 1.0;
    let igniteTarget = motionEnabled ? 1.0 : 1.0;
    let impact = 0;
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

    function onContextLost(e) {
      e.preventDefault();
      contextLost = true;
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    function onContextRestored() {
      contextLost = false;
      syncLoop();
    }
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    function applyStage(nextStage) {
      stageName = nextStage;
      if (!motionEnabled) {
        progressCurrent = 1.0;
        igniteCurrent = 1.0;
        igniteTarget = 1.0;
        renderFrame(0);
        return;
      }
      igniteTarget = STAGE_LEVELS[nextStage];
      if (nextStage === 'ouija' || nextStage === 'full') {
        impact = Math.max(impact, nextStage === 'full' ? 1.0 : 0.82);
      }
    }

    function renderFrame(dt) {
      if (destroyed || contextLost) return;

      if (motionEnabled) {
        elapsed += dt;
        const pRate = Math.min(1, dt * 6.5);
        progressCurrent += (progressTarget - progressCurrent) * pRate;
        impact *= Math.exp(-dt * 4.2);
      } else {
        progressCurrent = 1.0;
        igniteCurrent = 1.0;
        impact = 0;
      }

      // Derive choreography channels from scroll progress (or fallback to stage mode if setProgress not called yet)
      let boxOpen, boxOpacity, boxBurst, unfold, igniteVal, textDim;
      if (!motionEnabled) {
        boxOpen = 1.0;
        boxOpacity = 0.0;
        boxBurst = 0.0;
        unfold = 1.0;
        igniteVal = 1.0;
        textDim = 0.0;
      } else if (scrollDriven) {
        const t = progressCurrent;
        boxOpen = smoothstep(0.0, 0.24, t);
        boxOpacity = 1.0 - smoothstep(0.22, 0.42, t);
        boxBurst = smoothstep(0.02, 0.30, t);
        unfold = smoothstep(0.16, 0.54, t);
        const scrollIgnite = 0.12 + 0.88 * smoothstep(0.46, 0.86, t);
        igniteVal = manualIgniteCalled ? Math.max(scrollIgnite, igniteCurrent) : scrollIgnite;
        textDim = smoothstep(0.16, 0.28, t) * (1.0 - smoothstep(0.68, 0.80, t)) * 0.52;
      } else {
        const rate = manualIgniteCalled ? 0.58 : 0.42;
        if (igniteCurrent < igniteTarget) igniteCurrent = Math.min(igniteTarget, igniteCurrent + dt * rate);
        else if (igniteCurrent > igniteTarget) igniteCurrent = Math.max(igniteTarget, igniteCurrent - dt * 1.1);
        boxOpen = 1.0;
        boxOpacity = 0.0;
        boxBurst = 0.0;
        unfold = 1.0;
        igniteVal = igniteCurrent;
        textDim = 0.0;
      }

      // Animate arcane case doors
      boxGroup.visible = boxOpacity > 0.01;
      if (boxGroup.visible) {
        const doorAngle = boxOpen * Math.PI * 0.68;
        leftHinge.rotation.y = -doorAngle;
        rightHinge.rotation.y = doorAngle;
        doorUniforms.uTime.value = elapsed;
        doorUniforms.uOpen.value = boxOpen;
        doorUniforms.uOpacity.value = boxOpacity;
      }

      // Camera choreography across t = 0..1 + pointer tilt + node dolly-in
      if (motionEnabled) {
        pointer.x += (pointer.tx - pointer.x) * 0.055;
        pointer.y += (pointer.ty - pointer.y) * 0.055;
        root.rotation.y = pointer.x * 0.24 + Math.sin(elapsed * 0.22) * (0.04 + 0.1 * unfold);
        root.rotation.x = pointer.y * 0.12 + (1.0 - unfold) * 0.08;
      } else {
        root.rotation.set(0, 0.08, 0);
      }

      const breathZ = motionEnabled ? Math.sin(elapsed * 0.72) * 0.36 : 0;
      const shake = motionEnabled ? impact * 0.09 * Math.sin(elapsed * 42.0) : 0;

      if (selectedId !== null && nodeRecords.has(selectedId)) {
        const node = nodeRecords.get(selectedId);
        focusVec.copy(node.position);
        camTargetPos.set(
          node.position.x * 0.52 + pointer.x * 0.42,
          node.position.y * 0.46 - pointer.y * 0.32,
          8.1 + breathZ * 0.45 + shake
        );
        lookAtTarget.set(node.position.x * 0.62, node.position.y * 0.58, node.position.z * 0.45);
      } else if (scrollDriven && motionEnabled) {
        const t = progressCurrent;
        const enterTree = smoothstep(0.22, 0.82, t);
        const climaxIO = smoothstep(0.80, 1.0, t);
        focusVec.set(0, 0.58, 1.25);
        camTargetPos.set(
          Math.sin(t * Math.PI * 1.4 + elapsed * 0.16) * (0.75 * enterTree * (1 - climaxIO * 0.5)) + pointer.x * 0.45,
          0.35 * (1 - enterTree) + 0.52 * climaxIO + pointer.y * -0.28,
          14.0 - enterTree * 4.2 - climaxIO * 0.85 + breathZ + shake
        );
        lookAtTarget.set(0, 0.15 + 0.42 * climaxIO, 0.2 + 0.95 * climaxIO);
      } else {
        focusVec.set(0, 0.58, 1.25);
        camTargetPos.set(
          Math.sin(elapsed * 0.21) * 0.6 + pointer.x * 0.45,
          0.24 + Math.cos(elapsed * 0.17) * 0.22 - pointer.y * 0.3,
          10.8 + breathZ + shake
        );
        lookAtTarget.set(0, 0.2, 0.3);
      }

      const camLerp = motionEnabled ? Math.min(1, dt * 3.8) : 1;
      camera.position.lerp(camTargetPos, camLerp);
      lookAtCurrent.lerp(lookAtTarget, camLerp);
      camera.lookAt(lookAtCurrent);

      // Update shared shader uniforms
      glyphUniforms.uTime.value = elapsed;
      glyphUniforms.uIgnite.value = igniteVal;
      glyphUniforms.uUnfold.value = unfold;
      glyphUniforms.uBoxBurst.value = boxBurst;
      glyphUniforms.uDim.value = textDim;
      glyphUniforms.uImpact.value = impact;
      glyphUniforms.uFocus.value.copy(focusVec);
      glyphUniforms.uHasFocus.value = selectedId !== null ? 1 : 0;

      pathUniforms.uTime.value = elapsed;
      pathUniforms.uIgnite.value = igniteVal;
      pathUniforms.uUnfold.value = unfold;
      pathUniforms.uDim.value = textDim;
      pathUniforms.uSelected.value = selectedId !== null ? selectedId : -1;

      // Update 0-9 living sigils
      for (const node of nodeRecords.values()) {
        const isSel = node.id === selectedId;
        const targetHeat = isSel ? 1 : 0;
        node.heat = motionEnabled ? node.heat + (targetHeat - node.heat) * Math.min(1, dt * 6.5) : targetHeat;
        const litFloor = node.id === 0 ? 0.0 : 0.12;
        const lit = motionEnabled
          ? Math.max(litFloor, Math.min(1, (igniteVal * 1.12 - node.order + 0.12) / 0.18)) * smoothstep(0.08, 0.46, unfold)
          : 1.0;

        // Unfold position from inside the arcane box into 3 Z planes
        const scalePos = 0.45 + 0.55 * unfold;
        node.group.position.set(
          node.position.x * scalePos,
          node.position.y * scalePos,
          node.position.z * scalePos - (1.0 - unfold) * 1.8
        );

        node.uniforms.uTime.value = elapsed;
        node.uniforms.uHeat.value = node.heat;
        node.uniforms.uLit.value = lit;
        node.uniforms.uDim.value = textDim;
        node.sigilMesh.quaternion.copy(camera.quaternion);

        const breathe = motionEnabled ? Math.sin(elapsed * 1.8 + node.id * 0.75) * 0.05 : 0;
        node.group.scale.setScalar((0.35 + 0.65 * unfold) * (1 + node.heat * 0.32 + breathe + impact * 0.08));

        if (motionEnabled) {
          if (node.role === 'io') {
            node.auxA.rotation.z += dt * (0.65 + node.heat * 1.1);
            node.auxB.rotation.x -= dt * (0.48 + node.heat * 0.9);
          } else if (node.role === 'operator') {
            const hyper = 0.65 + lit * 0.8 + node.heat * 1.2;
            node.auxA.rotation.y += dt * hyper;
            node.auxA.rotation.x += dt * 0.35;
            node.auxB.rotation.y -= dt * (hyper * 1.25);
            node.auxB.rotation.z += dt * 0.55;
            node.auxA.scale.setScalar(0.75 + 0.38 * lit + 0.18 * node.heat);
          }
        }
      }

      renderer.render(scene, camera);
    }

    function loop(now) {
      rafId = 0;
      if (destroyed || contextLost || !motionEnabled || !visible || document.hidden) return;
      const dt = prevNow === null ? 0.016 : Math.min((now - prevNow) / 1000, 0.05);
      prevNow = now;
      renderFrame(dt);
      rafId = requestAnimationFrame(loop);
    }

    function syncLoop() {
      cancelAnimationFrame(rafId);
      rafId = 0;
      prevNow = null;
      if (destroyed || contextLost) return;
      if (!motionEnabled) {
        progressCurrent = 1.0;
        igniteCurrent = 1.0;
        igniteTarget = 1.0;
        renderFrame(0);
      } else if (visible && !document.hidden) {
        rafId = requestAnimationFrame(loop);
      }
    }

    function resize() {
      if (destroyed || contextLost) return;
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.floor(rect.width || canvas.clientWidth || 300));
      const h = Math.max(1, Math.floor(rect.height || canvas.clientHeight || 300));
      const cap = isMobileBudget() ? 1.5 : 1.75;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
      renderer.setSize(w, h, false);
      glyphUniforms.uRatio.value = renderer.getPixelRatio();
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      if (!motionEnabled) renderFrame(0);
    }

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    const io = new IntersectionObserver(entries => {
      visible = entries[0]?.isIntersecting ?? true;
      syncLoop();
    });
    io.observe(canvas);

    function onVis() { syncLoop(); }
    function onMq() {
      if (reducedMotion === undefined) {
        motionEnabled = !mqReduced.matches;
        if (!motionEnabled) {
          stageName = 'full';
          progressTarget = 1;
          maxTextProgress = 1;
        }
        syncLoop();
      }
    }
    document.addEventListener('visibilitychange', onVis);
    mqReduced.addEventListener?.('change', onMq);

    if (manualIgniteCalled) applyStage(stageName);
    syncLoop();

    inner = {
      applyStage,
      triggerImpact: strength => { impact = Math.max(impact, strength); },
      renderStatic: () => renderFrame(0),
      syncLoop,
      destroy() {
        cancelAnimationFrame(rafId);
        ro.disconnect();
        io.disconnect();
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerleave', onPointerLeave);
        canvas.removeEventListener('webglcontextlost', onContextLost);
        canvas.removeEventListener('webglcontextrestored', onContextRestored);
        document.removeEventListener('visibilitychange', onVis);
        mqReduced.removeEventListener?.('change', onMq);
        for (const d of disposables) d.dispose?.();
        renderer.dispose();
      },
    };
  }

  function setProgress(t) {
    scrollDriven = true;
    const prev = progressTarget;
    progressTarget = motionEnabled ? clamp01(t) : 1;
    const snap = computeStateSnapshot(progressTarget);
    stageName = snap.phase === 'box' ? 'embers' : snap.phase === 'io' ? 'full' : 'ouija';
    if (inner) {
      if (!motionEnabled) {
        inner.renderStatic();
      } else if (Math.abs(progressTarget - prev) > 0.35) {
        inner.triggerImpact(0.45);
      }
    }
    return snap;
  }

  function ignite(stage) {
    const normalized = normalizeStage(stage);
    if (!normalized) return stageName;
    manualIgniteCalled = true;
    stageName = motionEnabled ? normalized : 'full';
    if (inner) inner.applyStage(stageName);
    return stageName;
  }

  function onIgniteEvent(ev) {
    ignite(ev?.detail);
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('ouija-ignite', onIgniteEvent);
  }

  if (canvas) {
    loadThreeLocal(skin).then(bootThree).catch(() => {});
  }

  return {
    setProgress,
    select(id) {
      selectedId = normalizeId(id);
      if (inner) {
        if (motionEnabled) inner.triggerImpact(0.75);
        else inner.renderStatic();
      }
    },
    ignite,
    setMotion(enabled) {
      motionEnabled = Boolean(enabled);
      if (!motionEnabled) {
        stageName = 'full';
        progressTarget = 1;
        maxTextProgress = 1;
      }
      if (inner) inner.syncLoop();
    },
    pulseTone,
    getText() {
      return verbatimText;
    },
    getStage() {
      return stageName;
    },
    getState() {
      return computeStateSnapshot(progressTarget);
    },
    verbatimOk,
    destroy() {
      destroyed = true;
      if (typeof document !== 'undefined') {
        document.removeEventListener('ouija-ignite', onIgniteEvent);
      }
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
