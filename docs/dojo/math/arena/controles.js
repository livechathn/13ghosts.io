/**
 * Controles de teclado físico, teclado táctil propio (entero y cociente con 'r')
 * y botones de opciones (7 días de la semana) para el Dojo.
 * Enter confirma o salta pasos; Escape pausa/puertas; teclas 1..N eligen puertas u opciones.
 */

export function debeHabilitarOpciones({
  fase,
  tipoEntrada,
  estadoReloj,
  esperandoContinuar = false,
  animando = false,
} = {}) {
  const enJuego = fase === 'forma' || fase === 'combate' || fase === 'forma_repaso' || fase === 'guardian';
  return Boolean(
    enJuego
    && tipoEntrada === 'opcion'
    && estadoReloj === 'respondiendo'
    && !esperandoContinuar
    && !animando
  );
}

export function montarControles({
  input,
  keypad,
  opcionesEl,
  onConfirmar,
  onElegirOpcion,
  onDigito,
  onEscape,
  onElegirIndice,
}) {
  let teclasPermitidas = new Set(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']);
  let tipoActual = 'entero'; // 'entero' | 'cociente' | 'opcion'
  let opcionesHabilitadas = false;

  function normalizarChar(ch) {
    if (tipoActual === 'cociente' && (ch === 'R' || ch === 'r')) return 'r';
    return ch;
  }

  function agregarTexto(ch) {
    if (input.disabled || tipoActual === 'opcion') return;
    if (ch === '⌫') {
      input.value = input.value.slice(0, -1);
      if (onDigito) onDigito();
      return;
    }
    if (ch === '↵') {
      if (onConfirmar) onConfirmar();
      return;
    }
    const norm = normalizarChar(ch);
    const maxLen = tipoActual === 'cociente' ? 12 : 10;
    const ok = teclasPermitidas.has(norm) || (tipoActual === 'cociente' && norm === ' ');
    if (ok && input.value.length < maxLen) {
      if (norm === 'r' && input.value.includes('r')) return;
      input.value += norm === 'r' && input.value.length > 0 && !input.value.endsWith(' ') ? ' r ' : norm;
      if (onDigito) onDigito();
    }
  }

  function poblarTeclado(teclas, { tipo = 'entero', opciones = null, etiquetas = null } = {}) {
    const lblConf = etiquetas?.confirmar || 'Confirmar';
    const lblBorr = etiquetas?.borrar || 'Borrar';
    const lblRest = etiquetas?.resto || 'Resto';
    tipoActual = tipo || 'entero';
    keypad.innerHTML = '';
    if (opcionesEl) opcionesEl.innerHTML = '';

    keypad.classList.toggle('keypad-cociente', tipoActual === 'cociente');

    if (tipoActual === 'opcion' && opcionesEl && Array.isArray(opciones)) {
      teclasPermitidas = new Set();
      keypad.hidden = true;
      opcionesEl.hidden = false;
      opciones.forEach((etiqueta, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'opcion-btn';
        btn.dataset.opcionIdx = String(idx);
        btn.innerHTML = `<span class="opcion-num">${idx + 1}</span><span class="opcion-lbl"></span>`;
        btn.querySelector('.opcion-lbl').textContent = etiqueta;
        btn.setAttribute('aria-label', `${idx + 1} ${etiqueta}`);
        btn.addEventListener('click', () => {
          if (!opcionesHabilitadas) return;
          if (onDigito) onDigito();
          if (onElegirOpcion) onElegirOpcion(idx);
        });
        opcionesEl.appendChild(btn);
      });
      return;
    }

    if (opcionesEl) opcionesEl.hidden = true;
    keypad.hidden = false;
    teclasPermitidas = new Set(teclas.filter((t) => t !== '⌫' && t !== '↵'));
    for (const tecla of teclas) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = tecla === '↵'
        ? 'key key-enter'
        : tecla === '⌫'
          ? 'key key-back'
          : tecla === 'r'
            ? 'key key-resto'
            : 'key';
      btn.textContent = tecla;
      btn.dataset.tecla = tecla;
      btn.setAttribute(
        'aria-label',
        tecla === '↵' ? lblConf : tecla === '⌫' ? lblBorr : tecla === 'r' ? lblRest : tecla,
      );
      // mousedown solo evita robar foco al input en escritorio; la acción va en click nativo (una sola entrada)
      btn.addEventListener('mousedown', (ev) => {
        ev.preventDefault();
      });
      btn.addEventListener('click', () => {
        agregarTexto(tecla);
      });
      keypad.appendChild(btn);
    }
  }

  function setOpcionesHabilitadas(habilitadas) {
    opcionesHabilitadas = Boolean(habilitadas);
    if (!opcionesEl) return;
    opcionesEl.querySelectorAll('button').forEach((b) => {
      b.disabled = !opcionesHabilitadas;
    });
  }

  function onKeyDown(ev) {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      if (onEscape) onEscape();
      return;
    }
    if (ev.key === 'Enter') {
      // Respeta la activación nativa cuando un botón tiene el foco
      if (document.activeElement && document.activeElement.tagName === 'BUTTON') {
        return;
      }
      ev.preventDefault();
      if (onConfirmar) onConfirmar();
      return;
    }
    // En puertas de opciones (1..7 = domingo..sábado), las teclas 1-7 eligen directamente
    if (tipoActual === 'opcion' && opcionesHabilitadas && /^[1-7]$/.test(ev.key)) {
      ev.preventDefault();
      if (onDigito) onDigito();
      if (onElegirOpcion) onElegirOpcion(Number(ev.key) - 1);
      return;
    }
    if (document.activeElement !== input) {
      if (/^[1-9]$/.test(ev.key)) {
        if (onElegirIndice && onElegirIndice(Number(ev.key) - 1)) {
          ev.preventDefault();
          return;
        }
      }
      const norm = normalizarChar(ev.key);
      if ((teclasPermitidas.has(norm) || (tipoActual === 'cociente' && norm === ' ')) && !input.disabled) {
        ev.preventDefault();
        input.focus();
        agregarTexto(norm);
        return;
      }
      if (ev.key === 'Backspace' && !input.disabled) {
        ev.preventDefault();
        input.focus();
        agregarTexto('⌫');
      }
    }
  }

  function onInputClean() {
    if (tipoActual === 'opcion') return;
    const maxLen = tipoActual === 'cociente' ? 12 : 10;
    const limpio = [...input.value]
      .map(normalizarChar)
      .filter((ch) => teclasPermitidas.has(ch) || (tipoActual === 'cociente' && ch === ' '))
      .join('')
      .slice(0, maxLen);
    if (limpio !== input.value) input.value = limpio;
    if (onDigito) onDigito();
  }

  window.addEventListener('keydown', onKeyDown);
  input.addEventListener('input', onInputClean);

  return {
    poblarTeclado,
    setOpcionesHabilitadas,
    limpiar() { input.value = ''; },
    enfocar() {
      if (tipoActual !== 'opcion' && !input.disabled && window.innerWidth >= 768) {
        input.focus({ preventScroll: true });
      }
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      input.removeEventListener('input', onInputClean);
    },
  };
}
