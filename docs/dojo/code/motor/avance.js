/**
 * Avance local propio de Dojo Code (`dojo-code-avance`), separado del de Math (`dojo-avance`).
 * Guarda `puestoActual` para retomar una partida a medias tras salir o recargar.
 * Tolera localStorage bloqueado o corrupto sin lanzar errores.
 */

const STORAGE_KEY = 'dojo-code-avance';

function vacio() {
  return { v: 1, bananaCompletada: false, mejorPuesto: 0, puestoActual: 1, lenguajes: {} };
}

export function storageDisponible() {
  try {
    const testKey = '__dojo_code_test__';
    window.localStorage.setItem(testKey, '1');
    window.localStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

export function leerAvance() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return vacio();
    const d = JSON.parse(raw);
    if (!d || typeof d !== 'object') return vacio();
    const mejorPuesto = Number.isFinite(d.mejorPuesto) ? Math.max(0, Math.min(8, Math.floor(d.mejorPuesto))) : 0;
    const bananaCompletada = Boolean(d.bananaCompletada);
    const puestoActual = Number.isFinite(d.puestoActual)
      ? Math.max(1, Math.min(8, Math.floor(d.puestoActual)))
      : (!bananaCompletada && mejorPuesto >= 1 && mejorPuesto < 8 ? mejorPuesto + 1 : 1);
    return {
      v: 1,
      bananaCompletada,
      mejorPuesto,
      puestoActual,
      lenguajes: d.lenguajes && typeof d.lenguajes === 'object' ? { ...d.lenguajes } : {},
    };
  } catch {
    return vacio();
  }
}

export function registrarAvance({ puesto = 0, completada = false, lenguaje = null, puestoActual = null } = {}) {
  const actual = leerAvance();
  if (puesto > actual.mejorPuesto) actual.mejorPuesto = Math.min(8, puesto);
  if (completada) {
    actual.bananaCompletada = true;
    actual.puestoActual = 1;
  } else if (Number.isFinite(puestoActual)) {
    actual.puestoActual = Math.max(1, Math.min(8, Math.floor(puestoActual)));
  } else if (puesto >= 1 && puesto < 8) {
    actual.puestoActual = puesto + 1;
  }
  if (lenguaje && ['go', 'rust', 'cpp'].includes(lenguaje)) {
    actual.lenguajes[lenguaje] = (actual.lenguajes[lenguaje] || 0) + 1;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(actual));
  } catch { /* localStorage bloqueado */ }
  return actual;
}

export function borrarAvance() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch { /* localStorage bloqueado */ }
  return vacio();
}

export function tieneAvance(av = leerAvance()) {
  return Boolean(av && (av.mejorPuesto > 0 || av.bananaCompletada || av.puestoActual > 1));
}

export function puestoParaReanudar(av = leerAvance()) {
  if (!av || av.bananaCompletada) return 1;
  if (av.puestoActual >= 2 && av.puestoActual <= 8) return av.puestoActual;
  if (av.mejorPuesto >= 1 && av.mejorPuesto < 8) return av.mejorPuesto + 1;
  return 1;
}
