/**
 * Avance local propio de Dojo Code (`dojo-code-avance`), separado del de Math (`dojo-avance`).
 * Tolera localStorage bloqueado o corrupto sin lanzar errores.
 */

const STORAGE_KEY = 'dojo-code-avance';

function vacio() {
  return { v: 1, bananaCompletada: false, mejorPuesto: 0, lenguajes: {} };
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
    return {
      v: 1,
      bananaCompletada: Boolean(d.bananaCompletada),
      mejorPuesto: Number.isFinite(d.mejorPuesto) ? Math.max(0, Math.floor(d.mejorPuesto)) : 0,
      lenguajes: d.lenguajes && typeof d.lenguajes === 'object' ? { ...d.lenguajes } : {},
    };
  } catch {
    return vacio();
  }
}

export function registrarAvance({ puesto = 0, completada = false, lenguaje = null } = {}) {
  const actual = leerAvance();
  if (puesto > actual.mejorPuesto) actual.mejorPuesto = puesto;
  if (completada) actual.bananaCompletada = true;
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
  return Boolean(av && (av.mejorPuesto > 0 || av.bananaCompletada));
}
