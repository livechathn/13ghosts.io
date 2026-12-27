/**
 * Web Worker (ES module) para acuñar sellos Hashcash y minar bloques sin congelar la escena.
 * Soporta cancelación inmediata mediante cambio de `trabajoId` o `cancelar`.
 */

import { minarTanda } from './nucleo/sello.js';
import { minarBloque } from './nucleo/cadena.js';

let trabajoActivo = 0;

function correrSello(id, prefijo, bits) {
  let desde = 0;
  let mejorCeros = 0;
  const inicio = performance.now();
  const tamTanda = bits <= 12 ? 1024 : bits <= 16 ? 4096 : 12000;

  function paso() {
    if (trabajoActivo !== id) return;
    const r = minarTanda({ prefijo, bits, desde, limite: tamTanda });
    desde = r.siguienteInicio;
    const ms = performance.now() - inicio;

    if (r.encontrado) {
      self.postMessage({
        tipo: 'hecho',
        id,
        sello: r.sello,
        intentos: desde,
        ms,
        hex: r.hex,
        ceros: r.ceros,
        bits: Array.from(r.bits),
      });
      return;
    }

    const m = r.muestra || r.ultima;
    if (m && m.ceros > mejorCeros) mejorCeros = m.ceros;
    self.postMessage({
      tipo: 'progreso',
      id,
      intentos: desde,
      ms,
      mejorCeros,
      muestra: m
        ? {
            sello: m.sello,
            contador: m.contador,
            hex: m.hex,
            ceros: m.ceros,
            bits: Array.from(m.bits),
          }
        : null,
    });

    setTimeout(paso, 0);
  }

  paso();
}

self.addEventListener('message', (ev) => {
  const msg = ev.data || {};
  if (msg.tipo === 'cancelar') {
    trabajoActivo += 1;
    return;
  }
  if (msg.tipo === 'acunar') {
    const id = msg.id || ++trabajoActivo;
    trabajoActivo = id;
    correrSello(id, msg.prefijo, msg.bits);
    return;
  }
  if (msg.tipo === 'minarBloque') {
    const id = msg.id || ++trabajoActivo;
    trabajoActivo = id;
    const t0 = performance.now();
    const target = BigInt(msg.targetStr);
    const res = minarBloque(msg.bloqueBase, target, { maxIntentos: msg.maxIntentos || 500_000 });
    if (trabajoActivo !== id) return;
    self.postMessage({
      tipo: 'bloqueMinado',
      id,
      encontrado: res.encontrado,
      bloque: res.bloque,
      intentos: res.intentos,
      ms: performance.now() - t0,
    });
  }
});
