/**
 * Web Worker (ES module) para acuñar sellos Hashcash, medir verificación real
 * (miles de repeticiones para superar la resolución del reloj del navegador)
 * y minar lotes/bloques sin congelar la escena.
 */

import { minarTanda, verificarSello, crearPrefijoSello } from './nucleo/sello.js';
import { minarBloque } from './nucleo/cadena.js';

let trabajoActivo = 0;

function correrSello(id, prefijo, bits, desdeInicial = 0) {
  let desde = desdeInicial;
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
    let nuevoRecord = false;
    if (m && m.ceros > mejorCeros) {
      mejorCeros = m.ceros;
      nuevoRecord = true;
    }
    self.postMessage({
      tipo: 'progreso',
      id,
      intentos: desde,
      ms,
      mejorCeros,
      nuevoRecord,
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

/**
 * Mide el costo real de verificar un sello repitiendo la verificación miles de veces
 * (mínimo 2,000 repeticiones y >= 60 ms) para obtener un promedio fiable en microsegundos.
 */
function medirVerificacion(id, sello, recursoEsperado, bitsMinimos) {
  const primera = verificarSello(sello, { recursoEsperado, bitsMinimos });
  let repeticiones = 0;
  const t0 = performance.now();
  let dt = 0;
  const lote = 500;

  while (repeticiones < 2000 || (dt < 60 && repeticiones < 40000)) {
    if (trabajoActivo !== id) return;
    for (let i = 0; i < lote; i++) {
      verificarSello(sello, { recursoEsperado, bitsMinimos });
    }
    repeticiones += lote;
    dt = performance.now() - t0;
  }

  const usPorHash = (dt * 1000) / repeticiones;
  self.postMessage({
    tipo: 'verificadoMedido',
    id,
    valido: primera.valido,
    ceros: primera.ceros,
    hex: primera.hex,
    bits: primera.bits ? Array.from(primera.bits) : null,
    repeticiones,
    msTotal: dt,
    usPorHash,
  });
}

/** Acuña un lote de `cantidad` sellos reales (Escena 4: lotería). */
function correrLote(id, bits, cantidad, recurso) {
  const resultados = [];
  let hechos = 0;

  function siguiente() {
    if (trabajoActivo !== id) return;
    const t0 = performance.now();
    // Hasta 4 sellos por tick si son rápidos (< 20 ms) para fluidez sin congelar
    while (hechos < cantidad && performance.now() - t0 < 22) {
      if (trabajoActivo !== id) return;
      const prefijo = crearPrefijoSello({ bits, recurso });
      let desde = 0;
      let intentos = 0;
      while (true) {
        const r = minarTanda({ prefijo, bits, desde, limite: 4096 });
        desde = r.siguienteInicio;
        if (r.encontrado) {
          intentos = desde;
          break;
        }
        if (desde > 400_000) {
          intentos = desde;
          break;
        }
      }
      resultados.push(intentos);
      hechos += 1;
    }

    self.postMessage({
      tipo: 'loteProgreso',
      id,
      hechos,
      total: cantidad,
      intentos: resultados.slice(),
    });

    if (hechos < cantidad) {
      setTimeout(siguiente, 0);
    } else {
      self.postMessage({
        tipo: 'loteHecho',
        id,
        intentos: resultados,
      });
    }
  }

  siguiente();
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
    correrSello(id, msg.prefijo, msg.bits, msg.desde || 0);
    return;
  }
  if (msg.tipo === 'medirVerificar') {
    const id = msg.id || ++trabajoActivo;
    trabajoActivo = id;
    medirVerificacion(id, msg.sello, msg.recursoEsperado, msg.bitsMinimos);
    return;
  }
  if (msg.tipo === 'lote') {
    const id = msg.id || ++trabajoActivo;
    trabajoActivo = id;
    correrLote(id, msg.bits, msg.cantidad || 64, msg.recurso || 'lote@ejemplo.test');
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
