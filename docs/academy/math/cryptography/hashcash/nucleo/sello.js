/**
 * Sellos Hashcash v1 (ver:bits:date:resource:[ext]:rand:counter) con SHA-1 real.
 * Puro, sin DOM. Funciona igual en Node, navegador y Web Worker.
 */

import { sha1Bytes, bytesAHex, cerosInicialesBytes, bytesABits } from './sha1.js';

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function codificarBase64SinRelleno(bytes) {
  let out = '';
  let i = 0;
  for (; i + 2 < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    out += B64[(n >>> 18) & 63] + B64[(n >>> 12) & 63] + B64[(n >>> 6) & 63] + B64[n & 63];
  }
  const resto = bytes.length - i;
  if (resto === 1) {
    const n = bytes[i] << 16;
    out += B64[(n >>> 18) & 63] + B64[(n >>> 12) & 63];
  } else if (resto === 2) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8);
    out += B64[(n >>> 18) & 63] + B64[(n >>> 12) & 63] + B64[(n >>> 6) & 63];
  }
  return out;
}

/** Convierte un entero no negativo al formato Base64 compacto usado en `counter`. */
export function contadorBase64(n) {
  if (n === 0) return 'AA';
  const bytes = [];
  let v = n;
  while (v > 0) {
    bytes.push(v & 0xff);
    v = Math.floor(v / 256);
  }
  bytes.reverse();
  return codificarBase64SinRelleno(bytes);
}

export function formatearFechaUtc(fecha = new Date()) {
  const yy = String(fecha.getUTCFullYear() % 100).padStart(2, '0');
  const mm = String(fecha.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(fecha.getUTCDate()).padStart(2, '0');
  return `${yy}${mm}${dd}`;
}

export function generarAzar(numBytes = 12) {
  const arr = new Uint8Array(numBytes);
  if (globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < numBytes; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return codificarBase64SinRelleno(arr);
}

export function limpiarRecurso(texto) {
  const limpio = String(texto || '')
    .trim()
    .replace(/[:\s]+/g, '')
    .slice(0, 64);
  return limpio || 'k@ejemplo.test';
}

export function crearPrefijoSello({ bits, recurso, fecha, ext = '', azar }) {
  const b = Math.max(0, Math.min(160, Math.trunc(Number(bits) || 0)));
  const f = fecha || formatearFechaUtc();
  const r = limpiarRecurso(recurso);
  const z = azar || generarAzar(12);
  return `1:${b}:${f}:${r}:${ext}:${z}:`;
}

export function parsearSello(sello) {
  if (typeof sello !== 'string') return null;
  const limpio = sello.trim().replace(/^X-Hashcash:\s*/i, '');
  const partes = limpio.split(':');
  if (partes.length !== 7) return null;
  const [ver, bitsStr, fecha, recurso, ext, azar, contador] = partes;
  if (!/^\d+$/.test(bitsStr)) return null;
  const bits = Number(bitsStr);
  if (!Number.isSafeInteger(bits) || bits < 0 || bits > 160) return null;
  return {
    sello: limpio,
    ver,
    bits,
    fecha,
    recurso,
    ext,
    azar,
    contador,
  };
}

export function verificarSello(sello, { recursoEsperado = null, bitsMinimos = 0 } = {}) {
  const campos = parsearSello(sello);
  if (!campos) {
    return { valido: false, motivo: 'formato', campos: null, hex: '', ceros: 0, bits: null };
  }
  if (campos.ver !== '1') {
    return { valido: false, motivo: 'version', campos, hex: '', ceros: 0, bits: null };
  }
  if (recursoEsperado !== null && campos.recurso !== recursoEsperado) {
    return { valido: false, motivo: 'recurso', campos, hex: '', ceros: 0, bits: null };
  }
  if (campos.bits < bitsMinimos) {
    return { valido: false, motivo: 'bits_insuficientes', campos, hex: '', ceros: 0, bits: null };
  }
  const digest = sha1Bytes(campos.sello);
  const hex = bytesAHex(digest);
  const ceros = cerosInicialesBytes(digest);
  const bits = bytesABits(digest);
  const valido = ceros >= campos.bits;
  return {
    valido,
    motivo: valido ? 'ok' : 'ceros_insuficientes',
    campos,
    hex,
    ceros,
    bits,
  };
}

/**
 * Ejecuta una tanda acotada de intentos reales de SHA-1 sobre `prefijo`.
 * Devuelve el sello si acierta o el mejor intento / último intento de la tanda.
 */
export function minarTanda({ prefijo, bits, desde = 0, limite = 8000 }) {
  const objetivo = Math.max(0, Math.min(160, Math.trunc(bits)));
  let mejorCeros = -1;
  let mejorMuestra = null;
  let ultimaMuestra = null;

  for (let i = 0; i < limite; i++) {
    const n = desde + i;
    const contador = contadorBase64(n);
    const sello = prefijo + contador;
    const digest = sha1Bytes(sello);
    const ceros = cerosInicialesBytes(digest);

    if (ceros >= objetivo) {
      return {
        encontrado: true,
        sello,
        contador,
        intentosEnTanda: i + 1,
        siguienteInicio: n + 1,
        hex: bytesAHex(digest),
        ceros,
        bits: bytesABits(digest),
        mejorCeros: ceros,
      };
    }

    if (ceros > mejorCeros) {
      mejorCeros = ceros;
      mejorMuestra = { sello, contador, digest, ceros };
    }
    if (i === limite - 1) {
      ultimaMuestra = { sello, contador, digest, ceros };
    }
  }

  const m = mejorMuestra || ultimaMuestra;
  return {
    encontrado: false,
    sello: null,
    intentosEnTanda: limite,
    siguienteInicio: desde + limite,
    muestra: m
      ? {
          sello: m.sello,
          contador: m.contador,
          hex: bytesAHex(m.digest),
          ceros: m.ceros,
          bits: bytesABits(m.digest),
        }
      : null,
    ultima: ultimaMuestra
      ? {
          sello: ultimaMuestra.sello,
          contador: ultimaMuestra.contador,
          hex: bytesAHex(ultimaMuestra.digest),
          ceros: ultimaMuestra.ceros,
          bits: bytesABits(ultimaMuestra.digest),
        }
      : null,
  };
}

/** Acuña un sello completo de forma síncrona (útil para pruebas y lotes pequeños). */
export function acunarSello({ recurso = 'k@ejemplo.test', bits = 12, fecha, azar, maxIntentos = 2_000_000 } = {}) {
  const prefijo = crearPrefijoSello({ bits, recurso, fecha, azar });
  const r = minarTanda({ prefijo, bits, desde: 0, limite: maxIntentos });
  if (!r.encontrado) return null;
  return {
    sello: r.sello,
    intentos: r.intentosEnTanda,
    hex: r.hex,
    ceros: r.ceros,
    bits: r.bits,
  };
}
