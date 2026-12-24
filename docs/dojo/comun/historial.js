/**
 * Controlador compartido de historial del navegador (Atrás / Adelante) para los Dojos.
 * Garantiza un único camino de salida (history.back() desde partida) sin acumular entradas,
 * y evita desincronización entre history.state y la pantalla al pulsar Adelante.
 */

export function crearHistorialDojo({
  hist = typeof window !== 'undefined' ? window.history : null,
  win = typeof window !== 'undefined' ? window : null,
  clave = 'dojoVista',
  onSalir = () => {},
  onRetomar = null,
} = {}) {
  function estadoActual() {
    try {
      return hist?.state?.[clave] || null;
    } catch {
      return null;
    }
  }

  function iniciarBase(nombre = 'base') {
    try {
      hist?.replaceState?.({ [clave]: nombre }, '');
    } catch { /* history restringido */ }
  }

  function entrarPartida() {
    if (estadoActual() === 'partida') return;
    try {
      hist?.pushState?.({ [clave]: 'partida' }, '');
    } catch { /* history restringido */ }
  }

  function salirDesdeUI() {
    if (estadoActual() === 'partida') {
      try {
        hist?.back?.();
        return;
      } catch { /* respaldo directo */ }
    }
    onSalir();
  }

  function onPopState(e) {
    const st = e?.state?.[clave] ?? estadoActual();
    if (st === 'partida') {
      const retomo = typeof onRetomar === 'function' ? Boolean(onRetomar()) : false;
      if (!retomo) {
        try {
          hist?.back?.();
        } catch {
          try { hist?.replaceState?.({ [clave]: 'base' }, ''); } catch { /* ok */ }
        }
      }
      return;
    }
    onSalir();
  }

  if (win && typeof win.addEventListener === 'function') {
    win.addEventListener('popstate', onPopState);
  }

  return {
    iniciarBase,
    entrarPartida,
    salirDesdeUI,
    estadoActual,
    dispose() {
      if (win && typeof win.removeEventListener === 'function') {
        win.removeEventListener('popstate', onPopState);
      }
    },
  };
}
