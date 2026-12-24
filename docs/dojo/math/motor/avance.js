/**
 * Persistencia local del avance del Dojo (`dojo-avance`, v1).
 * Guarda solo qué puertas se completaron y en qué modo. Nada sale del navegador.
 * Si el almacenamiento falla o está bloqueado, el juego sigue sin errores.
 */

export const CLAVE_AVANCE = 'dojo-avance';
export const VERSION_AVANCE = 1;

function obtenerStorage(storage) {
  if (storage) return storage;
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function avanceVacio() {
  return { v: VERSION_AVANCE, puertas: {} };
}

export function normalizarAvance(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return avanceVacio();
  if (raw.v !== VERSION_AVANCE) return avanceVacio();
  const puertas = {};
  if (raw.puertas && typeof raw.puertas === 'object' && !Array.isArray(raw.puertas)) {
    for (const [id, info] of Object.entries(raw.puertas)) {
      if (typeof id !== 'string' || !id || !info || typeof info !== 'object') continue;
      const calma = Number.isInteger(info.calma) && info.calma > 0 ? Math.min(5, info.calma) : 0;
      const reloj = Boolean(info.reloj);
      if (calma > 0 || reloj) {
        puertas[id] = { calma, reloj };
      }
    }
  }
  return { v: VERSION_AVANCE, puertas };
}

export function leerAvance(storage) {
  const st = obtenerStorage(storage);
  if (!st) return avanceVacio();
  try {
    const raw = st.getItem(CLAVE_AVANCE);
    if (!raw) return avanceVacio();
    return normalizarAvance(JSON.parse(raw));
  } catch {
    return avanceVacio();
  }
}

export function guardarAvance(avance, storage) {
  const st = obtenerStorage(storage);
  if (!st) return false;
  try {
    st.setItem(CLAVE_AVANCE, JSON.stringify(normalizarAvance(avance)));
    return true;
  } catch {
    return false;
  }
}

export function registrarAvance(puertaId, { modo = 'calma', ronda = 1 } = {}, storage) {
  const actual = leerAvance(storage);
  if (typeof puertaId !== 'string' || !puertaId) return actual;
  const prev = actual.puertas[puertaId] || { calma: 0, reloj: false };
  if (modo === 'calma') {
    const r = Number.isInteger(ronda) && ronda > 0 ? Math.min(5, ronda) : 1;
    actual.puertas[puertaId] = { calma: Math.max(prev.calma, r), reloj: prev.reloj };
  } else {
    actual.puertas[puertaId] = { calma: prev.calma, reloj: true };
  }
  guardarAvance(actual, storage);
  return actual;
}

export function borrarAvance(storage) {
  const st = obtenerStorage(storage);
  if (!st) return false;
  try {
    st.removeItem(CLAVE_AVANCE);
    return true;
  } catch {
    return false;
  }
}

export function tieneAvance(avance) {
  return Boolean(avance && avance.puertas && Object.keys(avance.puertas).length > 0);
}

export function storageDisponible(storage) {
  const st = obtenerStorage(storage);
  if (!st) return false;
  const prueba = '__dojo_storage_test__';
  try {
    st.setItem(prueba, '1');
    st.removeItem(prueba);
    return true;
  } catch {
    return false;
  }
}
