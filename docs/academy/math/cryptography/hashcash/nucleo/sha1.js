/**
 * SHA-1 (FIPS 180-4) puro en JavaScript, sin dependencias ni DOM.
 * Usado por Hashcash v1 original (Adam Back, 2002).
 */

const ENCODER = new TextEncoder();

export function bytesDeTexto(entrada) {
  if (entrada instanceof Uint8Array) return entrada;
  return ENCODER.encode(String(entrada));
}

function rotl32(x, n) {
  return ((x << n) | (x >>> (32 - n))) >>> 0;
}

export function sha1Bytes(entrada) {
  const msg = bytesDeTexto(entrada);
  const len = msg.length;
  const totalBloques = Math.floor((len + 9 + 63) / 64);
  const buf = new Uint8Array(totalBloques * 64);
  buf.set(msg);
  buf[len] = 0x80;

  // Longitud en bits (entero de 64 bits big-endian al final del último bloque)
  const bitHi = Math.floor(len / 0x20000000) >>> 0;
  const bitLo = (len << 3) >>> 0;
  const fin = buf.length;
  buf[fin - 8] = (bitHi >>> 24) & 0xff;
  buf[fin - 7] = (bitHi >>> 16) & 0xff;
  buf[fin - 6] = (bitHi >>> 8) & 0xff;
  buf[fin - 5] = bitHi & 0xff;
  buf[fin - 4] = (bitLo >>> 24) & 0xff;
  buf[fin - 3] = (bitLo >>> 16) & 0xff;
  buf[fin - 2] = (bitLo >>> 8) & 0xff;
  buf[fin - 1] = bitLo & 0xff;

  let h0 = 0x67452301;
  let h1 = 0xefcdab89;
  let h2 = 0x98badcfe;
  let h3 = 0x10325476;
  let h4 = 0xc3d2e1f0;

  const w = new Uint32Array(80);

  for (let off = 0; off < buf.length; off += 64) {
    for (let i = 0; i < 16; i++) {
      const j = off + i * 4;
      w[i] = ((buf[j] << 24) | (buf[j + 1] << 16) | (buf[j + 2] << 8) | buf[j + 3]) >>> 0;
    }
    for (let i = 16; i < 80; i++) {
      w[i] = rotl32(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;

    for (let i = 0; i < 80; i++) {
      let f;
      let k;
      if (i < 20) {
        f = ((b & c) | ((~b) & d)) >>> 0;
        k = 0x5a827999;
      } else if (i < 40) {
        f = (b ^ c ^ d) >>> 0;
        k = 0x6ed9eba1;
      } else if (i < 60) {
        f = ((b & c) | (b & d) | (c & d)) >>> 0;
        k = 0x8f1bbcdc;
      } else {
        f = (b ^ c ^ d) >>> 0;
        k = 0xca62c1d6;
      }
      const temp = (rotl32(a, 5) + f + e + k + w[i]) >>> 0;
      e = d;
      d = c;
      c = rotl32(b, 30);
      b = a;
      a = temp;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
  }

  const out = new Uint8Array(20);
  const hs = [h0, h1, h2, h3, h4];
  for (let i = 0; i < 5; i++) {
    out[i * 4] = (hs[i] >>> 24) & 0xff;
    out[i * 4 + 1] = (hs[i] >>> 16) & 0xff;
    out[i * 4 + 2] = (hs[i] >>> 8) & 0xff;
    out[i * 4 + 3] = hs[i] & 0xff;
  }
  return out;
}

export function bytesAHex(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i++) {
    s += bytes[i].toString(16).padStart(2, '0');
  }
  return s;
}

export function sha1Hex(entrada) {
  return bytesAHex(sha1Bytes(entrada));
}

/** Cuenta bits consecutivos en 0 desde el bit más significativo. */
export function cerosInicialesBytes(bytes) {
  let ceros = 0;
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if (b === 0) {
      ceros += 8;
    } else {
      ceros += Math.clz32(b) - 24;
      break;
    }
  }
  return ceros;
}

/** Devuelve un Uint8Array con cada bit (0 o 1) en orden MSB → LSB. */
export function bytesABits(bytes) {
  const bits = new Uint8Array(bytes.length * 8);
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    const base = i * 8;
    for (let k = 0; k < 8; k++) {
      bits[base + k] = (b >>> (7 - k)) & 1;
    }
  }
  return bits;
}

/** Distancia de Hamming real (cuántos bits difieren entre dos resúmenes). */
export function bitsDiferentes(a, b) {
  const n = Math.min(a.length, b.length);
  let diff = 0;
  for (let i = 0; i < n; i++) {
    let x = a[i] ^ b[i];
    while (x) {
      diff += x & 1;
      x >>>= 1;
    }
  }
  return diff;
}
