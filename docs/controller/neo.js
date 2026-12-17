const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const message = document.querySelector('#k-text');
const quote = message.parentElement;
const kText = message.textContent;
const control = document.querySelector('#text-control');
let timer;
let typed;

function showFullText() {
  clearTimeout(timer);
  typed?.remove();
  typed = undefined;
  quote.classList.remove('is-typing');
  control.textContent = 'Replay typing';
  control.hidden = false;
}

function typeText() {
  if (motion.matches) return;
  control.hidden = false;
  control.textContent = 'Show full text';
  quote.dataset.measure = kText;
  quote.classList.add('is-typing');
  typed = document.createElement('span');
  typed.className = 'typing';
  typed.setAttribute('aria-hidden', 'true');
  quote.append(typed);
  let offset = 0;

  function step() {
    offset++;
    typed.textContent = kText.slice(0, offset);
    if (offset >= kText.length) {
      showFullText();
      return;
    }
    const lastCharacter = kText[offset - 1];
    timer = setTimeout(step, /[.!?]/.test(lastCharacter) ? 76 : 14 + Math.random() * 15);
  }

  step();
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
  let paused = false;
  const pause = document.createElement('button');
  pause.type = 'button';
  pause.className = 'action board-pause';
  pause.textContent = 'Pause animation';
  const syncMotion = () => {
    const stopped = motion.matches || paused;
    pause.disabled = motion.matches;
    pause.setAttribute('aria-pressed', String(stopped));
    scene.setMotion(!stopped);
  };
  pause.addEventListener('click', () => {
    paused = !paused;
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
