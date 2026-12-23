/**
 * Controles de teclado físico y teclado numérico táctil propio para el Dojo.
 * Enter confirma o salta pasos; Escape abre pausa/puertas; 1 y 2 eligen puertas abiertas.
 */

export function montarControles({ input, keypad, onConfirmar, onDigito, onEscape, onElegirIndice }) {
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
    if (/^\d$/.test(ch) && input.value.length < 10) {
      input.value += ch;
      if (onDigito) onDigito();
    }
  }

  function poblarTeclado(teclas) {
    keypad.innerHTML = '';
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
      if (ev.key === '1' || ev.key === '2') {
        if (onElegirIndice && onElegirIndice(Number(ev.key) - 1)) {
          ev.preventDefault();
          return;
        }
      }
      if (/^\d$/.test(ev.key) && !input.disabled) {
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
    // Mantiene solo dígitos sin revelar cuántas cifras tiene la respuesta
    const limpio = input.value.replace(/[^\d]/g, '').slice(0, 10);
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
