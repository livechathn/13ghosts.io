/**
 * Generador y comprobador de los ocho retos de la primera partida «banana».
 * Módulo puro ESM sin DOM ni dependencias externas.
 */

import { FIN, pares, contar, generar } from './pares.js';
import { LENGUAJES, TRADUCCIONES } from './traducciones.js';

// Palabras reales en español (a-z sin tildes, 4 a 9 letras; incluye varias con par repetido)
export const PALABRAS_ES = [
  // 4 letras
  'casa', 'masa', 'mapa', 'papa', 'mama', 'lata', 'sopa', 'mano', 'luna', 'mesa', 'nube',
  // 5 letras
  'perro', 'papel', 'plaza', 'brisa', 'campo', 'barco', 'arena', 'rueda', 'torre', 'queso', 'cacao', 'salsa',
  // 6 letras
  'banana', 'tetera', 'patata', 'popote', 'camino', 'molino', 'cadena', 'moneda', 'madera', 'sirena', 'clavel', 'tomate', 'pepino',
  // 7-9 letras
  'campana', 'ventana', 'manzana', 'cascada', 'cacatua', 'murmullo', 'catarata', 'estrella', 'aventura', 'mariposa', 'elefante', 'aguacate', 'cocodrilo', 'chocolate', 'primavera',
];

// Palabras reales en inglés (a-z, 4 a 9 letras; incluye varias con par repetido)
export const PALABRAS_EN = [
  // 4 letras
  'mama', 'papa', 'moon', 'book', 'tree', 'star', 'lake', 'rain', 'song', 'home',
  // 5 letras
  'cocoa', 'onion', 'salsa', 'apple', 'river', 'cloud', 'house', 'table', 'bread', 'paper', 'music', 'stone', 'flame',
  // 6 letras
  'banana', 'tomato', 'pepper', 'bonbon', 'barber', 'murmur', 'tartan', 'planet', 'garden', 'bridge', 'window', 'pillow', 'candle', 'forest', 'melody', 'silver',
  // 7-9 letras
  'coconut', 'alfalfa', 'morning', 'lantern', 'compass', 'blanket', 'horizon', 'kitchen', 'cucumber', 'remember', 'lollipop', 'mountain', 'treasure', 'butterfly', 'sunflower',
];

/**
 * Devuelve true si la palabra tiene al menos un par consecutivo repetido (>= 2 veces).
 * Garantiza que sobrescribir el conteo con `= 1` o sumar `+= 2` falle en esa palabra.
 * @param {string} palabra
 * @returns {boolean}
 */
export function tieneParRepetido(palabra) {
  const tabla = contar(palabra, { fin: true });
  for (const fila of Object.values(tabla)) {
    for (const n of Object.values(fila)) {
      if (n >= 2) return true;
    }
  }
  return false;
}

/**
 * Devuelve la lista exacta de palabras candidatas que puede emitir un puesto de código (7 u 8).
 * @param {number} puesto
 * @param {'es' | 'en'} [idioma]
 * @param {'indice' | 'linea' | 'orden'} [nivelHueco]
 * @returns {string[]}
 */
export function palabrasParaReto(puesto, idioma = 'es', nivelHueco = null) {
  const lista = listaPalabras(idioma);
  const hueco = nivelHueco || (puesto === 7 ? 'indice' : 'linea');
  if (puesto === 7) {
    return lista.filter((w) => w.length >= 5 && w.length <= 7 && tieneParRepetido(w));
  }
  if (puesto === 8) {
    const base = lista.filter((w) => w.length >= 5 && w.length <= 9);
    return hueco === 'linea' ? base.filter(tieneParRepetido) : base;
  }
  return lista.slice();
}

function listaPalabras(idioma) {
  return idioma === 'en' ? PALABRAS_EN : PALABRAS_ES;
}

function elegirPalabra(rng, idioma, { minLen = 4, maxLen = 9, excluir = null, filtro = null } = {}) {
  const base = listaPalabras(idioma).filter(
    (w) => w.length >= minLen && w.length <= maxLen && w !== excluir && (!filtro || filtro(w)),
  );
  if (base.length > 0) return rng.elegir(base);
  const respaldo = listaPalabras(idioma).filter((w) => w !== excluir && (!filtro || filtro(w)));
  return respaldo.length > 0 ? rng.elegir(respaldo) : 'banana';
}

function posicionesLetra(palabra, letra) {
  const res = [];
  for (let i = 0; i < palabra.length; i++) {
    if (palabra[i] === letra) res.push(i);
  }
  return res;
}

function letraRepetidaAlFinal(palabra) {
  const ult = palabra[palabra.length - 1];
  return posicionesLetra(palabra, ult).length >= 2 ? ult : null;
}

function letraMasFrecuente(palabra) {
  const conteos = {};
  for (const c of palabra) conteos[c] = (conteos[c] || 0) + 1;
  let mejor = palabra[0];
  for (const [c, n] of Object.entries(conteos)) {
    if (n > conteos[mejor]) mejor = c;
  }
  return mejor;
}

function construirReto(puesto, palabra, rng, idioma, lenguaje, opts = {}) {
  const lang = LENGUAJES.includes(lenguaje) && lenguaje !== 'python' ? lenguaje : 'go';

  if (puesto === 1) {
    const objetivo = opts.objetivo || letraRepetidaAlFinal(palabra) || letraMasFrecuente(palabra);
    const pos = posicionesLetra(palabra, objetivo);
    return {
      puesto: 1,
      tipo: 'tocar',
      palabra,
      idioma,
      lenguaje: lang,
      datos: { objetivo },
      respuesta: pos,
      pasos: [
        { clave: 'reto.1.leer', datos: { palabra, objetivo } },
        { clave: 'reto.1.contar', datos: { objetivo, veces: pos.length } },
      ],
    };
  }

  if (puesto === 2) {
    const objetivo = opts.objetivo || letraRepetidaAlFinal(palabra) || palabra[palabra.length - 1];
    const pos = posicionesLetra(palabra, objetivo);
    const sigs = pos.map((idx) => (idx + 1 < palabra.length ? palabra[idx + 1] : null));
    return {
      puesto: 2,
      tipo: 'siguientes',
      palabra,
      idioma,
      lenguaje: lang,
      datos: { objetivo, posiciones: pos },
      respuesta: sigs,
      pasos: [
        { clave: 'reto.2.mirar', datos: { palabra, objetivo } },
        { clave: 'reto.2.ultima', datos: { objetivo } },
      ],
    };
  }

  if (puesto === 3) {
    const tablaSinFin = contar(palabra, { fin: false });
    const muestra = generar(tablaSinFin, palabra[0], rng, { tope: 24 });
    return {
      puesto: 3,
      tipo: 'por_que_no_para',
      palabra,
      idioma,
      lenguaje: lang,
      datos: {
        muestra: muestra.texto,
        paro: muestra.paro,
        tope: 24,
        opciones: ['sin_fin', 'muy_larga', 'sin_memoria'],
      },
      respuesta: 'sin_fin',
      pasos: [
        { clave: 'reto.3.bucle', datos: { palabra, muestra: muestra.texto } },
        { clave: 'reto.3.razon', datos: { palabra } },
      ],
    };
  }

  if (puesto === 4) {
    const tablaConFin = contar(palabra, { fin: true });
    const letra = opts.objetivo || palabra[palabra.length - 1];
    const fila = tablaConFin[letra];
    return {
      puesto: 4,
      tipo: 'fila_fin',
      palabra,
      idioma,
      lenguaje: lang,
      datos: { letra, fin: true, pares: pares(palabra, { fin: true }) },
      respuesta: fila,
      pasos: [
        { clave: 'reto.4.agregarFin', datos: { palabra } },
        { clave: 'reto.4.contarFila', datos: { letra, total: Object.values(fila).reduce((a, b) => a + b, 0) } },
      ],
    };
  }

  if (puesto === 5) {
    const tablaConFin = contar(palabra, { fin: true });
    let muestra = generar(tablaConFin, palabra[0], rng, { tope: 24 });
    for (let k = 0; k < 12 && muestra.paro !== 'fin'; k++) {
      muestra = generar(tablaConFin, palabra[0], rng, { tope: 24 });
    }
    return {
      puesto: 5,
      tipo: 'sortear_fin',
      palabra,
      idioma,
      lenguaje: lang,
      datos: {
        tabla: tablaConFin,
        muestra: muestra.texto,
        paro: muestra.paro,
        pasosModelo: muestra.pasos,
        opciones: [FIN, palabra[0], palabra[1] || 'a'],
      },
      respuesta: FIN,
      pasos: [
        { clave: 'reto.5.sorteo', datos: { palabra } },
        { clave: 'reto.5.parada', datos: { muestra: muestra.texto } },
      ],
    };
  }

  if (puesto === 6) {
    const tablaConFin = contar(palabra, { fin: true });
    return {
      puesto: 6,
      tipo: 'tabla_completa',
      palabra,
      idioma,
      lenguaje: lang,
      datos: { fin: true, letras: Object.keys(tablaConFin) },
      respuesta: tablaConFin,
      pasos: [
        { clave: 'reto.6.pares', datos: { palabra } },
        { clave: 'reto.6.ultimoFin', datos: { ultima: palabra[palabra.length - 1] } },
      ],
    };
  }

  if (puesto === 7 || puesto === 8) {
    const nivelHueco = opts.nivelHueco || (puesto === 7 ? 'indice' : 'linea');
    const tr = TRADUCCIONES[lang];
    const h = tr.huecos[nivelHueco];
    const tablaEsperada = contar(palabra, { fin: true });
    return {
      puesto,
      tipo: 'codigo_hueco',
      palabra,
      idioma,
      lenguaje: lang,
      datos: {
        lenguaje: lang,
        hueco: nivelHueco,
        opciones: h.opciones.slice(),
        explicaciones: { ...h.explicaciones },
        comentarioClave: tr.comentarioClave,
        tablaEsperada,
      },
      respuesta: h.correcta,
      pasos: [
        { clave: `reto.${puesto}.comparar`, datos: { lenguaje: tr.nombre } },
        { clave: `reto.${puesto}.verificar`, datos: { palabra } },
      ],
    };
  }

  throw new RangeError(`Puesto inválido: ${puesto} (esperado 1..8)`);
}

/**
 * Genera el reto del puesto 1..8.
 * El puesto 1 de la primera visita siempre es «banana» (y los puestos 1–5 siguen su arco).
 * @param {number} puesto
 * @param {object} rng
 * @param {'es' | 'en'} [idioma]
 * @param {'go' | 'rust' | 'cpp'} [lenguaje]
 * @param {{ nivelHueco?: 'indice' | 'linea' | 'orden' }} [opts]
 */
export function reto(puesto, rng, idioma = 'es', lenguaje = 'go', opts = {}) {
  const p = Math.max(1, Math.min(8, Number(puesto) || 1));
  let palabra;
  if (p <= 5) {
    palabra = 'banana';
  } else if (p === 6) {
    palabra = idioma === 'en' ? 'mama' : 'casa';
  } else if (p === 7) {
    const candidatas = palabrasParaReto(7, idioma, opts.nivelHueco || 'indice').filter((w) => w !== 'banana');
    palabra = rng.elegir(candidatas);
  } else {
    const candidatas = palabrasParaReto(8, idioma, opts.nivelHueco || 'linea').filter((w) => w !== 'banana');
    palabra = rng.elegir(candidatas);
  }
  return construirReto(p, palabra, rng, idioma, lenguaje, opts);
}

/**
 * Genera un reto parecido en el mismo puesto con otra palabra (sin repetir la anterior).
 * @param {object} retoAnterior
 * @param {object} rng
 */
export function parecido(retoAnterior, rng) {
  const { puesto, palabra, idioma, lenguaje } = retoAnterior;
  let nueva;
  if (puesto === 1 || puesto === 2 || puesto === 4) {
    nueva = elegirPalabra(rng, idioma, {
      minLen: 4,
      maxLen: 7,
      excluir: palabra,
      filtro: (w) => Boolean(letraRepetidaAlFinal(w)),
    });
  } else if (puesto === 3 || puesto === 5) {
    // Palabras donde la última letra reaparece antes para que sin FIN no pare
    nueva = elegirPalabra(rng, idioma, {
      minLen: 4,
      maxLen: 7,
      excluir: palabra,
      filtro: (w) => Boolean(letraRepetidaAlFinal(w)),
    });
  } else if (puesto === 6) {
    nueva = elegirPalabra(rng, idioma, { minLen: 4, maxLen: 5, excluir: palabra });
  } else if (puesto === 7) {
    const mismoHueco = retoAnterior.datos?.hueco || 'indice';
    const candidatas = palabrasParaReto(7, idioma, mismoHueco).filter((w) => w !== palabra);
    nueva = rng.elegir(candidatas);
    return construirReto(puesto, nueva, rng, idioma, lenguaje, { nivelHueco: mismoHueco });
  } else {
    const mismoHueco = retoAnterior.datos?.hueco || 'linea';
    const candidatas = palabrasParaReto(8, idioma, mismoHueco).filter((w) => w !== palabra);
    nueva = rng.elegir(candidatas);
    return construirReto(puesto, nueva, rng, idioma, lenguaje, { nivelHueco: mismoHueco });
  }
  return construirReto(puesto, nueva, rng, idioma, lenguaje);
}

/**
 * Comprueba la respuesta de un reto y señala dónde está el par o dato que falta.
 * @param {object} r
 * @param {any} respuesta
 * @returns {{ ok: boolean, donde: object | null }}
 */
export function comprobar(r, respuesta) {
  if (!r) return { ok: false, donde: { motivo: 'reto-invalido' } };

  if (r.tipo === 'tocar') {
    if (!Array.isArray(respuesta)) return { ok: false, donde: { falta: r.respuesta, sobra: [] } };
    const limpia = Array.from(new Set(respuesta.map(Number))).sort((a, b) => a - b);
    const falta = r.respuesta.filter((i) => !limpia.includes(i));
    const sobra = limpia.filter((i) => !r.respuesta.includes(i));
    if (falta.length === 0 && sobra.length === 0) return { ok: true, donde: null };
    return { ok: false, donde: { falta, sobra } };
  }

  if (r.tipo === 'siguientes') {
    if (!Array.isArray(respuesta)) {
      return { ok: false, donde: { i: 0, de: r.datos.objetivo, esperado: r.respuesta[0], recibido: null } };
    }
    for (let k = 0; k < r.respuesta.length; k++) {
      const rec = k < respuesta.length ? (respuesta[k] === '' ? null : respuesta[k]) : undefined;
      if (rec !== r.respuesta[k]) {
        return {
          ok: false,
          donde: { i: k, pos: r.datos.posiciones[k], de: r.datos.objetivo, esperado: r.respuesta[k], recibido: rec ?? null },
        };
      }
    }
    if (respuesta.length !== r.respuesta.length) {
      return { ok: false, donde: { i: r.respuesta.length, de: r.datos.objetivo, esperado: null, recibido: respuesta[r.respuesta.length] } };
    }
    return { ok: true, donde: null };
  }

  if (r.tipo === 'por_que_no_para' || r.tipo === 'sortear_fin') {
    if (respuesta === r.respuesta) return { ok: true, donde: null };
    return { ok: false, donde: { esperado: r.respuesta, recibido: respuesta ?? null } };
  }

  if (r.tipo === 'fila_fin') {
    if (!respuesta || typeof respuesta !== 'object') {
      const [a, esperado] = Object.entries(r.respuesta)[0];
      return { ok: false, donde: { de: r.datos.letra, a, esperado, recibido: 0 } };
    }
    for (const [a, esperado] of Object.entries(r.respuesta)) {
      const recibido = Number(respuesta[a] || 0);
      if (recibido !== esperado) {
        return { ok: false, donde: { de: r.datos.letra, a, esperado, recibido } };
      }
    }
    for (const [a, val] of Object.entries(respuesta)) {
      if (Number(val) > 0 && !Object.prototype.hasOwnProperty.call(r.respuesta, a)) {
        return { ok: false, donde: { de: r.datos.letra, a, esperado: 0, recibido: Number(val) } };
      }
    }
    return { ok: true, donde: null };
  }

  if (r.tipo === 'tabla_completa') {
    if (!respuesta || typeof respuesta !== 'object') {
      const [de, fila] = Object.entries(r.respuesta)[0];
      const [a, esperado] = Object.entries(fila)[0];
      return { ok: false, donde: { de, a, esperado, recibido: 0 } };
    }
    for (const [de, filaEsp] of Object.entries(r.respuesta)) {
      const filaRec = respuesta[de] || {};
      for (const [a, esperado] of Object.entries(filaEsp)) {
        const recibido = Number(filaRec[a] || 0);
        if (recibido !== esperado) {
          return { ok: false, donde: { de, a, esperado, recibido } };
        }
      }
    }
    for (const [de, filaRec] of Object.entries(respuesta)) {
      if (!filaRec || typeof filaRec !== 'object') continue;
      const filaEsp = r.respuesta[de] || {};
      for (const [a, val] of Object.entries(filaRec)) {
        if (Number(val) > 0 && !Object.prototype.hasOwnProperty.call(filaEsp, a)) {
          return { ok: false, donde: { de, a, esperado: 0, recibido: Number(val) } };
        }
      }
    }
    return { ok: true, donde: null };
  }

  if (r.tipo === 'codigo_hueco') {
    if (respuesta === r.respuesta) return { ok: true, donde: null };
    const explicacion = (r.datos.explicaciones && r.datos.explicaciones[respuesta]) || 'trad.err.generico';
    return { ok: false, donde: { hueco: r.datos.hueco, recibido: respuesta ?? null, explicacion } };
  }

  return { ok: false, donde: { motivo: 'tipo-desconocido' } };
}
