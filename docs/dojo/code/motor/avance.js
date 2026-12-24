/**
 * Avance local propio de Dojo Code (`dojo-code-avance`), separado del de Math (`dojo-avance`).
 * - Solo conserva enteros seguros no negativos para go, rust y cpp.
 * - `bananaCompletada` exige estrictamente el booleano `true`.
 * - Infiere `puestoActual` desde `mejorPuesto` SOLO cuando falta `puestoActual` (migración),
 *   respetando el `1` explícito tras «Empezar de nuevo».
 */

const STORAGE_KEY = 'dojo-code-avance';
const LENGUAJES_VALIDOS = ['go', 'rust', 'cpp'];

function vacio() {
  return { v: 1, bananaCompletada: false, mejorPuesto: 0, puestoActual: 1, lenguajes: {} };
}

function limpiarLenguajes(raw) {
  const res = {};
  if (!raw || typeof raw !== 'object') return res;
  for (const k of LENGUAJES_VALIDOS) {
    const v = raw[k];
    if (Number.isSafeInteger(v) && v >= 0) {
      res[k] = v;
    }
  }
  return res;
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

    const mejorPuesto = Number.isSafeInteger(d.mejorPuesto) && d.mejorPuesto >= 0
      ? Math.min(8, d.mejorPuesto)
      : 0;
    const bananaCompletada = d.bananaCompletada === true;

    const tienePuestoExplicito = Number.isSafeInteger(d.puestoActual) && d.puestoActual >= 1 && d.puestoActual <= 8;
    const puestoActual = tienePuestoExplicito
      ? d.puestoActual
      : (!bananaCompletada && mejorPuesto >= 1 && mejorPuesto < 8 ? mejorPuesto + 1 : 1);

    return {
      v: 1,
      bananaCompletada,
      mejorPuesto,
      puestoActual,
      lenguajes: limpiarLenguajes(d.lenguajes),
    };
  } catch {
    return vacio();
  }
}

export function registrarAvance({ puesto = 0, completada = false, lenguaje = null, puestoActual = null } = {}) {
  const actual = leerAvance();
  if (Number.isSafeInteger(puesto) && puesto > actual.mejorPuesto) {
    actual.mejorPuesto = Math.min(8, puesto);
  }
  if (completada === true) {
    actual.bananaCompletada = true;
    actual.puestoActual = 1;
  } else if (Number.isSafeInteger(puestoActual) && puestoActual >= 1 && puestoActual <= 8) {
    actual.puestoActual = puestoActual;
  } else if (Number.isSafeInteger(puesto) && puesto >= 1 && puesto < 8) {
    actual.puestoActual = puesto + 1;
  }
  if (lenguaje && LENGUAJES_VALIDOS.includes(lenguaje)) {
    const prev = Number.isSafeInteger(actual.lenguajes[lenguaje]) && actual.lenguajes[lenguaje] >= 0
      ? actual.lenguajes[lenguaje]
      : 0;
    actual.lenguajes[lenguaje] = prev + 1;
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
  return Boolean(av && (av.mejorPuesto > 0 || av.bananaCompletada === true || av.puestoActual > 1));
}

export function puestoParaReanudar(av = leerAvance()) {
  if (!av || av.bananaCompletada === true) return 1;
  if (Number.isSafeInteger(av.puestoActual) && av.puestoActual >= 1 && av.puestoActual <= 8) {
    return av.puestoActual;
  }
  if (Number.isSafeInteger(av.mejorPuesto) && av.mejorPuesto >= 1 && av.mejorPuesto < 8) {
    return av.mejorPuesto + 1;
  }
  return 1;
}
