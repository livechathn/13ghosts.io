/* Ouija Scroll Experience — Native Scroll Driver + Monotonic Fire Typing + 1-9,0 Controls */
import { NODE_ORDER, mount } from './ouija-pill.js';

const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const runway = document.querySelector('#scroll-runway');
const stage = document.querySelector('#ouija-board');
const canvas = stage.querySelector('[data-ouija-canvas]');
const layerIntro = document.querySelector('#layer-intro');
const layerManifesto = document.querySelector('#layer-manifesto');
const layerControls = document.querySelector('#layer-controls');
const phasePill = document.querySelector('#phase-pill');
const progressFill = document.querySelector('#progress-fill');
const btnPause = document.querySelector('#btn-pause');
const btnSound = document.querySelector('#btn-sound');
const positionsEl = document.querySelector('#board-positions');
const statusEl = document.querySelector('#board-selection');

const message = document.querySelector('#k-text');
const quote = message.parentElement;
const kText = message.textContent;
const textControl = document.querySelector('#text-control');

const PHASE_LABELS = {
  box: '01 · THE BOX',
  unfold: '02 · THE MANIFESTO',
  ignite: '03 · THE PATHS',
  io: '04 · CHANNEL IO',
};

function positionLabel(id) {
  if (id === 0) return '0 · Channel IO';
  if (id === 9) return '9 · Operator terminal';
  return `${id} · Agent terminal ${id}`;
}

let boardPaused = false;
let soundEnabled = false;
let fullTextForced = false;

/* ── Monotonic Fire Typing driven by setProgress(t).textProgress ── */
const hotLetterLimit = 72;
let typed = null;
let settled = null;
let revealedOffset = 0;
let hotLetters = 0;

function showFullText() {
  fullTextForced = true;
  revealedOffset = kText.length;
  typed?.remove();
  typed = null;
  settled = null;
  hotLetters = 0;
  quote.classList.remove('is-typing');
  textControl.hidden = true;
}

function ensureTypingLayer() {
  if (typed || fullTextForced) return;
  quote.dataset.measure = kText;
  quote.classList.add('is-typing');
  typed = document.createElement('span');
  typed.className = 'typing';
  typed.setAttribute('aria-hidden', 'true');
  settled = document.createTextNode('');
  typed.append(settled);
  quote.append(typed);
  textControl.hidden = false;
  textControl.textContent = 'Show full text';
}

function advanceTypedText(textProgress) {
  if (fullTextForced || motion.matches || boardPaused) {
    showFullText();
    return;
  }
  const targetOffset = Math.min(kText.length, Math.floor(textProgress * kText.length));
  if (targetOffset <= revealedOffset) return;
  ensureTypingLayer();
  if (!typed) return;

  // Monotonic forward append: never untypes when scrolling back up
  const maxBatch = Math.min(targetOffset, revealedOffset + 24);
  while (revealedOffset < maxBatch) {
    const ch = kText[revealedOffset++];
    if (/\s/.test(ch)) {
      typed.append(ch);
    } else {
      const span = document.createElement('span');
      span.className = 'ember-letter';
      span.textContent = ch;
      typed.append(span);
      hotLetters++;
      while (hotLetters > hotLetterLimit && settled.nextSibling) {
        const cooled = settled.nextSibling;
        settled.appendData(cooled.textContent);
        if (cooled.nodeType === Node.ELEMENT_NODE) hotLetters--;
        cooled.remove();
      }
    }
  }
  if (revealedOffset >= kText.length) showFullText();
}

textControl.addEventListener('click', showFullText);

/* ── Mount Three.js Scroll Engine ── */
const skin = document.body.classList.contains('lempyra') ? 'lempyra' : '13ghosts';
const scene = mount(canvas, { skin, text: kText, reducedMotion: motion.matches });

/* ── Build 1-9, 0 Interactive Buttons (strictly K's order: 1..9 then 0) ── */
const buttonMap = new Map();
let activeButton = null;

function selectNode(id, playTone = false) {
  const btn = buttonMap.get(id);
  if (activeButton) activeButton.setAttribute('aria-pressed', 'false');
  activeButton = btn || null;
  if (activeButton) activeButton.setAttribute('aria-pressed', 'true');
  statusEl.textContent = positionLabel(id);
  scene.select(id);
  if (playTone && soundEnabled) scene.pulseTone(id);
}

for (const id of NODE_ORDER) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.dataset.node = String(id);
  btn.textContent = String(id);
  btn.setAttribute('aria-label', positionLabel(id));
  btn.setAttribute('aria-pressed', 'false');
  btn.addEventListener('click', () => selectNode(id, true));
  positionsEl.append(btn);
  buttonMap.set(id, btn);
}

// Keyboard shortcuts 1-9 and 0 when not inside an input
window.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const tag = e.target?.tagName?.toLowerCase();
  if (tag === 'input' || tag === 'textarea') return;
  if (/^[0-9]$/.test(e.key)) {
    selectNode(Number(e.key), true);
  }
});

/* ── Native Scroll -> setProgress(t) ── */
function computeScrollProgress() {
  const rect = runway.getBoundingClientRect();
  const scrollable = Math.max(1, rect.height - window.innerHeight);
  return Math.max(0, Math.min(1, -rect.top / scrollable));
}

function updateUIForState(snap) {
  stage.dataset.phase = snap.phase;
  phasePill.textContent = PHASE_LABELS[snap.phase] || '04 · CHANNEL IO';
  progressFill.style.width = `${(snap.progress * 100).toFixed(1)}%`;

  const staticMode = motion.matches || boardPaused;
  if (staticMode) {
    layerIntro.style.opacity = '1';
    layerManifesto.classList.add('is-visible');
    layerControls.classList.add('is-visible');
    showFullText();
    return;
  }

  // Act 1: intro fades out smoothly as arcane doors open (0.12 -> 0.22)
  const introAlpha = Math.max(0, Math.min(1, 1 - (snap.progress - 0.10) / 0.12));
  layerIntro.style.opacity = String(introAlpha.toFixed(3));
  layerIntro.style.transform = `translateY(${((1 - introAlpha) * -20).toFixed(1)}px)`;

  // Act 2 & 3: manifesto visible in [0.16 .. 0.80]
  const showManifesto = snap.progress >= 0.16 && snap.progress < 0.81;
  layerManifesto.classList.toggle('is-visible', showManifesto);
  if (snap.textProgress > 0) advanceTypedText(snap.textProgress);

  // Act 4: controls emerge at interactive climax (t >= 0.78)
  layerControls.classList.toggle('is-visible', snap.interactive);
}

let scrollRaf = 0;
function syncScroll() {
  scrollRaf = 0;
  const t = (motion.matches || boardPaused) ? 1 : computeScrollProgress();
  const snap = scene.setProgress(t);
  updateUIForState(snap);
}

function onScroll() {
  if (!scrollRaf) scrollRaf = requestAnimationFrame(syncScroll);
}

window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', onScroll, { passive: true });

/* ── Pause & Sound Controls ── */
function syncMotionMode() {
  const stopped = motion.matches || boardPaused;
  document.body.classList.toggle('is-static', stopped);
  btnPause.disabled = motion.matches;
  btnPause.setAttribute('aria-pressed', String(stopped));
  btnPause.textContent = stopped ? 'Resume' : 'Pause';
  scene.setMotion(!stopped);
  if (stopped) showFullText();
  syncScroll();
}

btnPause.addEventListener('click', () => {
  boardPaused = !boardPaused;
  syncMotionMode();
});

btnSound.addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  btnSound.setAttribute('aria-pressed', String(soundEnabled));
});

motion.addEventListener('change', syncMotionMode);
window.addEventListener('pagehide', event => {
  if (event.persisted) return;
  window.removeEventListener('scroll', onScroll);
  window.removeEventListener('resize', onScroll);
  motion.removeEventListener('change', syncMotionMode);
  scene.destroy();
});

syncMotionMode();
