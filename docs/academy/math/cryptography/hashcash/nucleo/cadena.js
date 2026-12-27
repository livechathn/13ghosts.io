/**
 * Cadena de bloques mínima con doble SHA-256 y objetivo numérico (target de 256 bits).
 * Cabecera simplificada de juguete para fines educativos; la cabecera real de Bitcoin mide 80 bytes.
 */

import { dobleSha256Bytes, digestABigInt } from './sha256.js';
import { bytesAHex, cerosInicialesBytes } from './sha1.js';

export const GENESIS_PREV = '0'.repeat(64);
export const MAX_HASH_256 = (1n << 256n) - 1n;

/**
 * Objetivo numérico equivalente a exigir al menos `bits` ceros iniciales:
 * hash <= (2^(256 - bits) - 1).
 */
export function objetivoDesdeBits(bits) {
  const b = Math.max(0, Math.min(256, Math.trunc(Number(bits) || 0)));
  if (b === 0) return MAX_HASH_256;
  if (b === 256) return 0n;
  return (1n << BigInt(256 - b)) - 1n;
}

/**
 * Objetivo numérico continuo: permite expresar dificultades intermedias entre
 * potencias de 2 (p. ej. 1.5x más difícil que `bitsBase`), mostrando por qué
 * «ceros al inicio» es solo una simplificación.
 */
export function objetivoContinuo(bitsFraccionales) {
  const clamped = Math.max(0, Math.min(240, Number(bitsFraccionales) || 0));
  const entero = Math.floor(clamped);
  const frac = clamped - entero;
  const base = 1n << BigInt(256 - entero);
  // Escalar con 24 bits de precisión para 2^(-frac)
  const escala = BigInt(Math.max(1, Math.round(Math.pow(2, -frac) * (1 << 24))));
  const target = ((base * escala) >> 24n) - 1n;
  return target < 0n ? 0n : target > MAX_HASH_256 ? MAX_HASH_256 : target;
}

export function objetivoAHex(target) {
  return target.toString(16).padStart(64, '0');
}

export function serializarCabeceraBloque({ indice, prevHash, datos, nonce }) {
  return `${indice}|${prevHash}|${datos}|${nonce}`;
}

export function hashBloque(bloque) {
  const bytes = dobleSha256Bytes(serializarCabeceraBloque(bloque));
  return {
    bytes,
    hex: bytesAHex(bytes),
    valor: digestABigInt(bytes),
    ceros: cerosInicialesBytes(bytes),
  };
}

export function cumpleObjetivo(valorHash, target) {
  return valorHash <= target;
}

export function minarBloque(bloqueBase, target, { desde = 0, maxIntentos = 1_000_000 } = {}) {
  for (let i = 0; i < maxIntentos; i++) {
    const nonce = desde + i;
    const candidato = {
      indice: bloqueBase.indice,
      prevHash: bloqueBase.prevHash,
      datos: bloqueBase.datos,
      nonce,
    };
    const h = hashBloque(candidato);
    if (cumpleObjetivo(h.valor, target)) {
      return {
        encontrado: true,
        bloque: { ...candidato, hash: h.hex },
        intentos: i + 1,
        hex: h.hex,
        valor: h.valor,
        ceros: h.ceros,
      };
    }
  }
  return { encontrado: false, bloque: null, intentos: maxIntentos };
}

export function crearCadena(listaDatos, target) {
  const bloques = [];
  let prevHash = GENESIS_PREV;
  let intentosTotales = 0;

  for (let i = 0; i < listaDatos.length; i++) {
    const res = minarBloque({ indice: i, prevHash, datos: String(listaDatos[i]) }, target);
    if (!res.encontrado) throw new Error(`No se encontró bloque válido en índice ${i}`);
    bloques.push(res.bloque);
    prevHash = res.hex;
    intentosTotales += res.intentos;
  }

  return { bloques, intentosTotales };
}

/**
 * Valida la cadena completa. Si un bloque k se altera (o su hash deja de cumplir `target`),
 * el bloque k y todos los bloques posteriores quedan inválidos.
 */
export function validarCadena(bloques, target) {
  const resultados = [];
  let cadenaIntacta = true;
  let prevReal = GENESIS_PREV;

  for (let i = 0; i < bloques.length; i++) {
    const b = bloques[i];
    const h = hashBloque(b);
    const prevEsperado = i === 0 ? GENESIS_PREV : prevReal;
    const prevCoincide = b.prevHash === prevEsperado;
    const cumpleTarget = cumpleObjetivo(h.valor, target);
    const hashCoincide = b.hash === h.hex;
    const validoPropio = prevCoincide && cumpleTarget && hashCoincide;
    if (!validoPropio) cadenaIntacta = false;

    resultados.push({
      indice: b.indice,
      hashCalculado: h.hex,
      hashGuardado: b.hash,
      valor: h.valor,
      ceros: h.ceros,
      prevCoincide,
      cumpleTarget,
      hashCoincide,
      valido: cadenaIntacta && validoPropio,
    });
    prevReal = h.hex;
  }

  return { valida: cadenaIntacta && resultados.length > 0, resultados };
}

/** Remina la cadena desde `desdeIndice` en adelante para restaurar su validez. */
export function reminarDesde(bloques, desdeIndice, target) {
  const copia = bloques.map((b) => ({ ...b }));
  let intentosTotales = 0;

  for (let i = Math.max(0, desdeIndice); i < copia.length; i++) {
    const prevHash = i === 0 ? GENESIS_PREV : copia[i - 1].hash;
    const res = minarBloque({ indice: copia[i].indice, prevHash, datos: copia[i].datos }, target);
    if (!res.encontrado) throw new Error(`No se pudo reminar bloque ${i}`);
    copia[i] = res.bloque;
    intentosTotales += res.intentos;
  }

  return { bloques: copia, intentosTotales };
}
