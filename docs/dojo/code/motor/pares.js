/**
 * Motor de pares y conteo de transiciones (modelo de bigramas con marcador FIN).
 * Módulo puro ESM sin DOM ni dependencias externas.
 */

export const FIN = '\u0003';

/**
 * Extrae los pares consecutivos de una palabra en orden.
 * Sin FIN la última letra no aporta par.
 * @param {string} palabra
 * @param {{ fin?: boolean }} [opciones]
 * @returns {Array<{ de: string, a: string, i: number }>}
 */
export function pares(palabra, { fin = false } = {}) {
  const letras = Array.from(String(palabra ?? ''));
  const salida = [];
  if (letras.length === 0) return salida;

  for (let i = 0; i < letras.length - 1; i++) {
    salida.push({ de: letras[i], a: letras[i + 1], i });
  }
  if (fin) {
    salida.push({ de: letras[letras.length - 1], a: FIN, i: letras.length - 1 });
  }
  return salida;
}

/**
 * Cuenta las transiciones de una palabra o varias, conservando orden de primera aparición.
 * @param {string | Iterable<string>} palabras
 * @param {{ fin?: boolean }} [opciones]
 * @returns {Record<string, Record<string, number>>}
 */
export function contar(palabras, { fin = false } = {}) {
  const lista = typeof palabras === 'string' ? [palabras] : Array.from(palabras ?? []);
  const tabla = {};

  for (const palabra of lista) {
    for (const { de, a } of pares(palabra, { fin })) {
      if (!Object.prototype.hasOwnProperty.call(tabla, de)) {
        tabla[de] = {};
      }
      if (!Object.prototype.hasOwnProperty.call(tabla[de], a)) {
        tabla[de][a] = 0;
      }
      tabla[de][a] += 1;
    }
  }
  return tabla;
}

/**
 * Convierte una fila de conteos en fracciones exactas [{ a, n, total }] sin redondear.
 * @param {Record<string, number> | null | undefined} fila
 * @returns {Array<{ a: string, n: number, total: number }>}
 */
export function probabilidades(fila) {
  if (!fila || typeof fila !== 'object') return [];
  const entradas = Object.entries(fila).filter(([, n]) => Number.isFinite(n) && n > 0);
  const total = entradas.reduce((acc, [, n]) => acc + n, 0);
  if (total === 0) return [];
  return entradas.map(([a, n]) => ({ a, n, total }));
}

/**
 * Genera texto sorteando cada siguiente letra proporcionalmente a la tabla de conteos.
 * @param {Record<string, Record<string, number>>} tabla
 * @param {string} inicio
 * @param {{ entero: (min: number, max: number) => number }} rng
 * @param {{ tope?: number }} [opciones]
 * @returns {{ texto: string, paro: 'fin' | 'tope' | 'sin-salida', pasos: Array<{ de: string, fichas: Array<{ a: string, n: number, total: number }>, elegida: string }> }}
 */
export function generar(tabla, inicio, rng, { tope = 24 } = {}) {
  const letrasInicio = Array.from(String(inicio ?? ''));
  if (letrasInicio.length === 0) {
    return { texto: '', paro: 'sin-salida', pasos: [] };
  }

  let texto = String(inicio);
  let actual = letrasInicio[letrasInicio.length - 1];
  const pasos = [];

  for (let paso = 0; paso < tope; paso++) {
    const fila = tabla && Object.prototype.hasOwnProperty.call(tabla, actual) ? tabla[actual] : null;
    const fichas = probabilidades(fila);
    if (fichas.length === 0) {
      return { texto, paro: 'sin-salida', pasos };
    }

    const total = fichas[0].total;
    let boleto = rng.entero(0, total - 1);
    let elegida = fichas[fichas.length - 1].a;
    for (const f of fichas) {
      if (boleto < f.n) {
        elegida = f.a;
        break;
      }
      boleto -= f.n;
    }

    pasos.push({ de: actual, fichas, elegida });
    if (elegida === FIN) {
      return { texto, paro: 'fin', pasos };
    }
    texto += elegida;
    actual = elegida;
  }

  return { texto, paro: 'tope', pasos };
}
