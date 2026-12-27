import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  sha1Bytes,
  sha1Hex,
  cerosInicialesBytes,
  bytesABits,
  bitsDiferentes,
} from '../../docs/academy/math/cryptography/hashcash/nucleo/sha1.js';
import {
  sha256Bytes,
  sha256Hex,
  dobleSha256Hex,
  digestABigInt,
} from '../../docs/academy/math/cryptography/hashcash/nucleo/sha256.js';

function refHash(alg, data) {
  return crypto.createHash(alg).update(data).digest('hex');
}

function crearRng(semilla = 0x51a7c0de) {
  let s = semilla >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('SHA-1 y SHA-256 coinciden con node:crypto en vacía, UTF-8 y bordes 55, 56, 63, 64, 65, 119, 120, 128 bytes', () => {
  const casosTexto = [
    '',
    'a',
    'abc',
    'El sello que cuesta · áéíóú ñ Ñ ü 🐍 λ 中文',
    '1:20:261227:k@ejemplo.test::NcWu5vm3uHdwOlLX:E1Zq',
    'a'.repeat(55),
    'a'.repeat(56),
    'a'.repeat(63),
    'a'.repeat(64),
    'a'.repeat(65),
    'b'.repeat(119),
    'b'.repeat(120),
    'b'.repeat(127),
    'b'.repeat(128),
    'b'.repeat(129),
    'x'.repeat(1024),
  ];

  for (const entrada of casosTexto) {
    assert.equal(sha1Hex(entrada), refHash('sha1', entrada), `SHA-1 falló en len=${entrada.length}`);
    assert.equal(sha256Hex(entrada), refHash('sha256', entrada), `SHA-256 falló en len=${entrada.length}`);
    const dobleRef = crypto.createHash('sha256').update(crypto.createHash('sha256').update(entrada).digest()).digest('hex');
    assert.equal(dobleSha256Hex(entrada), dobleRef, `Doble SHA-256 falló en len=${entrada.length}`);
  }
});

test('SHA-1 y SHA-256 coinciden con node:crypto en 10,000 entradas binarias al azar', () => {
  const rng = crearRng(20261226);
  for (let i = 0; i < 10_000; i++) {
    // Cubre longitudes cortas, bordes de bloque de 64 bytes y mensajes medianos
    let len;
    if (i < 500) len = i % 140;
    else len = Math.floor(rng() * 260);
    const buf = new Uint8Array(len);
    for (let j = 0; j < len; j++) buf[j] = Math.floor(rng() * 256);

    assert.equal(sha1Hex(buf), refHash('sha1', buf), `SHA-1 falló en muestra ${i} (len=${len})`);
    assert.equal(sha256Hex(buf), refHash('sha256', buf), `SHA-256 falló en muestra ${i} (len=${len})`);
  }
});

test('cerosInicialesBytes, bytesABits, bitsDiferentes y digestABigInt son exactos a nivel de bit', () => {
  assert.equal(cerosInicialesBytes(new Uint8Array([0, 0, 0x0f])), 20);
  assert.equal(cerosInicialesBytes(new Uint8Array([0, 0, 0x0e])), 20);
  assert.equal(cerosInicialesBytes(new Uint8Array([0, 0, 0x07])), 21);
  assert.equal(cerosInicialesBytes(new Uint8Array([0, 0, 0x01])), 23);
  assert.equal(cerosInicialesBytes(new Uint8Array([0, 0, 0x00])), 24);
  assert.equal(cerosInicialesBytes(new Uint8Array([0x80, 0x00])), 0);

  const b = bytesABits(new Uint8Array([0b10100101, 0b00001111]));
  assert.deepEqual(Array.from(b), [1, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 1, 1, 1]);

  const h1 = sha1Bytes('hashcash');
  const h2 = sha1Bytes('Hashcash');
  const diff = bitsDiferentes(h1, h2);
  assert.ok(diff > 50 && diff < 110, `Avalancha esperada cerca de 80 bits, fue ${diff}`);
  assert.equal(bitsDiferentes(h1, h1), 0);

  const d256 = sha256Bytes('bitcoin');
  assert.equal(digestABigInt(d256).toString(16).padStart(64, '0'), sha256Hex('bitcoin'));
});
