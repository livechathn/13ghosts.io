/**
 * Utilidades compartidas de idioma (dojo-lang) y foco accesible para los Dojos.
 */

const LANG_KEY = 'dojo-lang';

export function detectarIdiomaInicial() {
  try {
    const guardado = window.localStorage?.getItem(LANG_KEY);
    if (guardado === 'es' || guardado === 'en') return guardado;
  } catch { /* localStorage bloqueado */ }
  const lista = Array.isArray(navigator.languages) && navigator.languages.length > 0
    ? navigator.languages
    : [navigator.language || 'es'];
  const primero = String(lista[0] || 'es').toLowerCase();
  return primero.startsWith('es') ? 'es' : 'en';
}

export function guardarIdioma(lang) {
  if (lang !== 'es' && lang !== 'en') return;
  try {
    window.localStorage?.setItem(LANG_KEY, lang);
  } catch { /* localStorage bloqueado */ }
}

const FOCUSABLE_SEL = 'button:not([disabled]):not([hidden]), [href]:not([hidden]), input:not([disabled]):not([hidden]), select:not([disabled]):not([hidden]), textarea:not([disabled]):not([hidden]), [tabindex]:not([tabindex="-1"]):not([hidden])';

export function elementosEnfocables(contenedor) {
  if (!contenedor) return [];
  return [...contenedor.querySelectorAll(FOCUSABLE_SEL)].filter((el) => {
    if (el.closest('[hidden]')) return false;
    return true;
  });
}

export function crearTrampaFoco(dialogEl, onEscape = null) {
  let previo = null;
  let activo = false;

  function onKeyDown(e) {
    if (!activo) return;
    if (e.key === 'Escape' && onEscape) {
      e.preventDefault();
      onEscape();
      return;
    }
    if (e.key !== 'Tab') return;
    const items = elementosEnfocables(dialogEl);
    if (items.length === 0) return;
    const primero = items[0];
    const ultimo = items[items.length - 1];
    if (e.shiftKey) {
      if (document.activeElement === primero || !dialogEl.contains(document.activeElement)) {
        e.preventDefault();
        ultimo.focus();
      }
    } else if (document.activeElement === ultimo || !dialogEl.contains(document.activeElement)) {
      e.preventDefault();
      primero.focus();
    }
  }

  function activar(focoInicial = null) {
    if (activo) return;
    previo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    activo = true;
    document.addEventListener('keydown', onKeyDown, true);
    const destino = focoInicial || elementosEnfocables(dialogEl)[0];
    if (destino && typeof destino.focus === 'function') destino.focus();
  }

  function desactivar(restaurar = true) {
    if (!activo) return;
    activo = false;
    document.removeEventListener('keydown', onKeyDown, true);
    if (restaurar && previo && previo.isConnected && typeof previo.focus === 'function') {
      previo.focus();
    }
    previo = null;
  }

  return { activar, desactivar };
}
