/**
 * Controles de teclado físico y teclado numérico táctil propio para el Dojo.
 * Enter confirma o salta pasos; Escape pausa/puertas; teclas 1..N eligen puertas abiertas.
 * Las teclas permitidas salen de `puerta.entrada.teclas`.
 */

export function montarControles({ input, keypad, onConfirmar, onDigito, onEscape, onElegirIndice }) {
  let teclasPermitidas = new Set(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']);

  function agregarTexto(ch) {
    if (input.disabled) return;
    if (ch === '⌫') {
      input.value = input.value.slice(0, -1);
      if (onDigito) onDigito();
      return;
    }
    if (ch === '↵') {
      if (onConfirmar) onConfirmar();
      return;
    }
    if (teclasPermitidas.has(ch) && input.value.length < 10) {
      input.value += ch;
      if (onDigito) onDigito();
    }
  }

  function poblarTeclado(teclas) {
    keypad.innerHTML = '';
    teclasPermitidas = new Set(teclas.filter((t) => t !== '⌫' && t !== '↵'));
    for (const tecla of teclas) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = tecla === '↵' ? 'key key-enter' : tecla === '⌫' ? 'key key-back' : 'key';
      btn.textContent = tecla;
      btn.dataset.tecla = tecla;
      btn.setAttribute(
        'aria-label',
        tecla === '↵' ? 'Confirmar' : tecla === '⌫' ? 'Borrar' : tecla,
      );
      btn.addEventListener('pointerdown', (ev) => {
        ev.preventDefault(); // evita perder el foco o disparar doble clic en móvil
        agregarTexto(tecla);
      });
      keypad.appendChild(btn);
    }
  }

  function onKeyDown(ev) {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      if (onEscape) onEscape();
      return;
    }
    if (ev.key === 'Enter') {
      ev.preventDefault();
      if (onConfirmar) onConfirmar();
      return;
    }
    if (document.activeElement !== input) {
      if (/^[1-9]$/.test(ev.key)) {
        if (onElegirIndice && onElegirIndice(Number(ev.key) - 1)) {
          ev.preventDefault();
          return;
        }
      }
      if (teclasPermitidas.has(ev.key) && !input.disabled) {
        ev.preventDefault();
        input.focus();
        agregarTexto(ev.key);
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
    // Mantiene solo los caracteres definidos por puerta.entrada.teclas
    const limpio = [...input.value].filter((ch) => teclasPermitidas.has(ch)).join('').slice(0, 10);
    if (limpio !== input.value) input.value = limpio;
    if (onDigito) onDigito();
  }

  window.addEventListener('keydown', onKeyDown);
  input.addEventListener('input', onInputClean);

  return {
    poblarTeclado,
    limpiar() { input.value = ''; },
    enfocar() {
      if (!input.disabled && window.innerWidth >= 768) {
        input.focus({ preventScroll: true });
      }
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      input.removeEventListener('input', onInputClean);
    },
  };
}
