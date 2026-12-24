/**
 * Motor puro de pares y generación por sorteo proporcional (modelo de bigramas).
 * Sin DOM, sin dependencias externas, determinista con crearRng.
 */

export const FIN = '\u0003';

export function pares(palabra, { fin = false } = {}) {
  const letras = Array.from(String(palabra || ''));
  const res = [];
  for (let i = 0; i < letras.length; i++) {
    if (i + 1 < letras.length) {
      res.push({ de: letras[i], a: letras[i + 1], i });
    } else if (fin) {
      res.push({ de: letras[i], a: FIN, i });
    }
  }
  return res;
}

export function contar(palabras, { fin = false } = {}) {
  const lista = Array.isArray(palabras) ? palabras : [palabras];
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

export function probabilidades(fila) {
  if (!fila || typeof fila !== 'object') return [];
  const entradas = Object.entries(fila);
  const total = entradas.reduce((acc, [, n]) => acc + n, 0);
  if (total <= 0) return [];
  return entradas.map(([a, n]) => ({ a, n, total }));
}

export function generar(tabla, inicio, rng, { tope = 24 } = {}) {
  let actual = String(inicio || '');
  let texto = actual;
  const pasos = [];

  for (let paso = 0; paso < tope; paso++) {
    const fila = tabla && Object.prototype.hasOwnProperty.call(tabla, actual) ? tabla[actual] : null;
    const fichas = probabilidades(fila);
    if (fichas.length === 0) {
      return { texto, paro: 'sin-salida', pasos };
    }
    const total = fichas[0].total;
    const tirada = Math.floor(rng.siguiente() * total);
    let acum = 0;
    let elegida = fichas[fichas.length - 1].a;
    for (const f of fichas) {
      acum += f.n;
      if (tirada < acum) {
        elegida = f.a;
        break;
      }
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
