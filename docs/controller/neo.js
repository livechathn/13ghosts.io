const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const message = document.querySelector('#k-text');
const quote = message.parentElement;
const kText = message.textContent;
const control = document.querySelector('#text-control');
let frame;
let typed;
let boardScene;
let boardPaused = false;
let ignition = 'full';

const revealCue = 'Let me introduce: ouija';
const cueStart = kText.indexOf(revealCue);
const revealOffset = cueStart < 0 ? Infinity : cueStart + revealCue.length;

function ignite(stage) {
  ignition = stage;
  boardScene?.ignite(stage);
}

const lettersPerMs = 0.145;
const hotLetterLimit = 80;
const sentencePauseMs = 120;

function showFullText() {
  cancelAnimationFrame(frame);
  ignite('full');
  typed?.remove();
  typed = undefined;
  quote.classList.remove('is-typing');
  control.textContent = 'Replay typing';
  control.hidden = false;
}

function typeText() {
  if (motion.matches || boardPaused) return;
  ignite('embers');
  control.hidden = false;
  control.textContent = 'Stop typing';
  quote.dataset.measure = kText;
  quote.classList.add('is-typing');
  typed = document.createElement('span');
  typed.className = 'typing';
  typed.setAttribute('aria-hidden', 'true');
  quote.append(typed);
  const settled = document.createTextNode('');
  typed.append(settled);
  let offset = 0;
  let hotLetters = 0;
  let previousTime;
  let characterBudget = 0;
  let resumeAt = 0;

  function paint(now) {
    const elapsed = previousTime === undefined ? 0 : Math.min(32, now - previousTime);
    previousTime = now;
    if (now >= resumeAt) {
      characterBudget += elapsed * lettersPerMs;
      const batch = Math.min(4, Math.floor(characterBudget));
      if (batch >= 2) {
        characterBudget -= batch;
        for (let i = 0; i < batch && offset < kText.length; i++) {
          const char = kText[offset++];
          if (/\s/.test(char)) {
            typed.append(char);
          } else {
            const letter = document.createElement('span');
            letter.className = 'ember-letter';
            letter.textContent = char;
            typed.append(letter);
            hotLetters++;

            while (hotLetters > hotLetterLimit) {
              const cooled = settled.nextSibling;
              settled.appendData(cooled.textContent);
              if (cooled.nodeType === Node.ELEMENT_NODE) hotLetters--;
              cooled.remove();
            }
          }

          if (offset === revealOffset) ignite('ouija');
          const next = kText[offset];
          const previous = kText[offset - 2];
          const period = char === '.' && previous !== '.' && next !== '.';
          if ((period || char === '!' || char === '?') && (!next || /\s/.test(next))) {
            resumeAt = now + sentencePauseMs;
            characterBudget = 0;
            break;
          }
        }
      }
    }

    if (offset === kText.length) {
      showFullText();
      return;
    }
    frame = requestAnimationFrame(paint);
  }

  frame = requestAnimationFrame(paint);
}

control.addEventListener('click', () => {
  if (typed) showFullText();
  else typeText();
});
function syncMotion() {
  if (motion.matches) {
    showFullText();
    control.hidden = true;
  } else {
    control.textContent = 'Replay typing';
    control.hidden = false;
  }
}
motion.addEventListener('change', syncMotion);
if (!motion.matches) typeText();

function positionLabel(id) {
  if (id === 0) return 'Channel IO';
  if (id === 9) return 'Operator terminal';
  return 'Agent terminal ' + id;
}

function mountController(el, mount) {
  const canvas = document.createElement('canvas');
  canvas.className = 'board-canvas';
  canvas.width = 1;
  canvas.height = 1;
  canvas.setAttribute('aria-hidden', 'true');
  el.prepend(canvas);

  const skin = document.body.classList.contains('lempyra') ? 'lempyra' : '13ghosts';
  const scene = mount(canvas, { skin, text: kText, reducedMotion: motion.matches });
  boardScene = scene;
  scene.ignite(ignition);

  const controls = document.createElement('div');
  controls.className = 'board-controls';
  const buttons = document.createElement('div');
  buttons.className = 'board-positions';
  buttons.setAttribute('role', 'group');
  buttons.setAttribute('aria-label', 'Select a position on the board');
  const status = document.createElement('p');
  status.className = 'board-selection mono';
  status.setAttribute('role', 'status');

  const sound = document.createElement('button');
  sound.type = 'button';
  sound.className = 'action board-sound';
  sound.textContent = 'Sound';
  sound.setAttribute('aria-pressed', 'false');
  sound.addEventListener('click', () => {
    const enabled = sound.getAttribute('aria-pressed') === 'false';
    sound.setAttribute('aria-pressed', String(enabled));
  });

  let active;
  function select(id, button) {
    active?.setAttribute('aria-pressed', 'false');
    active = button;
    active.setAttribute('aria-pressed', 'true');
    status.textContent = positionLabel(id);
    scene.select(id);
  }

  const positions = Array.from({ length: 10 }, (_, id) => id);
  for (const id of positions) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = String(id);
    button.setAttribute('aria-label', id + ' · ' + positionLabel(id));
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => {
      select(id, button);
      if (sound.getAttribute('aria-pressed') === 'true') scene.pulseTone(id);
    });
    buttons.append(button);
  }
  const pause = document.createElement('button');
  pause.type = 'button';
  pause.className = 'action board-pause';
  pause.textContent = 'Pause animation';
  const syncMotion = () => {
    const stopped = motion.matches || boardPaused;
    pause.disabled = motion.matches;
    control.disabled = boardPaused;
    pause.setAttribute('aria-pressed', String(stopped));
    scene.setMotion(!stopped);
  };
  pause.addEventListener('click', () => {
    boardPaused = !boardPaused;
    if (boardPaused) showFullText();
    syncMotion();
  });

  const actions = document.createElement('div');
  actions.className = 'board-actions';
  actions.append(pause, sound);
  controls.append(buttons, status, actions);
  canvas.after(controls);
  select(0, buttons.firstElementChild);

  syncMotion();
  motion.addEventListener('change', syncMotion);
  window.addEventListener('pagehide', (event) => {
    if (event.persisted) return;
    motion.removeEventListener('change', syncMotion);
    scene.destroy();
  });
}

try {
  const { mount } = await import('./ouija-pill.js');
  mountController(document.querySelector('#ouija-board'), mount);
} catch (error) {
  console.warn('Ouija board could not initialize.', error);
}
