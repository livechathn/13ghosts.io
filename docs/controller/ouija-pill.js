/* Ouija Pill v2 — Living Sephirothic Controller (Three.js + GLSL Shaders)
 * Shared ES module for 13ghosts.io (/controller/) and lempyra.com (/ouija/).
 * Zero globals · zero CDN · 1 draw call glyph field · DPR <= 2 · IO/visibility/context-lost safe
 * Export: mount(el, { skin, text, reducedMotion }) -> { select(id), ignite(stage), setMotion(enabled), pulseTone(id), getText(), getStage(), verbatimOk, destroy() }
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
  },
  lempyra: {
    bg: '#040806',
    primary: '#7ee0a8',
    accent: '#b494df',
    fire: '#ff8a2b',
    gold: '#ffe08a',
    edge: '#23523d',
  },
};

// 3-plane Z depth Sephirothic layout (not a flat 2D graph):
// 0 = Channel IO (forward central hearth)
// 1-8 = Agentic terminals staggered in depth across the 3 pillars
// 9 = Operator's multi-dimensional terminal (forward crown)
const NODE_SPECS = [
  { id: 0, pos: [0.0, 0.58, 1.25], role: 'io', order: 0.0 },
  { id: 1, pos: [-2.25, 1.95, 0.35], role: 'agent', order: 0.22 },
  { id: 2, pos: [2.25, 1.95, -0.35], role: 'agent', order: 0.28 },
  { id: 3, pos: [-2.45, 0.12, -0.65], role: 'agent', order: 0.38 },
  { id: 4, pos: [2.45, 0.12, 0.45], role: 'agent', order: 0.44 },
  { id: 5, pos: [0.0, -0.92, 0.65], role: 'agent', order: 0.52 },
  { id: 6, pos: [-1.95, -1.85, 0.2], role: 'agent', order: 0.64 },
  { id: 7, pos: [1.95, -1.85, -0.55], role: 'agent', order: 0.70 },
  { id: 8, pos: [0.0, -3.05, -0.15], role: 'agent', order: 0.80 },
  { id: 9, pos: [0.0, 3.25, 1.05], role: 'operator', order: 0.92 },
];

// 22 Sephirothic paths ordered radially from Channel IO (0) outward toward 1-8 and crown 9
const PATH_EDGES = [
  [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 9],
  [1, 2], [1, 3], [2, 4],
  [3, 4], [3, 5], [4, 5],
  [3, 6], [4, 7], [5, 6], [5, 7],
  [6, 7], [5, 8], [6, 8], [7, 8],
  [1, 9], [2, 9],
];

const NODE_FREQS = [277.18, 311.13, 329.63, 369.99, 415.30, 440.0, 493.88, 554.37, 622.25, 659.25];

const STAGE_LEVELS = {
  embers: 0.12,
  ouija: 0.84,
  full: 1.0,
};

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
  // Indices 0-9 are literal digits 0..9; 10..39 are living Sephirothic/matrix sigils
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
  let manualIgniteCalled = false;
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
    const colFire = new THREE.Color(palette.fire);
    const colGold = new THREE.Color(palette.gold);
    const colEdge = new THREE.Color(palette.edge);

    renderer.setClearColor(colBg, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(colBg, 0.055);

    const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 70);
    const baseCamPos = new THREE.Vector3(0, 0.22, 11.6);
    camera.position.copy(baseCamPos);
    const camTargetPos = baseCamPos.clone();
    const lookAtCurrent = new THREE.Vector3(0, 0.15, 0.2);
    const lookAtTarget = new THREE.Vector3(0, 0.15, 0.2);

    const root = new THREE.Group();
    scene.add(root);

    const disposables = [];
    const track = obj => { disposables.push(obj); return obj; };

    const atlas = buildGlyphAtlas(THREE);
    track(atlas.texture);

    const nodePositions = new Map(NODE_SPECS.map(s => [s.id, new THREE.Vector3(...s.pos)]));
    const focusVec = new THREE.Vector3(0, 0.58, 1.25);

    /* ── 1. SINGLE DRAW CALL GLYPH FIELD (~1,200 living glyphs: matrix + path fire + node coronas) ── */
    const MATRIX_N = 520;
    const PATH_N = 440;
    const CORONA_N = 240;
    const TOTAL_GLYPHS = MATRIX_N + PATH_N + CORONA_N;

    const gPos = new Float32Array(TOTAL_GLYPHS * 3);
    const gGlyph = new Float32Array(TOTAL_GLYPHS);
    const gSeed = new Float32Array(TOTAL_GLYPHS);
    const gOrder = new Float32Array(TOTAL_GLYPHS);
    const gKind = new Float32Array(TOTAL_GLYPHS); // 0=matrix, 1=path fire, 2=node corona

    let ptrIdx = 0;
    let rng = 13379;
    const rand = () => {
      rng = (rng * 16807) % 2147483647;
      return (rng - 1) / 2147483646;
    };

    // 1a. Deep 2D matrix compression plane + floating embers
    for (let i = 0; i < MATRIX_N; i++) {
      const col = i % 26;
      const row = Math.floor(i / 26);
      const x = ((col / 25) - 0.5) * 13.5 + (rand() - 0.5) * 0.28;
      const y = ((row / 19) - 0.5) * 9.8 + (rand() - 0.5) * 0.28;
      const z = -4.2 + rand() * 2.1;
      gPos[ptrIdx * 3] = x;
      gPos[ptrIdx * 3 + 1] = y;
      gPos[ptrIdx * 3 + 2] = z;
      gGlyph[ptrIdx] = 10 + Math.floor(rand() * (atlas.count - 10));
      gSeed[ptrIdx] = rand();
      gOrder[ptrIdx] = 0.05 + rand() * 0.85;
      gKind[ptrIdx] = 0;
      ptrIdx++;
    }

    // 1b. Path fire glyphs distributed along the 22 Sephirothic paths
    for (let i = 0; i < PATH_N; i++) {
      const edgeIdx = i % PATH_EDGES.length;
      const [aId, bId] = PATH_EDGES[edgeIdx];
      const a = nodePositions.get(aId);
      const b = nodePositions.get(bId);
      const t = rand();
      const spread = 0.14;
      gPos[ptrIdx * 3] = a.x + (b.x - a.x) * t + (rand() - 0.5) * spread;
      gPos[ptrIdx * 3 + 1] = a.y + (b.y - a.y) * t + (rand() - 0.5) * spread;
      gPos[ptrIdx * 3 + 2] = a.z + (b.z - a.z) * t + (rand() - 0.5) * spread;
      gGlyph[ptrIdx] = 10 + Math.floor(rand() * (atlas.count - 10));
      gSeed[ptrIdx] = rand();
      gOrder[ptrIdx] = (edgeIdx / PATH_EDGES.length) * 0.86 + t * 0.14;
      gKind[ptrIdx] = 1;
      ptrIdx++;
    }

    // 1c. Node corona swarms orbiting 0-9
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
        uniform float uTime, uIgnite, uImpact, uRatio, uHasFocus;
        uniform vec3 uFocus;
        varying float vGlyph, vSeed, vDepth, vFireFront, vLit, vKind;
        void main() {
          vec3 p = position;
          float lit = smoothstep(aOrder - 0.12, aOrder + 0.05, uIgnite * 1.12);
          float front = exp(-pow((uIgnite * 1.06 - aOrder) * 11.0, 2.0)) * step(0.02, uIgnite) * step(uIgnite, 0.995);

          if (aKind < 0.5) {
            float d = length(p.xy - uFocus.xy);
            p.z += sin(d * 1.35 - uTime * 1.7 + aSeed * 6.283) * 0.28 + uImpact * 0.45 * exp(-d * 0.35);
            p.xy -= (p.xy - uFocus.xy) * (0.04 + 0.07 * uHasFocus) * exp(-d * 0.4);
          } else if (aKind < 1.5) {
            float drift = sin(uTime * (1.8 + aSeed * 1.5) + aSeed * 12.56) * 0.08;
            p.y += drift + front * 0.14;
            p.z += cos(uTime * 1.4 + aSeed * 9.0) * 0.09;
          } else {
            float spin = uTime * (0.55 + aSeed * 0.65);
            vec2 off = vec2(cos(spin), sin(spin)) * (0.08 + 0.06 * uImpact);
            p.x += off.x;
            p.z += off.y;
            p.y += sin(uTime * 1.5 + aSeed * 6.283) * 0.07;
          }

          p *= 1.0 + uImpact * 0.045 * (0.4 + aSeed);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;

          float baseSz = aKind < 0.5 ? (78.0 + aSeed * 56.0) : aKind < 1.5 ? (88.0 + aSeed * 64.0) : (104.0 + aSeed * 72.0);
          float flare = 1.0 + front * 0.95 + uImpact * 0.35;
          gl_PointSize = clamp(uRatio * baseSz * flare / max(1.5, -mv.z), 5.0, 38.0);

          vGlyph = aGlyph;
          vSeed = aSeed;
          vDepth = clamp((p.z + 4.5) / 6.5, 0.0, 1.0);
          vFireFront = front;
          vLit = lit;
          vKind = aKind;
        }
      `,
      fragmentShader: `
        uniform sampler2D uAtlas;
        uniform float uCols, uRows, uTime, uImpact;
        uniform vec3 uPrimary, uAccent, uFire, uGold;
        varying float vGlyph, vSeed, vDepth, vFireFront, vLit, vKind;
        void main() {
          vec2 cell = vec2(mod(vGlyph, uCols), floor(vGlyph / uCols));
          vec2 uv = (cell + gl_PointCoord) / vec2(uCols, uRows);
          float mask = texture2D(uAtlas, uv).a;
          float radial = smoothstep(0.5, 0.08, length(gl_PointCoord - 0.5));
          float shape = max(mask, radial * (0.12 + 0.38 * vFireFront));
          if (shape < 0.03) discard;

          vec3 baseCol = vKind < 0.5 ? mix(uPrimary * 0.65, uAccent, vSeed * 0.55)
            : vKind < 1.5 ? mix(uAccent, uFire, 0.45 + 0.45 * vLit)
            : mix(uPrimary, uGold, 0.4 + 0.5 * vSeed);

          vec3 col = mix(baseCol, uFire, vFireFront * 0.85);
          col = mix(col, vec3(1.0, 0.95, 0.82), vFireFront * 0.55 + uImpact * 0.25);

          float flicker = 0.76 + 0.24 * sin(uTime * (2.5 + vSeed * 4.0) + vSeed * 25.0);
          float alpha = shape * (0.14 + 0.72 * vLit) * (0.32 + 0.68 * vDepth) * flicker;
          if (vKind < 0.5) alpha *= 0.55;
          gl_FragColor = vec4(col, min(1.0, alpha));
        }
      `,
    }));
    root.add(new THREE.Points(glyphGeo, glyphMat));

    /* ── 2. SINGLE DRAW CALL SEPHIROTHIC FIRE PATHS (22 paths as 1 LineSegments + Shader) ── */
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
        uniform float uSelected;
        varying float vOrder, vActive;
        void main() {
          vOrder = aOrder;
          float hitA = 1.0 - step(0.5, abs(aPair.x - uSelected));
          float hitB = 1.0 - step(0.5, abs(aPair.y - uSelected));
          vActive = step(0.0, uSelected) * max(hitA, hitB);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime, uIgnite;
        uniform vec3 uEdge, uPrimary, uFire, uGold;
        varying float vOrder, vActive;
        void main() {
          float lit = smoothstep(vOrder - 0.08, vOrder + 0.02, uIgnite * 1.08);
          float front = exp(-pow((uIgnite * 1.04 - vOrder) * 18.0, 2.0)) * step(0.02, uIgnite) * step(uIgnite, 0.995);
          float pulse = 0.5 + 0.5 * sin(vOrder * 26.0 - uTime * 4.5);

          vec3 col = mix(uEdge, uPrimary, lit * 0.72);
          col = mix(col, uFire, front * 0.9 + lit * pulse * 0.25);
          col = mix(col, uGold, vActive * 0.85 + front * 0.55);

          float alpha = mix(0.07, 0.56, lit) + front * 0.65 + vActive * 0.45;
          gl_FragColor = vec4(col, min(1.0, alpha));
        }
      `,
    }));
    root.add(new THREE.LineSegments(pathsGeo, pathsMat));

    /* ── 3. LIVING DIGIT SIGILS 0-9 (fire-shader billboards + IO gyro + 9 hyper-fracture) ── */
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
          uniform float uCols, uRows, uDigit, uTime, uHeat, uLit;
          uniform vec3 uBaseCol, uFire, uGold;
          varying vec2 vUv;
          void main() {
            vec2 centered = vUv - 0.5;
            float dist = length(centered);
            if (dist > 0.5) discard;

            // Subtle rising flame shimmer on the glyph UV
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

    /* ── 4. Camera, Ignition, IO/Visibility/ContextLost Lifecycle ── */
    let rafId = 0;
    let elapsed = 0;
    let prevNow = null;
    let visible = true;
    let contextLost = false;

    let igniteCurrent = motionEnabled ? 0.14 : 1.0;
    let igniteTarget = motionEnabled ? 1.0 : 1.0; // smooth boot reveal unless ignite('embers') holds it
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
        const rate = manualIgniteCalled ? 0.58 : 0.42;
        if (igniteCurrent < igniteTarget) {
          igniteCurrent = Math.min(igniteTarget, igniteCurrent + dt * rate);
        } else if (igniteCurrent > igniteTarget) {
          igniteCurrent = Math.max(igniteTarget, igniteCurrent - dt * 1.1);
        }
        impact *= Math.exp(-dt * 4.2);
      } else {
        igniteCurrent = 1.0;
        igniteTarget = 1.0;
        impact = 0;
      }

      // Cinematic camera with organic orbit, breathing depth, pointer tilt & node dolly-in
      if (motionEnabled) {
        pointer.x += (pointer.tx - pointer.x) * 0.055;
        pointer.y += (pointer.ty - pointer.y) * 0.055;
        root.rotation.y = pointer.x * 0.28 + Math.sin(elapsed * 0.24) * 0.14;
        root.rotation.x = pointer.y * 0.14 + Math.cos(elapsed * 0.19) * 0.04;
      } else {
        root.rotation.set(0, 0.1, 0);
      }

      const breathZ = motionEnabled ? Math.sin(elapsed * 0.72) * 0.42 : 0;
      const shake = motionEnabled ? impact * 0.09 * Math.sin(elapsed * 42.0) : 0;

      if (selectedId !== null && nodeRecords.has(selectedId)) {
        const node = nodeRecords.get(selectedId);
        focusVec.copy(node.position);
        camTargetPos.set(
          node.position.x * 0.52 + pointer.x * 0.45,
          node.position.y * 0.46 - pointer.y * 0.35,
          8.1 + breathZ * 0.5 + shake
        );
        lookAtTarget.set(node.position.x * 0.62, node.position.y * 0.58, node.position.z * 0.45);
      } else {
        focusVec.set(0, 0.58, 1.25);
        camTargetPos.set(
          Math.sin(elapsed * 0.21) * 0.65 + pointer.x * 0.5,
          0.22 + Math.cos(elapsed * 0.17) * 0.25 - pointer.y * 0.35,
          11.4 + breathZ - igniteCurrent * 0.7 + shake
        );
        lookAtTarget.set(0, 0.15, 0.25);
      }

      const camLerp = motionEnabled ? Math.min(1, dt * 3.4) : 1;
      camera.position.lerp(camTargetPos, camLerp);
      lookAtCurrent.lerp(lookAtTarget, camLerp);
      camera.lookAt(lookAtCurrent);

      // Update shared shader uniforms
      glyphUniforms.uTime.value = elapsed;
      glyphUniforms.uIgnite.value = igniteCurrent;
      glyphUniforms.uImpact.value = impact;
      glyphUniforms.uFocus.value.copy(focusVec);
      glyphUniforms.uHasFocus.value = selectedId !== null ? 1 : 0;

      pathUniforms.uTime.value = elapsed;
      pathUniforms.uIgnite.value = igniteCurrent;
      pathUniforms.uSelected.value = selectedId !== null ? selectedId : -1;

      // Update 0-9 living sigils (billboarded toward camera)
      for (const node of nodeRecords.values()) {
        const isSel = node.id === selectedId;
        const targetHeat = isSel ? 1 : 0;
        node.heat = motionEnabled ? node.heat + (targetHeat - node.heat) * Math.min(1, dt * 6.5) : targetHeat;
        const lit = motionEnabled
          ? Math.max(0.18, Math.min(1, (igniteCurrent * 1.12 - node.order + 0.12) / 0.18))
          : 1.0;

        node.uniforms.uTime.value = elapsed;
        node.uniforms.uHeat.value = node.heat;
        node.uniforms.uLit.value = lit;
        node.sigilMesh.quaternion.copy(camera.quaternion);

        const breathe = motionEnabled ? Math.sin(elapsed * 1.8 + node.id * 0.75) * 0.05 : 0;
        node.group.scale.setScalar(1 + node.heat * 0.32 + breathe + impact * 0.08);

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
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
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
        if (!motionEnabled) stageName = 'full';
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
      if (!motionEnabled) stageName = 'full';
      if (inner) inner.syncLoop();
    },
    pulseTone,
    getText() {
      return verbatimText;
    },
    getStage() {
      return stageName;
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
